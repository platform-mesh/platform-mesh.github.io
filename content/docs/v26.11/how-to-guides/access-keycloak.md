---
title: Access the Keycloak admin console
personas:
  - platform-owner
---

# Access the Keycloak admin console

Keycloak is the default identity provider used for authentication in Platform Mesh.

## Open the admin console

Open:

```text
https://<base-domain>/keycloak/admin/
```

Sign in with the installation's admin credentials. For the initial login, a
cluster administrator can read the bootstrap credentials from the
`keycloak-admin` Secret in `platform-mesh-system`:

```shell
kubectl --namespace platform-mesh-system get secret keycloak-admin --output jsonpath='{.data.username}' | base64 --decode; echo
kubectl --namespace platform-mesh-system get secret keycloak-admin --output jsonpath='{.data.password}' | base64 --decode; echo
```

If you already have an existing portal session, open Keycloak in an incognito/private browser session.

After [onboarding an organization](./onboard-organization), the
organization appears as a dedicated Keycloak realm. Select it to manage the
organization's users.

![Keycloak Admin](../assets/img/keycloak-admin.png)

## Related

- [Keycloak reference](../reference/components/keycloak.md)
- [Account model](../concepts/account-model.md)
- [Authentication](../concepts/security/authentication.md)
- [Identity and authorization](../concepts/identity-and-authorization.md)
