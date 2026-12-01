# Documentation and deployment guide

## Directory-based versions

All new documentation versions live on the main branch:

```text
content/
  index.md
  main/
    index.md
    concepts/
      .sidebar.yaml
      architecture.md
    assets/
      diagrams/
      img/
  v26.10/                   # Imported release snapshot
    ...
  public/                   # Shared branding assets
```

VitePress uses `content/` as its source root. Public page paths follow the filesystem, with `.md` converted to `.html` and `index.md` accessible through its directory URL:

```text
content/main/concepts/architecture.md → /main/concepts/architecture.html
content/main/concepts/index.md        → /main/concepts/
content/v26.11/concepts/index.md       → /v26.11/concepts/
```

There are no route rewrites. Adding a Markdown file publishes its page even when it is not listed in a sidebar. The root page redirects to `/main/`.

Only `main` and directories matching `v<number>.<number>` are discovered as documentation versions. Each version must have an `index.md`. Do not place private Markdown under `content/`, since VitePress publishes Markdown throughout that source tree.

## Sidebar configuration

Each documentation area maintains its own `.sidebar.yaml`, containing an ordered list of Markdown filenames and optional named groups:

```yaml
- index.md
- Foundations:
    - architecture.md
    - Personas:
        - personas/index.md
        - personas/platform-owner.md
```

Group headings belong in YAML; article labels do not. Each group is a single heading mapped to a non-empty list of filenames or nested groups. Groups are expanded by default. Nesting is limited to six levels, counting both groups and pages, to match VitePress's theme limit.

Paths are relative to the sidebar file, even inside nested groups. They must stay inside its area. Article entries remain plain filenames, never labels, URLs, or VitePress configuration objects. Duplicates are rejected across the entire sidebar, including different groups.

A listed page must provide its label through frontmatter:

```yaml
---
title: Platform Mesh architecture
navTitle: Architecture
---
```

`navTitle` is optional. When absent, the sidebar uses `title`. Headings and filenames are not fallback labels. Missing files, duplicate entries, malformed YAML, and missing titles fail validation.

Unlisted pages remain published and linkable. A subdirectory can have its own `.sidebar.yaml`; VitePress uses the most specific matching area for its pages. YAML grouping is independent of the filesystem hierarchy and does not change page URLs.

During development, changes to sidebar ordering, navigation titles, or the set of Markdown pages reload VitePress's configuration automatically.

## Portable links and assets

Use relative documentation links, including cross-section links:

```md
[Architecture](./architecture.md)
[Portal reference](../reference/components/portal.md)
![Architecture diagram](../assets/diagrams/high-level-arch-lgt.svg)
```

These paths are relative to the Markdown file. Avoid `/concepts/...`, `/main/...`, or hardcoded release prefixes inside documentation content.

Homepage actions must also use relative links:

```yaml
hero:
  actions:
    - theme: brand
      text: Tutorials
      link: ./tutorials/
```

Release-specific diagrams, screenshots, and examples belong inside the version directory. VitePress handles referenced assets through its normal asset pipeline; emitted asset names can be hashed. The 1:1 path convention concerns documentation pages, not generated JavaScript or image bundles.

`content/public/` contains deliberately shared assets, such as logos and the favicon. Updating a shared asset affects every version. Referencing shared assets from theme components requires `withBase()` so PR-preview prefixes are respected.

### Centralized legacy redirects

Site-wide compatibility URLs are listed in `.vitepress/redirects.yaml`, outside the versioned content:

```yaml
/getting-started/: https://platform-mesh.io/release-0.2/getting-started/
/getting-started/quick-start.html: https://platform-mesh.io/release-0.2/getting-started/quick-start.html
```

This is a custom build integration, not a native VitePress redirect setting. Source paths must start with `/` and end in `/` or `.html`. Destinations can be HTTPS URLs or absolute paths within this site. Directory paths generate `index.html`; the same output serves explicit `index.html` requests. GitHub Pages handles its usual directory and extensionless aliases.

The development server serves HTTP 302 redirects and reads YAML changes immediately. Static builds generate small, standalone HTML files with a JavaScript `location.replace`, meta refresh, and visible fallback link. JavaScript preserves query strings and anchors unless the destination specifies its own. GitHub Pages cannot configure real HTTP 301/302 responses for these routes.

Site-relative destinations receive the preview base. Absolute HTTPS destinations do not: the 0.2 archive is an existing production deployment, not part of local or PR builds. Both `/getting-started/...` and `/main/getting-started/...` point to `/release-0.2/getting-started/...`. Update this one file if that archive is moved to a new version prefix later.

Redirect generation fails rather than overwriting a built page. These compatibility files are not Markdown pages, sidebar entries, or search-index content. Do not copy them into each release. The obsolete `content/main/getting-started/`, `content/main/scenarios/`, and `content/main/overview/` directories, along with `content/main/scenarios.md`, have been removed. Scenarios URLs (`/scenarios.html`, `/scenarios/`, and `/scenarios/details.html`) and all former Overview pages redirect to their 0.2 archive pages as well, with or without the `/main` prefix. This includes Overview's `principles.html` and `design-decision.html`, which had already disappeared from main. The former `content/main/get-involved.md` is also removed; `/get-involved.html` and `/main/get-involved.html` redirect to the 0.2 archive page.

### Version-local redirect stubs

A page can redirect to another page using our custom relative `redirect` field:

```md
---
title: Old installation guide
redirect: ../how-to-guides/install-platform-mesh.md
---

Continue to [Install Platform Mesh](../how-to-guides/install-platform-mesh.md).
```

The build generates a meta-refresh URL inside the current version and deployment base. Redirects cannot escape their version or point at absolute/external URLs. The site-root entry point is the exception: it redirects from `content/index.md` to `./main/`.

Keep visible fallback links in redirect stubs. Redirect pages and pages with `search: false` are excluded from local search.

## Local development and builds

Use a current Node.js version. CI uses Node.js 26.

```sh
npm ci
npm test
npm run dev
```

Open `http://localhost:5173/main/`. All local version directories are available through the same server.

For a production build:

```sh
npm run build
npm run test:build
npm run preview
```

Open `http://localhost:4173/main/`. Output is written to `.vitepress/dist/`. The build also includes `versions.js`, `install.sh`, and `llms.txt`, so standalone previews do not depend on deployment jobs.

`npm run test:build` checks rendered local links, redirects, deployment prefixes, regular and lean page bundles, and required root files. It also checks that repository-maintenance pages are not published.

### Preview deployment prefixes

Only PR previews use a build base prefix. Production and ordinary local development use `/`.

```sh
PAGES_BASE=pr-preview/pr-123 npm run build
PAGES_BASE=pr-preview/pr-123 npm run test:build
PAGES_BASE=pr-preview/pr-123 npm run preview
```

Open `http://localhost:4173/pr-preview/pr-123/main/`. `DOCS_VERSION` is no longer used by the main branch's build.

The current PR workflow builds and verifies this preview-prefixed output. It does not publish a preview or post a preview link; adding publication is a separate task.

## Creating and maintaining releases

After choosing a version name that does not already exist:

```sh
cp -ar content/main content/v26.11
npm test
npm run build
npm run test:build
```

The copied directory contains its content, navigation metadata, redirect stubs, and release-specific assets. No central version-list edit or new source branch is required.

Edit `content/main/` for development documentation, or the appropriate `content/vXX.YY/` directory for a released version. A fix affecting several versions must be applied to each relevant directory.

Copying freezes content and navigation, not the rendering toolchain. All versions share the current VitePress configuration, theme, and dependencies. A combined build processes all versions; broken old content can block publication.

### Search policy

Local search retains the current combined index for the 26.10 import. Results include both main and v26.10 documentation. The version selector does not filter search results; release-scoped search remains a separate enhancement.

## GitHub Pages deployment

`.github/workflows/release.yml` builds on pushes to main and supports manual dispatch on main. It publishes the combined `.vitepress/dist/` output at the root of the `gh-pages` branch.

The deployment action cleans obsolete combined-site files but preserves:

- Existing `release-*` deployment directories.
- PR preview directories.
- The shared root-level `versions.js` until the serialized version-list job replaces it.

The pinned deployment action also preserves existing `CNAME` and `.nojekyll` files when they are absent from the build output. The local deployment test verifies these defaults together with nested release and preview preservation using rsync.

The build writes `.nojekyll` to disable GitHub Pages' Jekyll processing. This prevents leftover Markdown from becoming a second, unstyled documentation site. Root-level compatibility pages such as `/getting-started/` come from the centralized redirect list, not Markdown.

`content/index.md` is the sole source of the root entry page. `install.sh` and `llms.txt` are copied into the build output rather than published through a separate root-file deployment.

GitHub Pages should be configured to deploy from the `gh-pages` branch at `/ (root)`. The publishing workflow uses the existing platform-mesh-publisher GitHub App token and github-pages environment.

### Shared version list and legacy deployments

The main build embeds its discovered version directories and page lists into theme data. Its version selector therefore works in standalone builds and PR previews.

Production additionally loads `/versions.js`. This keeps the existing `window.PLATFORM_MESH_VERSIONS` format used by deployed release sites. A serialized `versions` job discovers built documentation directories on `gh-pages`, including `main`, new `vXX.YY` directories, and legacy `release-*` directories.

The shared job uses the existing `pages-shared-versions` concurrency group, also used by legacy release workflows. It reads `gh-pages` after acquiring that lock. Main's site deployment does not overwrite the shared list with its local-only build list.

Version switching preserves a page when available. Built-in page lists allow immediate fallback to the target version homepage for missing pages. For legacy deployments, the selector checks the target URL before navigating; releases 0.1 and 0.2 always open their homepage because their structure differs significantly.

PR previews do not load production's shared list, so switching versions stays inside the preview base.

The version list prefers a new `vXX.YY` directory over its matching legacy `release-XX.YY` alias, preventing duplicate labels during the transition. The client also handles stale shared lists this way. Legacy deployments are not deleted or redirected by this preference.

Version 26.10 has been imported from its refreshed upstream branch; see [version import notes](../docs/version-imports.md) for the source commit and adaptations. Other release imports are pending. Existing release source contents and workflows are not modified; their `/release-*/` sites remain available for old bookmarks.

## Toolchain compatibility

VitePress 1.6.4 requires Rollup-style page-bundle generation. The former Vite 8 override silently omitted lean page bundles despite reporting successful builds. The main branch now uses the patched Vite 6.4.6 override, verified with production builds and browser navigation.

Keep `npm run test:build` in CI when updating dependencies. A successful bundler exit alone is not sufficient evidence that VitePress's client router works.

## Related

- [Deployment verification](verify-deployment.md)
- [Contributor instructions](../README.md)
- [Writing style](../STYLE.md)
