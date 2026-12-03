---
title: Architecture
---

# Architecture

Platform Mesh is a composable platform built on the Kubernetes Resource Model. It provides one mechanism for offering, discovering, ordering, and managing services from different providers.

## Component layers

<div class="onion-light">

![Platform Mesh onion architecture diagram](../assets/diagrams/pm-onion-lgt.svg)

</div>
<div class="onion-dark">

![Platform Mesh onion architecture diagram](../assets/diagrams/pm-onion-drk.svg)

</div>

<style>
html.dark .onion-light, html.dark .arch-light { display: none; }
html:not(.dark) .onion-dark, html:not(.dark) .arch-dark { display: none; }
</style>

The **UI layer** includes the [Platform Mesh Portal](../reference/components/portal.md) and the [Kubernetes GraphQL gateway](../reference/components/kubernetes-graphql-gateway.md). The Portal is the consumer-facing experience. The gateway exposes Platform Mesh and kcp resources through GraphQL for UI clients.

The **core control plane** is [kcp](https://kcp.io). Platform Mesh uses kcp workspaces, APIExports, and APIBindings as its control-plane substrate. The account operator maps Platform Mesh accounts to that workspace hierarchy.

The **identity and authorization layer** uses [Keycloak](https://www.keycloak.org) for OpenID Connect authentication and [OpenFGA](https://openfga.dev) for relationship-based authorization.

The **deployment and supply chain layer** uses Flux and OCM to deliver and reconcile platform components.

The **connectivity layer** connects provider runtimes to the mesh. [api-syncagent](https://docs.kcp.io/api-syncagent/) is the low-effort CRD-based path. [multicluster-runtime](https://github.com/kubernetes-sigs/multicluster-runtime) is the custom-controller path. [kube-bind](https://kube-bind.io) can be used where APIs need to be projected into regular Kubernetes clusters.

## Component interaction

<div class="arch-light">

![Platform Mesh high-level architecture](../assets/diagrams/high-level-arch-lgt.svg)

</div>
<div class="arch-dark">

![Platform Mesh high-level architecture](../assets/diagrams/high-level-arch-drk.svg)

</div>

A typical request starts in the [portal](../reference/components/portal.md). The portal calls the [Kubernetes GraphQL gateway](../reference/components/kubernetes-graphql-gateway.md), which translates the request into Kubernetes Resource Model operations against a kcp workspace. kcp authenticates the request through Keycloak and authorizes it through Kubernetes RBAC and OpenFGA-backed authorization.

When a consumer creates a resource in their workspace, the resource exists in kcp through an APIBinding to a provider APIExport. A provider-side integration mechanism synchronizes the desired state to the provider runtime. The provider operator reconciles the real service and reports status back through the same control-plane path.

## Related

- [Platform Mesh Manifesto](./platform-mesh-manifesto.md)
- [Control planes](./control-planes.md)
- [Integration paths](./integration-paths.md)
- [Observability](./observability.md)
- [Component reference](../reference/components/)
