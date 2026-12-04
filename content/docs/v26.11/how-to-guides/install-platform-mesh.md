---
title: Install Platform Mesh on production cluster
personas:
  - platform-owner
---

# Install Platform Mesh on production cluster

This guide installs Platform Mesh on production clusters using declarative
Helm commands. For an existing installation, follow the
[26.11 upgrade guide](./upgrading/26.11/) first.

## Requirements

### Software

- `kubectl` and Helm.
- Outbound access to the OCI registries from which the charts, Platform Mesh
  OCM component, and container images are pulled.

### Kubernetes cluster

- A Kubernetes cluster and a `kubectl` context that targets it.
- Permission to create namespaces, CRDs, admission webhooks, and cluster-scoped
  RBAC resources.
- A default `StorageClass` that dynamically provisions ReadWriteOnce volumes.
- At least 8 CPUs and 12 GB of RAM available for Platform Mesh workloads.

The `platform-mesh-prerequisites` chart supplies Flux, the
OCM controller, cert-manager, CloudNativePG, the Keycloak operator, and
etcd-druid. Its chart dependencies define the versions for the selected release.
Compatible cluster-managed controllers or separately installed operators can
also satisfy the prerequisites.

Platform Mesh requires compatible Gateway API CRDs, a controller, and a
`GatewayClass`; it does not require a particular ingress implementation. The
bundled gateway controller used in the commands below is one optional example.

### Networking and certificates

- A working LoadBalancer integration for the gateway API controller.
- DNS control of the base domain: the apex and `*.<base-domain>` must resolve
  to the gateway controller's LoadBalancer.
- A certificate strategy: use the chart-managed private CA, or create the
  `domain-certificate` Secret before installing the operator.

## How the installation works

The installation has two layers:

- `platform-mesh-prerequisites` installs, or can be replaced by, the cluster
  infrastructure that Platform Mesh consumes. See [Requirements](#requirements)
  for the required controllers and CRDs.
- `platform-mesh-operator` installs the Platform Mesh operator (PMO) and a
  `PlatformMesh` resource. PMO then reconciles the Platform Mesh component and
  its services, including the kcp operator.

The complete Platform Mesh installation is orchestrated by the
`platform-mesh-operator`. The prerequisites chart only supplies the controllers
and CRDs that PMO needs; it does not install the Platform Mesh services.

PMO has two user-configurable inputs:

1. The **`PlatformMesh` custom resource** defines instance-specific settings,
   such as exposure, OCM configuration, feature toggles, and per-instance
   overrides.
2. The **`platform-mesh-profile` ConfigMap** contains `profile.yaml`, the broad
   deployment blueprint. Its `infra` and `components` sections define which
   services are enabled, their deployment settings, dependencies, and base Helm
   values.

The operator merges these inputs, renders its deployment templates, and
continuously reconciles the result. In this installation, the operator Helm
chart creates the initial `PlatformMesh` resource and profile ConfigMap. The
profile is created only on the first installation; Helm upgrades preserve an
existing profile. Keep instance settings in Helm values and profile changes in
the source that owns the ConfigMap.

```mermaid
flowchart TD
    USER["User / GitOps"]
    PM["PlatformMesh CR<br/>spec: instance configuration<br/>status: installation state"]
    PROFILE["platform-mesh-profile ConfigMap<br/>profile.yaml: infra + components"]
    PMO["platform-mesh-operator"]
    OCM["OCM Repository / Component / Resource"]
    FLUX["Flux OCIRepository / HelmRelease"]
    WORKLOADS["Deployments, Services, Gateways,<br/>kcp resources, and other workloads"]

    USER -->|configure spec| PM
    USER -->|configure profile| PROFILE
    PM -->|desired instance state| PMO
    PROFILE -->|deployment blueprint| PMO
    PMO -->|creates and reconciles| OCM
    PMO -->|creates and reconciles| FLUX
    OCM -->|resolved artifacts| FLUX
    FLUX --> WORKLOADS
    OCM -.->|conditions and errors| PMO
    FLUX -.->|conditions and errors| PMO
    WORKLOADS -.->|readiness| PMO
    PMO -->|updates status| PM
    PM -.->|observe status| USER
```

::: warning Configure only through the defined inputs
Configure Platform Mesh only through the `PlatformMesh` resource and the
`platform-mesh-profile` ConfigMap. PMO owns generated resources such as OCM
`Resource` objects, Flux `OCIRepository` and `HelmRelease` objects,
`Deployment` objects, and their supporting resources. They may be inspected
for diagnostics, but must not be configured or modified directly. PMO can
overwrite such changes, and direct edits can leave the installation
inconsistent with its declared inputs.
:::

The `PlatformMesh` resource's `status` is the source of truth for installation
progress. PMO reports the current reconciliation stage and any errors there,
including transient or expected errors while dependencies are still becoming
ready. A successful installation eventually reports `Ready=True`; when it is
not ready, inspect its conditions and messages before looking at generated
resources:

```shell
kubectl --namespace platform-mesh-system \
  get platformmesh platform-mesh \
  --output yaml
```

If an error persists, correct the `PlatformMesh` spec, the profile ConfigMap, or
the external prerequisite identified by the status. Do not work around it by
patching an operator-generated resource. For the complete input schema and
merge behavior, see the
[platform-mesh-operator documentation](https://github.com/platform-mesh/platform-mesh/blob/main/operators/platform-mesh-operator/README.md).

## 1. Prepare the cluster

Confirm that your context targets the cluster where Platform Mesh will run:

```shell
kubectl config current-context
```

Set the version once for both Helm charts and the Platform Mesh component.
The version below was tested with this guide. Git release tags have a `v`
prefix; omit it here. Run the remaining commands in the same shell.

```shell
platform_mesh_version=26.11.0
```

## 2. Install the prerequisites

Skip this step only when the cluster already provides all components listed in
[Requirements](#requirements) at compatible versions, including a Gateway API
controller and its `GatewayClass`. Any installation method is acceptable.

The bundled chart is installed in two passes. The first pass establishes the
controllers and CRDs; the second pass enables the bundled gateway controller
after the Gateway API kinds are discoverable. The commands below pin the
prerequisite chart to the selected version; upgrade it together with the
operator chart and Platform Mesh component, rather than allowing an unreviewed
OCI `latest` release to change the installation. The commands allow 20 concurrent
Helm reconciliations so services waiting for KCP do not occupy every worker and
block infrastructure installation.

```shell
helm upgrade --install platform-mesh-prerequisites \
  oci://ghcr.io/platform-mesh/helm-charts/platform-mesh-prerequisites \
  --version "${platform_mesh_version}" \
  --set-string 'flux2.helmController.container.additionalArgs[0]=--concurrent=20' \
  --namespace platform-mesh-system \
  --create-namespace \
  --wait \
  --timeout 15m

helm upgrade platform-mesh-prerequisites \
  oci://ghcr.io/platform-mesh/helm-charts/platform-mesh-prerequisites \
  --version "${platform_mesh_version}" \
  --set-string 'flux2.helmController.container.additionalArgs[0]=--concurrent=20' \
  --namespace platform-mesh-system \
  --reset-values \
  --wait \
  --timeout 15m \
  --set traefik.enabled=true \
  --set traefik.service.type=LoadBalancer \
  --set traefik.service.spec.type=LoadBalancer \
  --set traefik.ports.websecure.port=443 \
  --set traefik.ports.websecure.exposedPort=443

kubectl --namespace platform-mesh-system wait \
  --for=jsonpath='{.status.loadBalancer.ingress}' \
  service/platform-mesh-prerequisites-traefik --timeout=10m

load_balancer_address=$(kubectl --namespace platform-mesh-system \
  get service platform-mesh-prerequisites-traefik \
  --output go-template='{{with index .status.loadBalancer.ingress 0}}{{if .ip}}{{.ip}}{{else}}{{.hostname}}{{end}}{{end}}')

echo "LoadBalancer address: ${load_balancer_address}"
```

### Bring your own gateway

Install your Gateway API controller through its own tooling and skip the second
prerequisites pass. Use its LoadBalancer address for DNS.

Set `gateway.className` in step 3 to the controller's `GatewayClass`. Keep the
profile's route filters compatible with the selected implementation. Use the
chosen controller's Service name and namespace in the address lookups below.
The prerequisite chart bundles Gateway API CRDs through its optional controller
CRD dependency, using its experimental channel for the released route versions.
Omit those CRDs when your controller already supplies compatible versions.

## 3. Configure the domain, certificates, and install Platform Mesh

Set the base domain before installing PMO.
The base domain and its wildcard subdomains must resolve to the gateway
controller's LoadBalancer address. Both charts and the Platform Mesh component
use `platform_mesh_version` from step 1.

List the available classes and set `gateway_class_name` below to the selected
controller's class. If several classes exist, choose the one that exposes the
gateway address used for DNS.

```shell
kubectl get gatewayclasses
```

Point the base domain and its wildcard at the LoadBalancer
IP, or use your DNS provider's alias/CNAME support for a LoadBalancer hostname.
DNS may lag behind the Service status; verify that the base domain and required
subdomains resolve to the gateway before continuing. DNS configuration does not
provision TLS certificates.

Choose who manages the domain certificates with
`certificates.selfSigned.enabled`:

- `true` asks cert-manager to create a private self-signed CA and issue the
  domain certificate. The operator chart creates both `domain-certificate` and
  `domain-certificate-ca`. Clients must trust the generated CA.
- `false` disables certificate generation. Before installing PMO, provision the
  `domain-certificate` Secret yourself in `platform-mesh-system`. Use this mode
  for certificates issued by an organisation-managed or publicly trusted CA.

Externally managed Secrets must provide the following data:

| Secret | Required data |
|---|---|
| `domain-certificate` | `tls.crt`: server certificate or full chain covering the base domain and wildcard subdomains; `tls.key`: matching private key; `ca.crt`: issuing CA or trust chain |

When self-signed certificates are enabled, cert-manager creates
`domain-certificate-ca` with the CA certificate and private key; do not replace
that Secret. For externally managed certificates, create or update only the
leaf certificate Secret:

```shell
kubectl --namespace platform-mesh-system create secret generic domain-certificate \
  --type=kubernetes.io/tls \
  --from-file=tls.crt=/path/to/tls.crt \
  --from-file=tls.key=/path/to/tls.key \
  --from-file=ca.crt=/path/to/ca.crt \
  --dry-run=client \
  --output yaml | kubectl apply --filename -
```

Set `self_signed_certificates=false` in the installation command below when
using these externally managed Secrets.

```shell
base_domain=platform.example.com
self_signed_certificates=true
gateway_class_name='<gateway-class-name>'
test -n "${base_domain:-}"
test -n "${platform_mesh_version:-}"
test -n "${load_balancer_address:-}" || { echo "load_balancer_address is not set — run the step 2 shell block first"; exit 1; }
echo "Configure ${base_domain} and *.${base_domain} for ${load_balancer_address}"

helm upgrade --install platform-mesh-operator \
  oci://ghcr.io/platform-mesh/helm-charts/platform-mesh-operator \
  --version "${platform_mesh_version}" \
  --namespace platform-mesh-system \
  --set ocm.enabled=true \
  --set ocm.profile=production \
  --set gateway.className="${gateway_class_name}" \
  --set gateway.baseDomain="${base_domain}" \
  --set gateway.port=443 \
  --set kcp.frontProxyPort=443 \
  --set certificates.selfSigned.enabled="${self_signed_certificates}" \
  --set-string ocm.version="${platform_mesh_version}" \
  --wait \
  --timeout 15m
```

### Release 26.11.0 production profile compatibility

The production profile still defines a listener named `passthrough`, which the
infrastructure chart now generates from the KCP hostnames. After the initial
installation, edit the profile.

```shell
kubectl --namespace platform-mesh-system edit configmap platform-mesh-profile
```

Under `components.services.infra.values.gatewayApi.listeners`, remove the
`passthrough` entry, leaving the HTTPS listeners. Keep this correction in the
source that owns the profile.

## 4. Wait for Platform Mesh

If chart-managed certificates are enabled (`certificates.selfSigned.enabled=true`),
wait for the generated certificate first:

```shell
kubectl wait --namespace platform-mesh-system \
  --for=condition=Ready certificate/platform-mesh-domain \
  --timeout=10m
```

Then wait for the `PlatformMesh` resource to become ready:

```shell
kubectl wait --namespace platform-mesh-system \
  --for=condition=Ready platformmeshes/platform-mesh \
  --timeout=30m
```

If either wait times out, inspect the source-of-truth status before changing
generated resources:

```shell
kubectl --namespace platform-mesh-system get platformmesh platform-mesh --output yaml
kubectl --namespace platform-mesh-system get pods
kubectl --namespace platform-mesh-system get helmreleases,ocirepositories
```

For self-signed certificates, save the CA for command-line clients and import
it into the browser or operating-system trust store before opening the portal:

```shell
kubectl --namespace platform-mesh-system get secret domain-certificate \
  --output jsonpath='{.data.ca\.crt}' | base64 --decode > platform-mesh-domain-ca.crt
```

For example, `curl --cacert platform-mesh-domain-ca.crt https://<base-domain>/`
should succeed. The exact trust-store import procedure is operating-system and
browser specific. Do not bypass certificate warnings in a normal deployment: an
exception covers only one host name, and the portal redirects to
`<org-name>.<base-domain>` during organization onboarding. Common cases:

```shell
# Linux: Chrome, Edge, and other Chromium-based browsers read only the NSS
# database, not the operating-system store. Restart the browser afterwards.
certutil -d sql:$HOME/.pki/nssdb -A -t "C,," -n platform-mesh-domain-ca \
  -i platform-mesh-domain-ca.crt

# Linux (Debian/Ubuntu): operating-system store, used by command-line tools
# such as curl and kubectl oidc-login.
sudo cp platform-mesh-domain-ca.crt /usr/local/share/ca-certificates/
sudo update-ca-certificates

# macOS: system keychain, used by Safari, Chrome, and Edge.
sudo security add-trusted-cert -d -r trustRoot \
  -k /Library/Keychains/System.keychain platform-mesh-domain-ca.crt
```

Firefox uses its own store: under **Settings → Privacy & Security →
Connection and software security → Certificates**, click **Manage
Certificates** (**View Certificates** in older versions), open **Authorities**,
click **Import**, and select **Trust this CA to identify websites**.

After reinstalling, the generated CA changes. Remove the old one first, for
example `certutil -d sql:$HOME/.pki/nssdb -D -n platform-mesh-domain-ca`, then
import the new file.

Open the Platform Mesh endpoint at `https://${base_domain}`.

## Related

- [Onboard an organization](./onboard-organization) — next step after installation.
- [Air-gapped deployment](./install-air-gapped) — install without public registry access.
- [Platform Mesh operator reference](../reference/components/platform-mesh-operator) — full `PlatformMesh` resource schema.
