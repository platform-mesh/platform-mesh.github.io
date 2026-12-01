import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canonicalPagePath, mergeVersions, versionFromPath, versionNavigationLink, versionSwitchTarget } from './version-paths.mjs'
import { redirectURL } from './redirects.mjs'

const main = { name: 'main', label: 'main (latest)' }
const release = { name: 'v26.11', label: 'v26.11' }

test('imported versions replace duplicate legacy options and retain built page lists', () => {
  const built = { name: 'v26.10', label: 'v26.10', pages: ['/', '/concepts/'] }
  assert.deepEqual(mergeVersions([
    { name: 'release-26.10', label: 'v26.10' },
    { name: 'release-0.2', label: 'v0.2', rootOnly: true },
    { name: 'v26.10', label: 'v26.10' },
    main,
  ], [main, built]), [main, built, { name: 'release-0.2', label: 'v0.2', rootOnly: true }])
  assert.deepEqual(mergeVersions([{ name: 'release-26.10', label: 'v26.10' }]), [{ name: 'release-26.10', label: 'v26.10' }])
})

test('detects current versions in production, preview, and source paths', () => {
  assert.equal(versionFromPath('main/concepts/index.md'), 'main')
  assert.equal(versionFromPath('/v26.11/concepts/architecture.html'), 'v26.11')
  assert.equal(versionFromPath('/release-0.5/concepts/'), 'release-0.5')
  assert.equal(versionFromPath('/pr-preview/pr-123/v26.11/concepts/', '/pr-preview/pr-123/'), 'v26.11')
  assert.equal(versionFromPath('/'), 'main')
  assert.equal(versionFromPath('index.md'), 'main')
})

test('top navigation is derived from the current source directory', () => {
  assert.equal(versionNavigationLink('v26.11/concepts/architecture.md', 'tutorials'), '/v26.11/tutorials/')
  assert.equal(versionNavigationLink('v26.11/index.md'), '/v26.11/')
  assert.equal(versionNavigationLink('index.md', 'concepts'), '/main/concepts/')
})

test('switches matching pages without losing directory index semantics', () => {
  assert.equal(versionSwitchTarget('/main/concepts/architecture.html', '/', release), '/v26.11/concepts/architecture.html')
  assert.equal(versionSwitchTarget('/v26.11/concepts/', '/', main), '/main/concepts/')
  assert.equal(versionSwitchTarget('/main/concepts/index.html', '/', release), '/v26.11/concepts/')
  assert.equal(versionSwitchTarget('/main/', '/', release), '/v26.11/')
})

test('switching versions stays inside the preview base', () => {
  assert.equal(versionSwitchTarget('/pr-preview/pr-123/main/concepts/', '/pr-preview/pr-123/', release), '/pr-preview/pr-123/v26.11/concepts/')
})

test('missing pages and very old releases fall back to the version homepage', () => {
  assert.equal(versionSwitchTarget('/main/new-page.html', '/', release, ['/', '/concepts/']), '/v26.11/')
  assert.equal(versionSwitchTarget('/main/concepts/', '/', release, ['/', '/concepts/']), '/v26.11/concepts/')
  assert.equal(versionSwitchTarget('/main/concepts/', '/', { name: 'release-0.1', rootOnly: true }), '/release-0.1/')
})

test('canonicalizes extensionless and directory paths', () => {
  assert.equal(canonicalPagePath('/concepts'), '/concepts.html')
  assert.equal(canonicalPagePath('/concepts/'), '/concepts/')
  assert.equal(canonicalPagePath('/concepts/index.html'), '/concepts/')
})

test('relative redirects preserve their release and preview base', () => {
  assert.equal(redirectURL('main/getting-started/quick-start.md', '../how-to-guides/install-platform-mesh'), '/main/how-to-guides/install-platform-mesh.html')
  assert.equal(redirectURL('v26.11/overview/index.md', '../concepts/'), '/v26.11/concepts/')
  assert.equal(redirectURL('v26.11/concepts/old.md', './architecture.md#overview', '/pr-preview/pr-123/'), '/pr-preview/pr-123/v26.11/concepts/architecture.html#overview')
  assert.equal(redirectURL('index.md', './main/', '/pr-preview/pr-123/'), '/pr-preview/pr-123/main/')
})

test('rejects redirects that are absolute, external, or escape a version', () => {
  for (const target of ['/concepts/', 'https://example.com/', '//example.com/', '../../v26.11/']) {
    assert.throws(() => redirectURL('main/concepts/old.md', target), /relative documentation path|stay within/)
  }
})
