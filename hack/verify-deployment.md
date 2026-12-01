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

- [ ] The root redirects to `/main/`.
- [ ] The header version selector offers main and v26.10.
- [ ] Switching versions preserves matching pages and falls back to the target homepage for missing pages.
- [ ] Top navigation links stay inside the selected version.
- [ ] Sidebar labels match page `navTitle` or `title` frontmatter.
- [ ] Sidebar ordering matches the area's `.sidebar.yaml`.
- [ ] Pages absent from the sidebar remain accessible through their direct URLs.
- [ ] Clicking several documentation links works without a full page reload.
- [ ] Local search finds relevant documentation from both main and v26.10. Search is combined, not filtered by the selector.
- [ ] Images and diagrams render.
- [ ] Version-local documentation redirect stubs reach their new locations.
- [ ] Legacy Getting started, Scenarios, and Overview URLs redirect to the corresponding production 0.2 archive pages, both at the root and under `/main/`. This deliberately leaves the local site because the archive is not included in local builds.
- [ ] Navigation also works at mobile viewport widths.

`npm run test:build` checks local rendered links and redirects, regular and lean page bundles, required root files, and the deployment base. Missing lean bundles can break client navigation even when a build reports success.

## Verify preview-prefixed builds

```sh
PAGES_BASE=pr-preview/pr-123 npm run build
PAGES_BASE=pr-preview/pr-123 npm run test:build
PAGES_BASE=pr-preview/pr-123 npm run preview
```

Open `http://localhost:4173/pr-preview/pr-123/main/` and verify:

- [ ] Navigation, redirects, logos, diagrams, and screenshots retain the preview prefix.
- [ ] The version selector uses only versions included in the preview build.
- [ ] Ordinary documentation navigation stays in the preview. Centralized compatibility redirects deliberately go to the production 0.2 archive.

The PR workflow currently builds and verifies preview-prefixed output; it does not publish a preview site.

## Verify copying a release directory

Use a disposable clone or isolated test directory, not a committed pretend release:

```sh
cp -ar content/main content/v99.99
npm test
npm run build
npm run test:build
npm run preview
```

Verify:

- [ ] `/v99.99/` exists without central configuration changes.
- [ ] Its sidebar labels and order match main's copied metadata.
- [ ] Top navigation remains inside `/v99.99/`.
- [ ] Relative cross-section links and assets resolve within the copied release.
- [ ] Copied redirect stubs remain inside `/v99.99/`.
- [ ] Switching between main and v99.99 preserves matching pages.
- [ ] A page absent from the target release falls back to that release's homepage.
- [ ] The same behavior works inside a preview base.

Remove the temporary directory after testing. Local search remains combined across included versions; release-scoped search is a separate enhancement.

## Verify GitHub Pages after deployment

No production publication is required for local development. After an authorized push/merge and successful release workflow:

1. Confirm both the build and shared-version-list jobs succeeded.
2. Inspect the `gh-pages` branch or fetch it into a separate clone.
3. Check the expected deployment structure:

   ```text
   gh-pages/
     index.html
     versions.js
     .nojekyll
     getting-started/        # Generated compatibility redirects, no Markdown
     scenarios.html
     scenarios/
     overview/
     install.sh
     llms.txt
     assets/
     main/
       index.html
       concepts/
         architecture.html
     release-*/             # Existing deployments preserved
     pr-preview/            # Existing previews preserved
   ```

4. Confirm the root page redirects to `/main/`.
5. Open main documentation and exercise desktop/mobile navigation, sidebars, search, images, and redirects.
6. Confirm existing `/release-*/` pages and their assets still load. Check Getting started, Scenarios, and Overview URLs at both the root and `/main/` redirect to their corresponding `/release-0.2/` pages. Confirm `.nojekyll` exists and stale root-level Markdown is no longer rendered by Jekyll.
7. Confirm `/install.sh` and `/llms.txt` remain available and the existing `CNAME` custom-domain configuration is preserved.
8. Inspect `/versions.js`: it must include main and all published release directories with `index.html`, without PR previews or unpublished directories.
9. Confirm main's selector offers v26.10 only once, prefers `/v26.10/` over `/release-26.10/`, and still offers unimported legacy releases.
10. Confirm an existing legacy release's selector still understands the shared version-list format.

The deployment action must preserve `release-*`, `pr-preview`, and `versions.js` during its cleanup. The serialized shared-list job uses `pages-shared-versions`, retaining compatibility with existing release workflows.

## Troubleshooting

### A sidebar page fails validation

Check that `.sidebar.yaml` is a YAML list of relative Markdown filenames or named groups. Each group must map one non-empty heading to a non-empty list. Nesting must stay within six levels. Each listed file must exist inside the sidebar area, appear only once across all groups, and provide a non-empty `navTitle` or `title` in frontmatter.

### A copied version links to main or the site root

Look for absolute documentation links or hardcoded version prefixes in the copied Markdown, homepage actions, or redirect metadata. Use relative paths instead.

### Images fail only in previews

Release-specific images should be relative references inside the release directory. Shared assets referenced from theme components need `withBase()`.

### Navigation fails after a dependency update

Run `npm run test:build` and check that both `.js` and `.lean.js` bundles exist for every page in `hashmap.json`. The former Vite 8 override dropped lean bundles without failing the build.

### Legacy versions disappear from the dropdown

Inspect the shared-list workflow job and `/versions.js`. Main's standalone build knows only its source directories; legacy deployments are added by the serialized job after reading `gh-pages`.

### A removed source directory still appears as a release

The selector's production list describes deployed directories, not Git branches. Legacy deployment directories are deliberately preserved during this migration. Removing or redirecting them is a separate, explicit migration task.

## Related

- [Documentation and deployment guide](how-to.md)
- [Contributor instructions](../README.md)
