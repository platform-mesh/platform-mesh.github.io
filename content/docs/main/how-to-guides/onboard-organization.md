---
title: Onboard an organization
personas:
  - platform-owner
---

# Onboard an organization

Two paths are available for onboarding a new organization:

- **Portal** (recommended when the Platform Mesh portal is deployed): a
  browser-based flow that requires no `kubectl` access for the end user.
- **kubectl** (always available): a command-line flow for environments without
  a portal, or for operators who prefer direct API access.

## Initial user

Onboarding uses three separate login contexts. Select the realm in the
Keycloak admin console when managing users; the portal selects the realm
based on the URL you open.

| Context | Realm | Credentials and purpose |
| --- | --- | --- |
| Keycloak admin console | `master` | Bootstrap credentials from the `keycloak-admin` Secret in `platform-mesh-system`. Manage the users in the other realms. |
| Root portal, `https://<base-domain>/` | `welcome` | Initial user's email and password. Create organizations. |
| Organization portal, `https://<org-name>.<base-domain>/` | `<org-name>` | Organization user's email and separately configured password. Work inside that organization. |

`org` is the Account type; the organization's realm is named `<org-name>`,
not literally `org`.

```mermaid
%%{init: {"themeCSS": ".nodeLabel p { margin: 0; line-height: 1.5; }"}}%%
flowchart TD
    Admin["Keycloak admin: master realm<br/>Use keycloak-admin credentials"]
    Welcome["welcome realm<br/>Create user, verify email, set password"]
    Root["Root portal<br/>Sign in as welcome user and click Onboard"]
    Org["Organization realm: org-name<br/>User created with creator's email<br/>No password set"]
    Password["Verify email and set organization password<br/>Invitation or manual admin setup"]
    Portal["Organization portal<br/>Switch and sign in as organization user"]
    Admin -->|Select welcome realm| Welcome
    Welcome --> Root
    Root -->|Platform Mesh creates realm and user| Org
    Org --> Password
    Admin -->|Select organization realm| Password
    Password --> Portal
```

A cluster administrator prepares the initial user:

1. Open `https://<base-domain>/keycloak/admin/` and sign in
   with the Keycloak bootstrap credentials from the installation; see
   [Access the Keycloak admin console](./access-keycloak). Use a
   private browser window if you already have a portal session.
2. Switch from `master` to the `welcome` realm in the realm selector.
3. Under **Users**, create the initial user with a username, email address,
   first name, and last name, and turn on **Email verified**. Missing names
   must be supplied on the **Update profile** screen during the first login.
4. Open that user's **Credentials** tab and set a password. Give the user
   these credentials for the root portal login in step 1 below. If **Temporary**
   is on, the user must update the password during the first login.

Keep the admin console open for the organization account setup in step 3.

::: info
kcp rejects tokens whose `email_verified` claim is false.
:::

With `idp.registrationAllowed=true` in the platform-mesh-operator chart, users
can instead register from the login page.

## Portal-based onboarding

### 1. Open the portal

Navigate to `https://<base-domain>/` and log in with the `welcome` user's
credentials.

After login the portal shows the **Organization management** panel, on a page
titled "Welcome to the Platform Mesh Portal!". Its organization list is empty
until the first organization is onboarded. If it instead shows a "Welcome!
Let's get started." screen, the user is already inside an organization —
navigate back to the root portal URL to reach the Organization management
panel.

### 2. Create the organization

Enter the organization name in the **Organization name** field and click
**Onboard**. Platform Mesh creates an `Account` resource of type `org` and a
dedicated Keycloak realm for the organization in the background.

::: warning Set the organization password before switching
Before clicking **Switch**, complete the password setup in step 3 below.
:::

Wait for the **Switch** button to become active — this indicates the
organization workspace is ready.

### 3. Switch to the organization

The organization's Keycloak realm, `<org-name>`, has its own user accounts.
Onboarding creates a user with the creator's email in the organization realm.
It does not copy the password, name, or verified-email flag. Instead,
Keycloak emails the creator an invitation link to verify the address and set a
password for the new realm. Use that link before signing in to the
organization; the `welcome` realm password does not work there.

::: warning SMTP required for invitation email
The invitation email requires SMTP, which is not configured by default. Set
`server`, `port`, and `fromAddress` under
`components.services.pm-keycloak-operator.values.idp.smtp` in the
`platform-mesh-profile` ConfigMap. Keep these settings in the source that owns
the profile. Without SMTP, the email is not sent and the
organization creator cannot sign in. Keycloak logs
`Failed to send execute actions email: … Invalid sender address 'null'`, and
the portal does not report an error.
:::

Without SMTP, a Keycloak administrator prepares the account instead.
Return to the admin console signed in with the Keycloak
admin credentials, switch from `welcome` to the `<org-name>` realm, and open
**Users → `<user-email>`**. Edit the organization user that onboarding
created; you do not need to create another user. Changes to the user in
`welcome` do not update this organization account:

1. On **Details**, turn on **Email verified**, remove **Verify Email** from
   **Required user actions**, and click **Save**.
2. On **Credentials**, click **Set password**, enter a password, leave
   **Temporary** on, and click **Save**. Give this password to the user.

Click **Switch**. The portal redirects to the organization-scoped portal at
`https://<org-name>.<base-domain>/`.

The browser is redirected through the new organization's Keycloak realm. For a
first-time login in that realm you will go through several screens in sequence:

1. **Sign in** — enter your email and the password for the `<org-name>` realm.
2. **Update password** — set a new password if the account was pre-created by
   an administrator.
3. **Update profile** — enter first and last name if not yet on the account.
4. **Back to Application** — click the link to return to the portal after
   completing the profile setup.
5. You may be asked to sign in once more after these steps complete.

Work through each screen as it appears. Once all Keycloak setup screens are
done the portal loads the organization home page.

---

## kubectl-based onboarding

### 1. Create an OIDC kubeconfig

The user needs a kubeconfig that authenticates with the `kubectl oidc-login`
plugin. In the example below:

- `<base-domain>` is the Platform Mesh base domain.
- `<oidc-client-id>` is the Keycloak OIDC client ID for the `welcome-kubectl`
  client in the `welcome` realm; find it in the Keycloak admin console under
  **Clients → welcome-kubectl → Settings → Client ID**.
- `<oidc-issuer-url>` must exactly match the `issuer` field at
  `https://<base-domain>/keycloak/realms/welcome/.well-known/openid-configuration`.
  For HTTPS on port 443, the advertised issuer omits `:443`.
- `<base64-ca-bundle>` is a base64-encoded PEM bundle combining the kcp Root CA
  and the domain certificate CA (both are needed: kcp for the front-proxy TLS,
  the domain CA for the Keycloak OIDC endpoint).

Install the
[`kubectl oidc-login`](https://github.com/int128/kubelogin) plugin with
`kubectl krew install oidc-login`, then confirm that `kubectl oidc-login` is
available. Upgrade an existing plugin with `kubectl krew upgrade oidc-login`.
Install [Krew](https://krew.sigs.k8s.io/) first if necessary. Build
the CA bundle and paste the output in place of each `<base64-ca-bundle>`
placeholder below:

```shell
{ kubectl -n platform-mesh-system get secret root-ca \
    -o jsonpath='{.data.ca\.crt}' | base64 -d; \
  kubectl -n platform-mesh-system get secret domain-certificate \
    -o jsonpath='{.data.ca\.crt}' | base64 -d; } | base64 | tr -d '\n'
```

`kubectl oidc-login` connects to Keycloak itself and does not read the
cluster's `certificate-authority-data`. With a private CA, paste the output of
the following command in place of `<base64-domain-ca>`. If the domain
certificate is issued by a publicly trusted CA, remove the
`--certificate-authority-data` argument.

```shell
kubectl -n platform-mesh-system get secret domain-certificate \
  -o jsonpath='{.data.ca\.crt}'
```

Save the following as `user.kubeconfig`; the next steps use that file:

```yaml
apiVersion: v1
kind: Config
clusters:
  - name: base
    cluster:
      certificate-authority-data: <base64-ca-bundle>
      server: https://kcp.api.<base-domain>/clusters/root:orgs
  - name: default
    cluster:
      certificate-authority-data: <base64-ca-bundle>
      server: https://kcp.api.<base-domain>/clusters/root:orgs
  - name: workspace.kcp.io/current
    cluster:
      certificate-authority-data: <base64-ca-bundle>
      server: https://kcp.api.<base-domain>/clusters/root:orgs
  - name: workspace.kcp.io/previous
    cluster:
      certificate-authority-data: <base64-ca-bundle>
      server: https://kcp.api.<base-domain>/clusters/root:orgs
contexts:
  - name: base
    context:
      cluster: base
      user: platform-user
  - name: default
    context:
      cluster: default
      user: platform-user
  - name: workspace.kcp.io/current
    context:
      cluster: workspace.kcp.io/current
      user: platform-user
  - name: workspace.kcp.io/previous
    context:
      cluster: workspace.kcp.io/previous
      user: platform-user
current-context: workspace.kcp.io/current
preferences: {}
users:
  - name: platform-user
    user:
      exec:
        apiVersion: client.authentication.k8s.io/v1beta1
        command: kubectl
        args:
          - oidc-login
          - get-token
          - --certificate-authority-data=<base64-domain-ca>
          - --oidc-issuer-url=<oidc-issuer-url>
          - --oidc-client-id=<oidc-client-id>
          - --oidc-extra-scope=offline_access
          - --oidc-extra-scope=email
          - --oidc-extra-scope=profile
          - --oidc-pkce-method=S256
          - --grant-type=auto
        env: null
        interactiveMode: IfAvailable
        provideClusterInfo: false
```

### 2. Create the organization account

Save the following as `account.yaml` and apply it using the new user's OIDC
kubeconfig. The first `kubectl` call opens a browser window for the Keycloak
login:

```yaml
apiVersion: core.platform-mesh.io/v1alpha1
kind: Account
metadata:
  name: <organization-name>
spec:
  type: org
  displayName: <Organization Display Name>
  creator: <user-email>
```

```shell
kubectl --kubeconfig ./user.kubeconfig apply --filename account.yaml
```

### 3. Verify the account

```shell
kubectl --kubeconfig ./user.kubeconfig wait \
  --for=condition=Ready account/<organization-name> --timeout=10m
kubectl --kubeconfig ./user.kubeconfig get account <organization-name> --output yaml
```

If it times out, inspect the Account conditions; do not patch generated resources.

### 4. Access the organization

Complete the organization user setup in [Switch to the organization](#_3-switch-to-the-organization).
The `welcome` kubeconfig is for onboarding; organization access uses that
organization's realm. Copy `user.kubeconfig` to `organization.kubeconfig` and change:

- Every cluster `server` to `https://kcp.api.<base-domain>/clusters/root:orgs:<organization-name>`.
- `--oidc-issuer-url` to the exact issuer advertised by the `<organization-name>` realm.
- `--oidc-client-id` to the Client ID of the client named `kubectl` in that realm.

Sign in with the organization's credentials and verify access:

```shell
kubectl --kubeconfig ./organization.kubeconfig get accountinfo account
```

## Related

- [Install Platform Mesh](./install-platform-mesh) — prerequisite for this guide.
- [Access the Keycloak admin console](./access-keycloak) — manage users and realms.
- [Account resource reference](../reference/resources/account-resource) — full `Account` resource schema.
