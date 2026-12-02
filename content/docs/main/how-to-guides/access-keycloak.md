---
title: Access the Keycloak admin console
personas:
  - platform-owner
---

# Access the Keycloak admin console

Keycloak is the default identity provider used for authentication in the local Platform Mesh setup.

## Open the admin console

Open:

```text
https://portal.localhost:8443/keycloak
```

Use:

- Username: `keycloak-admin`
- Password: `admin`

::: warning Local setup only
These credentials are for the local development environment only. Production deployments must use secure credentials and follow the organization's security policy.

If you already have an existing portal session, open Keycloak in an incognito/private browser session.
:::

After completing [Explore the example MSP](../tutorials/explore-example-msp.md), the organization you created appears as a dedicated Keycloak realm.

![Keycloak Admin](../assets/img/keycloak-admin.png)

## Related

- [Keycloak reference](../reference/components/keycloak.md)
- [Account model](../concepts/account-model.md)
- [Authentication](../concepts/security/authentication.md)
- [Identity and authorization](../concepts/identity-and-authorization.md)
