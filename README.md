# Platform Mesh Website

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/platform-mesh/platform-mesh.github.io/badge)](https://scorecard.dev/viewer/?uri=github.com/platform-mesh/platform-mesh.github.io)

This repository backs the website of the Platform Mesh project.

The homepage and Community are shared. Only documentation is versioned:

```text
content/index.md                            → /
content/community/index.md                  → /community/
content/docs/main/concepts/architecture.md  → /docs/main/concepts/architecture.html
content/docs/v26.10/concepts/architecture.md → /docs/v26.10/concepts/architecture.html
```

All source versions are maintained on the main branch. VitePress uses filesystem routing without route rewrites. The header contains Documentation and Community; the logo links to the homepage. The labeled Release selector sits above the Documentation heading in the sidebar and appears only within documentation. `/docs/` and documentation links from shared site pages automatically use the highest numbered stable `vXX.YY` directory; links within documentation retain the current version.

Documentation follows the [Diátaxis](https://diataxis.fr) framework:

- **Tutorials** – guided, learning-oriented walkthroughs.
- **How-to guides** – task-oriented recipes.
- **Concepts** – architecture and background explanations.
- **Reference** – components and resource reference.

## Contributing

1. Fork the repository and create a branch for your changes.
2. Edit development documentation under `content/docs/main/`, released documentation under its version directory, or shared site content under `content/`.
3. Follow [STYLE.md](STYLE.md). A sidebar page must provide a frontmatter `title` or a shorter `navTitle`.
4. Add or reorder filenames in the area's `.sidebar.yaml`. Named groups can contain filenames or nested groups; article labels come from frontmatter, not YAML.
5. Use relative documentation and release-specific asset links, including cross-section links.
6. Test locally:

   ```sh
   npm ci
   npm test
   npm run dev
   # Homepage: http://localhost:5173/
   # Latest stable documentation: http://localhost:5173/docs/
   # Development documentation: http://localhost:5173/docs/main/
   # Community: http://localhost:5173/community/
   ```

   For a production build:

   ```sh
   npm run build
   npm run test:build
   npm run preview
   # Open http://localhost:4173/
   ```

7. Commit your changes, push to your fork, and open a pull request against main.

To create a future documentation release:

```sh
cp -ar content/docs/main content/docs/v26.11
npm test
npm run build
npm run test:build
```

No central version registration or default-version edit is necessary. A new highest numbered release automatically becomes the stable default. Homepage and Community are outside the copied directory and remain shared. Each documentation version has its own overview and area sidebars.

All currently published release branches are imported: 26.10, 0.5, 0.4, 0.3, 0.2, and 0.1. The oldest two retain their original Getting started, Overview, and Scenarios organization. Existing `/release-*/` deployments remain available for old bookmarks. Former `/main/...` and `/v26.10/...` URLs redirect to their new documentation or shared Community locations. See [version import notes](docs/version-imports.md).

Search currently uses one combined index covering shared content and all imported documentation versions. The selector does not filter search results.

## Navigation, versioning, and deployment

- [Documentation and deployment guide](hack/how-to.md)
- [Deployment verification checklist](hack/verify-deployment.md)

Only `content/` is scanned for published Markdown. Repository-maintenance documentation stays outside that directory.

## Diagrams

Release-specific diagrams and screenshots live inside each documentation version's `assets/` directory. Shared branding assets live in `content/public/`.

Diagrams are made with Excalidraw. The shared drawing is available through this read-only link:

https://link.excalidraw.com/readonly/NGxHb0Dkpp1pZKTFeW1h?darkMode=true

<p align="center"><img alt="Bundesministerium für Wirtschaft und Energie (BMWE)-EU funding logo" src="https://apeirora.eu/assets/img/BMWK-EU.png" width="400"/></p>
