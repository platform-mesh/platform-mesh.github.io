# Documentation version imports

This records the source snapshots and mechanical adaptations used when migrating branch-based documentation into version directories. The shared VitePress configuration, theme, workflows, and dependencies are not copied from release branches.

## v26.10

- Source: `platform-mesh/platform-mesh.github.io`, branch `release-26.10`.
- Source commit: `a46166b99bc9b0a407c73325283aa802926169e0` (PR #316).
- The upstream branch was fetched and the local tracking branch fast-forwarded before importing.
- Current destination: `content/docs/v26.10/`, published under `/docs/v26.10/`. The initial import used `content/v26.10/`; old `/v26.10/...` URLs now redirect to the new layout.

### Imported content

- The Tutorials, How-to guides, Concepts, and Reference areas. The initial import also included the original homepage and Community, but a subsequent site-wide refactoring made them version-independent. The current version root is a documentation overview; the shared homepage and Community use the current site content.
- All diagrams and screenshots from the release's `public/diagrams/` and `public/img/`, stored under `assets/` inside the version directory.
- Original page filenames and bodies, including 26.10-specific content such as `concepts/why-platform-mesh.md`. The import is not a copy of main.

### Mechanical adaptations

- Converted root-relative documentation links, image references, homepage actions, and redirect destinations into relative paths.
- Rebuilt grouped `.sidebar.yaml` files from the source branch's sidebar configuration, preserving its ordering and nested groups.
- Added `title` and optional `navTitle` frontmatter for pages listed in the sidebar, retaining original navigation labels.
- Used the shared current theme and branding assets, rather than importing a separate theme, toolchain, or deployment workflow.
- Removed pre-existing trailing whitespace flagged by `git diff --check`.

### Deliberately excluded

- Repository-maintenance files and deployment instructions.
- Retired pre-0.3 remnants: Getting started, Overview, Scenarios, and Get involved. Their compatibility redirects are maintained centrally in `.vitepress/redirects.yaml` and point to the 0.2 archive.
- Main-only material, including the 26.11 upgrade guides and Platform Mesh Manifesto.

### Compatibility and search

The existing `/release-26.10/` deployment remains untouched and continues serving old bookmarks. Once the new version is available, the site's selector and shared version-list generator prefer `v26.10` at `/docs/v26.10/` over the duplicate legacy `release-26.10` option. All currently published release branches have now been imported. The old deployed directories remain available for existing bookmarks, but the selector prefers their imported counterparts.

Local search retains the current combined index: results can come from shared site content and every imported documentation version. Selecting a documentation version does not filter search results. Release-scoped search remains a separate enhancement.

## v0.3, v0.4, and v0.5

All three upstream branches were fetched and their local tracking branches fast-forwarded before importing.

| Version | Source branch | Source commit | Destination | Documentation pages |
| --- | --- | --- | --- | --- |
| 0.3 | `release-0.3` | `880711e9a930c450b7239e805bc61ff86e7e46bb` | `content/docs/v0.3/` | 67 |
| 0.4 | `release-0.4` | `3e3049532ea2c1e9b189792031ac9a6eb5017b9a` | `content/docs/v0.4/` | 77 |
| 0.5 | `release-0.5` | `5b2825a298dcf4b745f6c601328f78dce5bffe9c` | `content/docs/v0.5/` | 81 |

### Content and navigation

- Imported each branch's Tutorials, How-to guides, Concepts, and Reference content, not a copy of main or 26.10.
- Rebuilt grouped area sidebars from that branch's configuration, with article labels in frontmatter and section links in the version-root sidebar.
- Preserved historical installation commands, including the source instructions targeting 0.3.0, 0.4.0, and 0.5.2 respectively.
- Kept genuine differences in available material: 0.3 has no code-based provider quickstart, and the air-gapped installation guide first appears in 0.5.
- Replaced marketing homepages with documentation overviews and reused shared Community content.
- Excluded the retired pre-0.3 source remnants, repository-maintenance files, and release-specific themes/workflows/toolchains.

### Mechanical adaptations

- Converted documentation links, image references, and redirect destinations to relative paths. Community links point to the shared site.
- Imported release-specific public diagrams and screenshots into each version's assets directory without changing their bytes.
- Added missing navigation titles and headings where the source supplied only body text.
- Removed trailing whitespace; explicit Markdown hard breaks use backslashes rather than trailing spaces.

Each version was checked with the combined production build, rendered-link/redirect/bundle verification, and the Node.js test suite before proceeding to the next import.

## v0.1 and v0.2

Both upstream branches were fetched and their local tracking branches fast-forwarded before importing.

| Version | Source branch | Source commit | Destination | Documentation pages | Assets |
| --- | --- | --- | --- | --- | --- |
| 0.1 | `release-0.1` | `3bb3dd88c39e4dc2f23dae74e7948257f5c0dc72` | `content/docs/v0.1/` | 13 | 29 |
| 0.2 | `release-0.2` | `f58de0cdee14857fb0504f3cf49bcd8f52efb8ca` | `content/docs/v0.2/` | 13 | 29 |

### Historical structure

These releases predate the Diátaxis restructuring. Their original Getting started, Overview, and Scenarios material is preserved in those directories, including the root `scenarios.md` page. They are genuine documentation in these versions, not the obsolete redirect remnants excluded from 0.3 and later.

The root sidebar links to the original areas. The Scenarios navigation lists the overview and the combined Scenario details file; that overview retains the original Provider-to-Consumer and Provider-to-Provider section links. The details page also exposes those sections in its outline. This avoids introducing duplicate file entries or putting article labels in YAML merely to recreate the old anchor-based sidebar entries.

Marketing homepages are replaced by documentation overviews. Get involved is shared community information and is not copied into either documentation version.

### Mechanical adaptations and repairs

- Converted documentation/image links to relative paths and added frontmatter navigation labels.
- Added missing page headings where the source contained only body text.
- Replaced unresolved historical `Project` and `Term` pseudo-components, including tags with attributes, with emphasis while retaining their text. The release themes did not define those components either.
- Preserved all public diagrams/screenshots byte-identically under assets. Files referenced through the former `docs/public/` path are also imported byte-identically under `assets/source/`, including the bootstrap-process drawing.
- Preserved intentional Markdown hard breaks while removing trailing whitespace.
- Kept the different setup instructions and screenshots: 0.1 references Helm charts 0.1.1 and includes Mailpit screenshots, while 0.2 retains its own source instructions and organization-login screenshots. External upstream references are left as recorded in each source snapshot.

### Redirects and switching

The centralized Getting started, Scenarios, and Overview compatibility redirects now point to `/docs/v0.2/...`, making them self-contained in local and PR-preview builds. Get involved redirects to shared `/community/`.

The imported 0.1 and 0.2 versions have full page lists and support matching-page switching between each other. Switching from today's different documentation structure falls back to the selected documentation overview when needed. Current selectors use their built-in full page lists rather than root-only navigation. The shared `versions.js` still marks the oldest imported options root-only for backwards compatibility with frozen legacy clients that cannot check missing pages. The current selector overrides those flags with its built-in page data, so matching-page switching between 0.1 and 0.2 remains available.
