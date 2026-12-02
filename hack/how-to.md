# Documentation and deployment guide

## Shared site and versioned documentation

The homepage and Community are version-independent. Documentation versions live under `content/docs/`:

```text
content/
  index.md                  # Shared marketing homepage
  community/
    .sidebar.yaml
    index.md
    chat.md
    ...
  docs/
    index.md                # Symbolic redirect to latest stable documentation
    main/
      index.md              # Documentation overview, not another homepage
      .sidebar.yaml         # Documentation-area navigation
      concepts/
        .sidebar.yaml
        architecture.md
      assets/
        diagrams/
        img/
      ...
    v26.10/
      ...
  public/                   # Shared branding assets
```

VitePress uses `content/` as its source root. Public page paths follow the filesystem, with `.md` converted to `.html` and `index.md` accessible through its directory URL:

```text
content/index.md                            → /
content/community/index.md                  → /community/
content/docs/main/concepts/architecture.md  → /docs/main/concepts/architecture.html
content/docs/v26.10/concepts/index.md        → /docs/v26.10/concepts/
```

There are no route rewrites. Adding a Markdown file publishes its page even when it is absent from a sidebar. Do not place private Markdown under `content/`.

The header contains Documentation and Community. The logo links to `/`. From a documentation page, Documentation links to the current version's overview; from shared site pages it links to the latest stable documentation. The Release selector is centered at the top of the documentation sidebar, above Documentation. It appears only under `/docs/<version>/`, never on the homepage or Community pages. On mobile, open the sidebar's Menu to select a release.

Only `main` and directories matching `v<number>.<number>` inside `content/docs/` are discovered as documentation versions. Each must have an `index.md` documentation overview. Do not use the marketing `home` layout for that page.

## Sidebar configuration

Each documentation area maintains an ordered `.sidebar.yaml` with filenames and optional named groups:

```yaml
- Foundations:
  - architecture.md
  - Personas:
    - personas/index.md
    - personas/platform-owner.md
```

Article labels come from frontmatter, not YAML:

```yaml
---
title: Platform Mesh architecture
navTitle: Architecture
---
```

`navTitle` is optional and falls back to `title`. Headings and filenames are not fallback labels. Each group maps a single non-empty heading to a non-empty list. Groups are expanded by default; nesting is limited to six levels, counting groups and pages, to match VitePress.

Paths are relative to the sidebar file, even inside groups. They must stay inside its area. Missing files, duplicate entries across groups, malformed YAML, and missing titles fail validation. Unlisted pages remain published and linkable.

A subdirectory can have its own sidebar; VitePress uses the most specific matching area. The version-root `.sidebar.yaml` is special: its navigation is also prepended to each area sidebar, keeping Tutorials, How-to guides, Concepts, and Reference reachable without putting them in the global header. Its filenames and page frontmatter control the labels and order:

```yaml
- Documentation:
  - index.md
  - tutorials/index.md
  - how-to-guides/index.md
  - concepts/index.md
  - reference/index.md
```

Releases 0.1 and 0.2 keep their original Getting started, Overview, and Scenarios sections rather than the four Diátaxis areas. Their root YAML describes those historical sections; the loader does not impose a modern structure.

Shared Community navigation lives in `content/community/.sidebar.yaml` and is loaded only once. YAML grouping does not change page URLs.

During development, changing sidebar order, navigation titles, or the set of Markdown pages reloads the configuration automatically.

## Portable links and assets

Documentation links and release-specific assets use paths relative to their Markdown file:

```md
[Architecture](./architecture.md)
[Portal reference](../reference/components/portal.md)
![Architecture diagram](../assets/diagrams/high-level-arch-lgt.svg)
```

Keep version-specific links inside their documentation version. A reference to shared Community can leave the version tree, for example `../../../community/` from a tutorial page. Shared Community pages use `StableDocLink` for version-independent entry links:

```md
<StableDocLink path="tutorials/">Tutorials</StableDocLink>
<StableDocLink path="how-to-guides/install-platform-mesh.html">Install Platform Mesh</StableDocLink>
```

The component resolves the canonical page URL inside the latest stable version and applies any preview base. Omit `path` to link to that version's overview. Paths are relative to the version root; directory URLs, `.html`, and `.md` filenames are accepted, along with query strings and anchors. Missing target pages fail validation rather than silently linking elsewhere.

Homepage hero actions use `link: latest-stable:tutorials/` or `link: latest-stable:concepts/`. The page-data hook resolves these symbolic values before rendering. Do not copy the shared homepage into a release directory.

Release-specific diagrams, screenshots, and examples belong inside each version's `assets/` directory. VitePress may hash emitted asset filenames; the 1:1 URL convention applies to documentation pages, not generated bundles or images.

`content/public/` contains deliberately shared assets such as logos and the favicon. Theme components must use `withBase()` when referencing them so preview prefixes work.

## Redirects and old URLs

### Centralized legacy redirects

Pre-0.3 compatibility URLs live in `.vitepress/redirects.yaml`:

```yaml
/getting-started/: /docs/v0.2/getting-started/
/getting-started/quick-start.html: /docs/v0.2/getting-started/quick-start.html
```

Getting started, Scenarios, and Overview are preserved as genuine documentation in 0.1 and 0.2, but are no longer source areas in 0.3 and later. Their old unversioned root and `/main/` URLs point to the imported `/docs/v0.2/` pages. Get involved points to the shared Community page. These redirects now work entirely inside local and PR-preview builds; none requires the external legacy deployment.

This is a custom integration, not a native VitePress redirect setting. Source paths start with `/` and end in `/` or `.html`. Destinations are HTTPS URLs or absolute site paths; site paths receive the preview base. Directory sources generate `index.html`, also serving explicit index URLs.

The development server serves HTTP 302 redirects and reads YAML changes immediately. Static builds generate standalone HTML with JavaScript `location.replace`, meta refresh, and a visible fallback link. JavaScript preserves query strings and anchors unless the destination specifies its own. GitHub Pages cannot configure real HTTP 301/302 responses for these routes.

### Compatibility with the former all-versioned layout

`hack/site-redirects.mjs` derives compatibility redirects from the discovered versions and shared Community pages:

```text
/main/concepts/architecture.html   → /docs/main/concepts/architecture.html
/v26.10/tutorials/                 → /docs/v26.10/tutorials/
/main/community/                  → /community/
/v26.10/community/talks.html       → /community/talks.html
```

Former version roots such as `/main/` lead to the corresponding documentation overview. These are compatibility stubs only; canonical URLs still map directly to source files. They are not Markdown pages or search results. The same redirect machinery serves them in development and builds them for production.

Both kinds of compatibility redirects fail rather than overwrite a real built page. Existing `/release-*/` deployments are preserved, not redirected by this layout change.

### Version-local redirect stubs

For renamed pages within a documentation version, retain a small Markdown stub:

```md
---
title: Old installation guide
redirect: ./install-platform-mesh.md
---

Continue to [Install Platform Mesh](./install-platform-mesh.md).
```

The build resolves the redirect within `/docs/<version>/` and the deployment base. Version-local redirects cannot escape their version or point at absolute/external URLs. `content/docs/index.md` is outside a version and uses the symbolic latest-stable redirect described below.

Keep fallback links in redirect stubs. Redirect pages and pages with `search: false` are excluded from local search.

## Latest stable defaults

The latest stable release is the numerically highest directory matching `v<number>.<number>` under `content/docs/`. Selection is independent of directory iteration order and excludes `main`, prerelease names, and legacy deployment aliases. At least one stable version must exist; otherwise default-link resolution fails clearly instead of silently choosing development docs.

The documentation entry page does not hardcode a release:

```md
---
redirect: latest-stable
---

Continue to the <StableDocLink>latest stable documentation</StableDocLink>.
```

The same selection drives shared-page Documentation header links, homepage actions, and `StableDocLink` components. While reading an explicit documentation version, the header preserves that context, including main. Archived compatibility redirects remain pinned to their historical targets.

Copying a new highest numbered release directory is enough to advance these defaults on the next configuration reload/build. There is no separate latest-version list and no virtual `/docs/latest/` route; rendered links and redirects point directly at the discovered canonical version paths. Production and previews use their own source directories, not a possibly stale deployed version list.

## Local development and builds

Use a current Node.js version. CI uses Node.js 26.

```sh
npm ci
npm test
npm run dev
```

Open `http://localhost:5173/`, `/community/`, `/docs/main/`, or `/docs/v26.10/`. All versions share one server.

For production output:

```sh
npm run build
npm run test:build
npm run preview
```

Output is written to `.vitepress/dist/`, including `versions.js`, `install.sh`, `llms.txt`, and `.nojekyll`. The build verifier checks local links, redirects, deployment prefixes, regular and lean page bundles, compatibility outputs, and required root files.

Only PR previews use a deployment prefix:

```sh
PAGES_BASE=pr-preview/pr-123 npm run build
PAGES_BASE=pr-preview/pr-123 npm run test:build
PAGES_BASE=pr-preview/pr-123 npm run preview
```

Open `http://localhost:4173/pr-preview/pr-123/` or its `/docs/main/` path. `DOCS_VERSION` is not used. The PR workflow builds and verifies preview output but does not publish it or post a preview link.

## Creating and maintaining releases

Choose a name that does not exist, then copy only the documentation tree:

```sh
cp -ar content/docs/main content/docs/v26.11
npm test
npm run build
npm run test:build
```

The copy includes its overview, sidebar metadata, redirect stubs, and release-specific assets, not the marketing homepage or Community. No central version registration is needed; a new highest numbered release automatically becomes the stable default. Edit the new overview's title/introduction if desired.

Edit `content/docs/main/` for development or the relevant released directory for a released version. Apply multi-version fixes to each relevant directory. Copying freezes content and navigation, not the shared theme and toolchain. Broken old content can block the combined build.

Search currently uses one combined index for shared content and all imported docs versions. Selecting a version does not filter results. Release-scoped search remains a separate enhancement.

## GitHub Pages deployment

`.github/workflows/release.yml` builds on pushes to main and manual dispatch on main, then publishes `.vitepress/dist/` at the root of `gh-pages`. GitHub Pages should deploy that branch at `/ (root)` using the existing publishing app token and github-pages environment.

Cleanup preserves existing `release-*` deployments, PR previews, and `/versions.js` until its serialized regeneration. The pinned deployment action also preserves `CNAME` and `.nojekyll` when absent from source. A local rsync test covers preservation and removal of obsolete combined-site files.

The build emits `.nojekyll` to prevent leftover Markdown becoming an unstyled second site. `content/index.md` is the sole root homepage source. Root scripts are copied into the same build rather than deployed separately.

### Shared version list and legacy deployments

The theme embeds local version names, documentation root paths, and page lists. Standalone builds and PR previews do not depend on production's shared version list.

Production additionally loads `/versions.js`. The serialized `versions` job scans `/docs/main/`, `/docs/vXX.YY/`, and root-level legacy deployments on `gh-pages`. It uses the existing `pages-shared-versions` concurrency group and reads deployments after acquiring the lock. Main's site sync does not replace the shared list with its local-only list.

The list keeps `name`, `label`, and optional `rootOnly`, adding a `path` field for the documentation root. Old deployed selectors ignore that extra field and follow the old root aliases, which now redirect into `/docs/`. Imported versions suppress duplicate `release-XX.YY` options; the legacy deployment itself remains intact.

Switching versions preserves matching documentation pages and falls back to the target documentation overview when a page is absent. The imported 0.1 and 0.2 page lists allow matching-page switching between those historical versions as well. If a legacy deployment without a built page list is ever offered, its target is checked before navigation. The shared list retains root-only flags on the oldest release options for frozen clients that cannot check missing pages. The current selector overrides those flags with built-in full page data, preserving matching-page switching between imported 0.1 and 0.2.

PR previews use only their own version list and keep site navigation, version switching, and centralized compatibility redirects inside their base.

All currently published release branches are imported: 26.10 and 0.1 through 0.5. Existing legacy deployments remain untouched, but duplicate legacy options are hidden in favor of the imports. Source commits and adaptations are recorded in [version import notes](../docs/version-imports.md).

## Toolchain compatibility

VitePress 1.6.4 uses Rollup-style page-bundle generation. The former Vite 8 override omitted lean bundles despite reporting success. The current patched Vite 6.4.6 override is verified with builds and browser navigation. Keep `npm run test:build` in CI when updating dependencies.

## Related

- [Deployment verification](verify-deployment.md)
- [Contributor instructions](../README.md)
- [Writing style](../STYLE.md)
