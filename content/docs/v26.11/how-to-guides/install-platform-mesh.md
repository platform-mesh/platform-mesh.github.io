---
title: Install Platform Mesh on production cluster
personas:
  - platform-owner
---

# Install Platform Mesh on production cluster

This guide covers installing Platform Mesh on a production or staging cluster.

If you want to try Platform Mesh locally first, start with the [Quickstart](../getting-started/quick-start) instead.

## Prerequisites

### Tools

- `kubectl` targeting the destination cluster
- Helm 3.x

### Cluster

- Permission to create namespaces, CRDs, admission webhooks, and cluster-scoped RBAC resources
- A default `StorageClass` that dynamically provisions ReadWriteOnce (RWO) volumes
- At least **8 CPUs and 12 GB RAM** available for Platform Mesh workloads
- Outbound access to `ghcr.io` (Helm charts, container images, OCM component)
- A certificate strategy: a self-signed CA managed by cert-manager, or a certificate from your own CA (see step 3)

### Networking

- A working LoadBalancer integration (required by the gateway controller)
- DNS control over a base domain: both the apex (`platform.example.com`) and wildcard
  (`*.platform.example.com`) must resolve to the gateway's LoadBalancer address

## Installation steps

### 1. Set the version

Set `platform_mesh_version` once; all subsequent commands use it.

```shell
platform_mesh_version=26.11.2
```

### 2. Install prerequisites

The `platform-mesh-prerequisites` chart installs Flux, the OCM controller, cert-manager,
CloudNativePG, the Keycloak operator, and etcd-druid. Skip this step only if the cluster
already provides all of these at compatible versions, including a Gateway API controller and
its `GatewayClass`.

First pre-req: establish CRDs and controllers:

```shell
helm upgrade --install platform-mesh-prerequisites \
  oci://ghcr.io/platform-mesh/helm-charts/platform-mesh-prerequisites \
  --version "${platform_mesh_version}" \
  --set-string 'flux2.helmController.container.additionalArgs[0]=--concurrent=20' \
  --namespace platform-mesh-system \
  --create-namespace \
  --wait \
  --timeout 15m
```

Second pre-req: Enable the bundled Traefik gateway controller (skip this command entirely if you are bringing
your own gateway; see [Bring your own gateway](#bring-your-own-gateway) below):

```shell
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
```

Wait for the LoadBalancer address to be assigned:

```shell
kubectl --namespace platform-mesh-system wait \
  --for=jsonpath='{.status.loadBalancer.ingress}' \
  service/platform-mesh-prerequisites-traefik --timeout=10m

load_balancer_address=$(kubectl --namespace platform-mesh-system \
  get service platform-mesh-prerequisites-traefik \
  --output go-template='{{with index .status.loadBalancer.ingress 0}}{{if .ip}}{{.ip}}{{else}}{{.hostname}}{{end}}{{end}}')

echo "LoadBalancer address: ${load_balancer_address}"
```

#### Bring your own gateway

Install your Gateway API controller through its own tooling and skip the second pre-req above.
Use its LoadBalancer address for DNS. Set `gateway.className` in step 3 to the controller's
`GatewayClass` name, and use that controller's Service name and namespace in any address
lookups.

### 3. Configure the domain, certificates, and install Platform Mesh

Set the base domain and choose how certificates are managed before running the operator chart.

```shell
kubectl get gatewayclasses
```

Pick the `GatewayClass` that exposes the address used for DNS:

```shell
base_domain=platform.example.com
gateway_class_name='<gateway-class-name>'
self_signed_certificates=true      # set to false if providing your own cert
```

**Certificate options** (`self_signed_certificates`):

- `true` - cert-manager creates a private self-signed CA and issues the domain certificate.
  Browsers must trust the generated CA to access the Platform Mesh portal (see [Verify the installation](#4-verify-the-installation)).
- `false` - certificate generation is disabled. Create the `domain-certificate` Secret in
  `platform-mesh-system` **before** running the chart:

  | Secret | Required keys |
  |---|---|
  | `domain-certificate` | `tls.crt` (server cert or full chain, covering apex and wildcard), `tls.key`, `ca.crt` |

  ```shell
  kubectl --namespace platform-mesh-system create secret generic domain-certificate \
    --type=kubernetes.io/tls \
    --from-file=tls.crt=/path/to/tls.crt \
    --from-file=tls.key=/path/to/tls.key \
    --from-file=ca.crt=/path/to/ca.crt \
    --dry-run=client \
    --output yaml | kubectl apply --filename -
  ```

Point `${base_domain}` and `*.${base_domain}` at `${load_balancer_address}` in your DNS
provider before continuing. Verify resolution before running the next command.

Install the Platform Mesh operator:

```shell
echo "base_domain=${base_domain} platform_mesh_version=${platform_mesh_version} load_balancer_address=${load_balancer_address}"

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

### 4. Verify the installation

If using chart-managed (self-signed) certificates, wait for the certificate first:

```shell
kubectl wait --namespace platform-mesh-system \
  --for=condition=Ready certificate/platform-mesh-domain \
  --timeout=10m
```

Wait for the `PlatformMesh` resource to become ready:

```shell
kubectl wait --namespace platform-mesh-system \
  --for=condition=Ready platformmeshes/platform-mesh \
  --timeout=30m
```

Confirm the portal is reachable:

```shell
# For self-signed CA, extract it first:
kubectl --namespace platform-mesh-system get secret domain-certificate \
  --output jsonpath='{.data.ca\.crt}' | base64 --decode > platform-mesh-domain-ca.crt

curl --cacert platform-mesh-domain-ca.crt "https://${base_domain}/"
```

For externally managed certificates:

```shell
curl "https://${base_domain}/"
```

Expected: HTTP 200 (or a redirect to the portal login page). A certificate error means the
CA has not been trusted yet - import `platform-mesh-domain-ca.crt` into your OS or browser
trust store before opening the portal.

## Common errors

### `PlatformMesh` not ready after 30 minutes

The `PlatformMesh` resource status is the first place to look - it surfaces reconciliation
stage and errors, including transient ones from dependencies still starting up:

```shell
kubectl --namespace platform-mesh-system describe platformmesh platform-mesh
kubectl --namespace platform-mesh-system get platformmesh platform-mesh --output yaml
```

If the status does not identify the problem, check pods and Flux resources:

```shell
kubectl --namespace platform-mesh-system get pods
kubectl --namespace platform-mesh-system get helmreleases,ocirepositories
```

If the status points to a misconfigured value, fix the relevant `--set` flag and re-run the
`helm upgrade --install` command from step 3. Common causes: wrong `gateway.baseDomain`,
wrong `gateway.className`, or `load_balancer_address` not set in the shell session.


### Certificate not ready

If `kubectl wait` on the certificate times out:

```shell
kubectl --namespace platform-mesh-system describe certificate platform-mesh-domain
kubectl --namespace platform-mesh-system get certificaterequests
```

Check that cert-manager pods are running and that DNS resolves correctly from inside the
cluster.

### LoadBalancer address not assigned

```shell
kubectl --namespace platform-mesh-system describe service platform-mesh-prerequisites-traefik
```

The cloud controller manager must be functioning and have permission to provision a
load balancer. On clusters where `LoadBalancer` services are not supported natively, you
need a bare-metal LB solution (e.g. MetalLB) or a bring-your-own-gateway setup.

### `helm upgrade --install` fails pulling from `ghcr.io`

Confirm outbound OCI access from the machine running Helm:

```shell
helm pull oci://ghcr.io/platform-mesh/helm-charts/platform-mesh-prerequisites \
  --version "${platform_mesh_version}"
```

For air-gapped environments, follow the [air-gapped deployment guide](./install-air-gapped).

### Portal redirects to `<org-name>.<base-domain>` and the browser shows a certificate error

The wildcard certificate covers `*.<base-domain>` but the browser has not yet trusted the
CA. Import `platform-mesh-domain-ca.crt` into your trust store.

### Accessing Platform Mesh Portal

If you have deployed Platform Mesh with the default Keycloak, you will need to run the following steps to log into the UI.

In order to access the Platform Mesh Portal, you will need to create a user in the `welcome` realm:

1. Retrieve keycloak-admin credentials. Do not forget to change these!

    ```sh
    kubectl -n platform-mesh-system get secret keycloak-admin \
            -o go-template='{{.data.username | base64decode}}{{"\n"}}{{.data.password | base64decode}}'
    ```

2. Log into the master realm at `<base-domain>/keycloak/admin/master`

3. Switch to the `welcome` realm, create a new user, and set their credentials. Afterwards, set email-verified to true.

4. Log into Platform Mesh Portal with your newly created credentials.

## Next step

[Onboard an organization](./onboard-organization) -
create the first organization and configure initial user access.
