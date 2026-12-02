# Verify documentation deployment

## Local checks before publication

```sh
npm ci
npm test
npm run build
npm run test:build
npm run preview
```

Open `http://localhost:4173/` and verify:

- [ ] The shared homepage renders at `/` without redirecting.
- [ ] The logo links to `/` from every area.
- [ ] The header menu contains only Documentation and Community, in addition to the existing GitHub link.
- [ ] No version selector appears on the homepage or Community pages.
- [ ] `/community/` has one shared sidebar and its links work.
- [ ] `/docs/` opens the highest numbered stable release's overview, not main or another marketing homepage. Its no-JavaScript redirect/fallback link uses the same target.
- [ ] Shared-page Documentation header links, homepage actions, and Community documentation links use that same stable release. Explicit docs version context, including main, is preserved.
- [ ] The centered Release selector appears above Documentation in the sidebar, not in the header.
- [ ] It offers main, v26.10, v0.5, v0.4, v0.3, v0.2, and v0.1 in that order, highlights the current release, and switches matching pages.
- [ ] Missing pages fall back to the selected documentation overview.
- [ ] The Documentation header link stays inside the selected version when already reading docs.
- [ ] Modern docs sidebars provide links to Tutorials, How-to guides, Concepts, and Reference, followed by the area's groups.
- [ ] The 0.1 and 0.2 sidebars preserve Getting started, Overview, and Scenarios instead, with working Scenario section links and bootstrap diagrams.
- [ ] Sidebar labels and ordering match frontmatter and `.sidebar.yaml`.
- [ ] Local search finds shared content and imported documentation versions; results are not version-filtered.
- [ ] Images, diagrams, and client-side navigation work.
- [ ] Version-local redirect stubs remain inside `/docs/<version>/`.
- [ ] Former `/main/...` and `/v26.10/...` URLs redirect to `/docs/...`; their Community URLs redirect to `/community/`.
- [ ] Pre-0.3 compatibility URLs redirect to the imported `/docs/v0.2/` pages; Get involved redirects to shared Community.
- [ ] Navigation works at mobile widths.

`npm run test:build` verifies rendered local links and redirects, regular and lean page bundles, required root files, compatibility redirect outputs, and the deployment base. A successful bundler exit alone does not guarantee working client navigation.

## Preview-prefixed builds

```sh
PAGES_BASE=pr-preview/pr-123 npm run build
PAGES_BASE=pr-preview/pr-123 npm run test:build
PAGES_BASE=pr-preview/pr-123 npm run preview
```

Open `http://localhost:4173/pr-preview/pr-123/` and verify:

- [ ] Homepage, logo, Community, docs navigation, assets, and redirects retain the preview prefix.
- [ ] The selector is hidden on shared pages and appears under `/docs/<version>/`.
- [ ] Switching versions stays in the preview and uses only versions included in that build.
- [ ] Old-layout URL redirects also retain the preview prefix.
- [ ] Compatibility redirects stay in the preview, including Getting started, Overview, Scenarios, and Get involved.

The PR workflow currently builds and verifies this output but does not publish a preview site.

## Copying a documentation release

Use a disposable clone or isolated test directory:

```sh
cp -ar content/docs/main content/docs/v99.99
npm test
npm run build
npm run test:build
npm run preview
```

Verify:

- [ ] `/docs/v99.99/` exists without central registration.
- [ ] Its overview, sidebar labels/groups, section links, images, and redirects work.
- [ ] The homepage and Community are not copied or versioned.
- [ ] Matching-page switching and missing-page fallback work in production and preview bases.
- [ ] The global logo still links to the shared homepage.
- [ ] With v99.99 as the highest stable version, `/docs/`, shared header links, homepage actions, and Community documentation links automatically target v99.99 without any default-version edits.

Remove the temporary directory after testing. Search remains combined across shared content and included versions.

## GitHub Pages after deployment

After an authorized push/merge and successful release workflow:

1. Confirm the build and shared-version-list jobs succeeded.
2. Inspect `gh-pages` or fetch it into a separate clone.
3. Check the expected deployment structure:

   ```text
   gh-pages/
     index.html              # Shared homepage
     community/
     docs/
       index.html
       main/
       v26.10/
       v0.1/ ... v0.5/
     main/                   # Generated old-layout redirect stubs only
     v26.10/                 # Generated old-layout redirect stubs only
     getting-started/        # Centralized 0.2 compatibility redirects
     scenarios.html
     scenarios/
     overview/
     get-involved.html
     versions.js
     .nojekyll
     install.sh
     llms.txt
     assets/
     release-*/              # Existing legacy deployments preserved
     pr-preview/             # Existing previews preserved
   ```

4. Exercise shared pages, docs, selector visibility/switching, search, images, sidebar groups, and mobile navigation.
5. Confirm old-layout aliases and centralized pre-0.3 redirects work, including query strings and anchors.
6. Confirm existing `/release-*/` pages, assets, and the `CNAME` domain configuration remain intact.
7. Confirm `/install.sh`, `/llms.txt`, and `.nojekyll` exist.
8. Check `/versions.js`: imported versions use `/docs/<version>/` paths, appear once, and suppress duplicate legacy aliases. All known releases should use imported options, without duplicate `release-*` options.
9. Confirm an existing legacy site's selector still works through root compatibility aliases.

Cleanup must preserve `release-*`, `pr-preview`, and `versions.js`. The serialized list job retains the `pages-shared-versions` concurrency group used by existing release workflows.

## Troubleshooting

### Sidebar validation fails

Check for a YAML list of relative Markdown filenames or named groups. Each group maps one non-empty heading to a non-empty list. Nesting stays within six levels. Every listed file exists inside its sidebar area, appears only once across groups, and provides a non-empty `navTitle` or `title`.

### A copied version links to main or the site root unexpectedly

Use relative paths within its docs directory. Shared Community links intentionally leave the version, while homepage calls to action and shared Community's documentation links intentionally use the dynamically selected latest stable release.

### Images fail only in previews

Release-specific assets use relative references. Shared assets in theme components require `withBase()`.

### Navigation breaks after a dependency update

Check `.js` and `.lean.js` bundles for every entry in `hashmap.json` using `npm run test:build`. The former Vite 8 override dropped lean bundles without failing the build.

### Legacy versions disappear or appear twice

Inspect the shared-list job and `/versions.js`. Imported versions are discovered under `docs/`, while unimported legacy versions remain at the deployment root. Imported names take precedence over their `release-*` aliases. Removing old deployment directories is a separate, explicit task.

## Related

- [Documentation and deployment guide](how-to.md)
- [Contributor instructions](../README.md)
