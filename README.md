# Platform Mesh Website

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/platform-mesh/platform-mesh.github.io/badge)](https://scorecard.dev/viewer/?uri=github.com/platform-mesh/platform-mesh.github.io)

This repository backs the website of the Platform Mesh project.

Development documentation lives in `content/main/`; the imported 26.10 release lives alongside it in `content/v26.10/`. Future snapshots use `content/vXX.YY/`, all maintained on the main branch. VitePress builds them together, using their filesystem paths as public URLs:

```text
content/main/concepts/architecture.md
→ /main/concepts/architecture.html
```

The documentation follows the [Diátaxis](https://diataxis.fr) framework:

- **Tutorials** (`content/main/tutorials/`) – guided, learning-oriented walkthroughs.
- **How-to guides** (`content/main/how-to-guides/`) – task-oriented recipes.
- **Concepts** (`content/main/concepts/`) – architecture and background explanations.
- **Reference** (`content/main/reference/`) – components and resource reference.

## Contributing

1. Fork the repository and create a branch for your changes.
2. Edit the documentation under `content/main/`.
3. Follow [STYLE.md](STYLE.md). For a page listed in a sidebar, provide a `title` in YAML frontmatter and, optionally, a shorter `navTitle`.
4. Add or reorder filenames in the area's `.sidebar.yaml` when changing navigation. Named groups can contain filenames or nested groups; article labels still come from frontmatter, not YAML. Do not use URLs.
5. Use relative links for documentation pages and release-specific assets, including cross-section links.
6. Test locally:

   ```sh
   npm ci
   npm test
   npm run dev
   # Open http://localhost:5173/main/
   ```

   To check the production output:

   ```sh
   npm run build
   npm run test:build
   npm run preview
   # Open http://localhost:4173/main/
   ```

7. Commit your changes, push to your fork, and open a pull request against main.

To create a future release snapshot:

```sh
cp -ar content/main content/v26.11
npm test
npm run build
npm run test:build
```

No central version or sidebar registration is necessary. Version 26.10 has been imported; the older releases are still pending. Existing `/release-*/` deployments remain available for old bookmarks during the transition. See [version import notes](docs/version-imports.md) for source snapshots and adaptations.

The header selector switches between main and imported releases automatically. Local search currently searches all imported versions together; it is not filtered by the selected version.

## Navigation, versioning, and deployment

- [Documentation and deployment guide](hack/how-to.md)
- [Deployment verification checklist](hack/verify-deployment.md)

Only `content/` is scanned for published Markdown. Repository-maintenance documentation stays outside that directory.

## Diagrams

Release-specific diagrams and screenshots live in `content/main/assets/`. Shared branding assets live in `content/public/`.

Diagrams are made with Excalidraw. The shared drawing is available through this read-only link:

https://link.excalidraw.com/readonly/NGxHb0Dkpp1pZKTFeW1h?darkMode=true

<p align="center"><img alt="Bundesministerium für Wirtschaft und Energie (BMWE)-EU funding logo" src="https://apeirora.eu/assets/img/BMWK-EU.png" width="400"/></p>
