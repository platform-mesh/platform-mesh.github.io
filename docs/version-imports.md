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

The existing `/release-26.10/` deployment remains untouched and continues serving old bookmarks. Once the new version is available, the site's selector and shared version-list generator prefer `v26.10` at `/docs/v26.10/` over the duplicate legacy `release-26.10` option. Other unimported releases remain selectable through their legacy deployments.

Local search retains the current combined index: results can come from shared site content, main documentation, or v26.10 documentation. Selecting a documentation version does not filter search results. Release-scoped search remains a separate enhancement.
