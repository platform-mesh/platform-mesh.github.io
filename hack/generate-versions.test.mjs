import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { generateVersions, renderVersions } from './generate-versions.mjs'

test('discovers deployed releases, sorts numerically, and preserves legacy navigation', async t => {
  const root = await mkdtemp(join(tmpdir(), 'pm-versions-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const name of [
    'main', 'release-0.1', 'release-0.2', 'release-0.3', 'release-0.5',
    'release-26.9', 'release-26.10', 'release-27.1', 'pr-preview',
    'release-unpublished', 'release-26.11', 'v26.11', 'v26.10', 'v27.2', 'v28.1',
  ]) {
    await mkdir(join(root, name))
    if (!['release-26.11', 'v28.1'].includes(name)) await writeFile(join(root, name, 'index.html'), '')
  }
  await writeFile(join(root, 'release-28.1'), 'not a directory')

  const versions = await generateVersions(root)
  assert.deepEqual(versions.map(v => v.name), [
    'main', 'v27.2', 'release-27.1', 'v26.11', 'v26.10', 'release-26.9',
    'release-0.5', 'release-0.3', 'release-0.2', 'release-0.1',
  ])
  assert.equal(versions[0].label, 'main (latest)')
  assert.equal(versions[4].label, 'v26.10')
  assert.ok(!versions.some(version => version.name === 'release-26.10'))
  assert.deepEqual(versions.filter(v => v.rootOnly).map(v => v.name), [
    'release-0.2', 'release-0.1',
  ])

  const window = {}
  runInNewContext(renderVersions(versions), { window })
  assert.equal(JSON.stringify(window.PLATFORM_MESH_VERSIONS), JSON.stringify(versions))
})

test('discovers docs versions with their new paths and prefers them over root aliases', async t => {
  const root = await mkdtemp(join(tmpdir(), 'pm-versions-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const directory of ['main', 'v26.10', 'release-26.10', 'release-0.2', 'docs/main', 'docs/v26.10']) {
    await mkdir(join(root, directory), { recursive: true })
    await writeFile(join(root, directory, 'index.html'), '')
  }
  assert.deepEqual(await generateVersions(root), [
    { name: 'main', label: 'main (latest)', path: '/docs/main/' },
    { name: 'v26.10', label: 'v26.10', path: '/docs/v26.10/' },
    { name: 'release-0.2', label: 'v0.2', path: '/release-0.2/', rootOnly: true },
  ])
})

test('all imported releases suppress their legacy aliases and preserve pre-0.3 fallback for old selectors', async t => {
  const root = await mkdtemp(join(tmpdir(), 'pm-versions-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const versions = ['main', 'v26.10', 'v0.5', 'v0.4', 'v0.3', 'v0.2', 'v0.1']
  for (const version of versions) {
    const directories = [`docs/${version}`, version === 'main' ? 'main' : version.replace(/^v/, 'release-')]
    for (const directory of directories) {
      await mkdir(join(root, directory), { recursive: true })
      await writeFile(join(root, directory, 'index.html'), '')
    }
  }
  const discovered = await generateVersions(root)
  assert.deepEqual(discovered.map(version => version.name), versions)
  for (const version of discovered) {
    assert.equal(version.path, `/docs/${version.name}/`)
    assert.equal(Boolean(version.rootOnly), ['v0.1', 'v0.2'].includes(version.name))
  }
})

test('an empty deployment contains no versions', async t => {
  const root = await mkdtemp(join(tmpdir(), 'pm-versions-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  assert.deepEqual(await generateVersions(root), [])
})
