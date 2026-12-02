import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canonicalPagePath, isDocumentationPath, mergeVersions, versionFromPath, versionNavigationLink, versionSwitchTarget } from './version-paths.mjs'
import { redirectURL } from './redirects.mjs'

const main = { name: 'main', label: 'main (latest)', path: '/docs/main/' }
const release = { name: 'v26.11', label: 'v26.11', path: '/docs/v26.11/' }

test('imported versions replace duplicate legacy options and retain built page lists', () => {
  const built = { name: 'v26.10', label: 'v26.10', path: '/docs/v26.10/', pages: ['/', '/concepts/'] }
  assert.deepEqual(mergeVersions([
    { name: 'release-26.10', label: 'v26.10' },
    { name: 'release-0.2', label: 'v0.2', rootOnly: true },
    { name: 'v26.10', label: 'v26.10' },
    main,
  ], [main, built]), [main, built, { name: 'release-0.2', label: 'v0.2', rootOnly: true }])
  assert.deepEqual(mergeVersions([{ name: 'release-26.10', label: 'v26.10' }]), [{ name: 'release-26.10', label: 'v26.10' }])
})

test('built page lists override pre-0.3 shared-list flags intended for old selectors', () => {
  const built = { name: 'v0.1', label: 'v0.1', path: '/docs/v0.1/', pages: ['/', '/getting-started/'] }
  const [selected] = mergeVersions([{ ...built, rootOnly: true }], [built])
  assert.ok(!selected.rootOnly)
  assert.equal(versionSwitchTarget('/docs/v0.2/getting-started/', '/', selected, selected.pages), '/docs/v0.1/getting-started/')
})

test('detects documentation versions in production, preview, and source paths', () => {
  assert.equal(versionFromPath('docs/main/concepts/index.md'), 'main')
  assert.equal(versionFromPath('/docs/v26.11/concepts/architecture.html'), 'v26.11')
  assert.equal(versionFromPath('/release-0.5/concepts/'), 'release-0.5')
  assert.equal(versionFromPath('/pr-preview/pr-123/docs/v26.11/concepts/', '/pr-preview/pr-123/'), 'v26.11')
  assert.equal(versionFromPath('/'), 'main')
  assert.equal(versionFromPath('community/index.md'), 'main')
  assert.equal(versionFromPath('/v26.11/concepts/'), 'v26.11')
})

test('only documentation pages have version context for the selector', () => {
  for (const path of ['docs/main/index.md', '/docs/v26.10/tutorials/']) assert.ok(isDocumentationPath(path))
  for (const path of ['index.md', '/', 'community/index.md', '/community/chat.html', '/docs/', '/main/tutorials/']) {
    assert.equal(isDocumentationPath(path), false)
  }
  assert.ok(isDocumentationPath('/pr-preview/pr-123/docs/v26.10/', '/pr-preview/pr-123/'))
})

test('Documentation header link keeps the current docs version or defaults to main', () => {
  assert.equal(versionNavigationLink('docs/v26.11/concepts/architecture.md'), '/docs/v26.11/')
  assert.equal(versionNavigationLink('docs/v26.11/index.md'), '/docs/v26.11/')
  assert.equal(versionNavigationLink('index.md'), '/docs/main/')
  assert.equal(versionNavigationLink('community/index.md'), '/docs/main/')
})

test('switches matching docs pages without losing directory index semantics', () => {
  assert.equal(versionSwitchTarget('/docs/main/concepts/architecture.html', '/', release), '/docs/v26.11/concepts/architecture.html')
  assert.equal(versionSwitchTarget('/docs/v26.11/concepts/', '/', main), '/docs/main/concepts/')
  assert.equal(versionSwitchTarget('/docs/main/concepts/index.html', '/', release), '/docs/v26.11/concepts/')
  assert.equal(versionSwitchTarget('/docs/main/', '/', release), '/docs/v26.11/')
})

test('switching versions stays inside the preview base', () => {
  assert.equal(versionSwitchTarget('/pr-preview/pr-123/docs/main/concepts/', '/pr-preview/pr-123/', release), '/pr-preview/pr-123/docs/v26.11/concepts/')
})

test('missing pages and very old releases fall back to their documentation root', () => {
  assert.equal(versionSwitchTarget('/docs/main/new-page.html', '/', release, ['/', '/concepts/']), '/docs/v26.11/')
  assert.equal(versionSwitchTarget('/docs/main/concepts/', '/', release, ['/', '/concepts/']), '/docs/v26.11/concepts/')
  assert.equal(versionSwitchTarget('/docs/main/concepts/', '/', { name: 'release-0.1', rootOnly: true }), '/release-0.1/')
  assert.equal(versionSwitchTarget('/docs/main/concepts/', '/', { name: 'release-0.5', path: '/release-0.5/' }), '/release-0.5/concepts/')
  assert.equal(versionSwitchTarget('/release-0.5/concepts/', '/', main), '/docs/main/concepts/')
})

test('canonicalizes extensionless and directory paths', () => {
  assert.equal(canonicalPagePath('/concepts'), '/concepts.html')
  assert.equal(canonicalPagePath('/concepts/'), '/concepts/')
  assert.equal(canonicalPagePath('/concepts/index.html'), '/concepts/')
})

test('relative redirects preserve their release and preview base', () => {
  assert.equal(redirectURL('docs/main/how-to-guides/old.md', './install-platform-mesh'), '/docs/main/how-to-guides/install-platform-mesh.html')
  assert.equal(redirectURL('docs/v26.11/overview/index.md', '../concepts/'), '/docs/v26.11/concepts/')
  assert.equal(redirectURL('docs/v26.11/concepts/old.md', './architecture.md#overview', '/pr-preview/pr-123/'), '/pr-preview/pr-123/docs/v26.11/concepts/architecture.html#overview')
  assert.equal(redirectURL('docs/index.md', './main/', '/pr-preview/pr-123/'), '/pr-preview/pr-123/docs/main/')
})

test('rejects redirects that are absolute, external, or escape a version', () => {
  for (const target of ['/concepts/', 'https://example.com/', '//example.com/', '../../v26.11/', '../../../community/']) {
    assert.throws(() => redirectURL('docs/main/concepts/old.md', target), /relative documentation path|stay within/)
  }
})
