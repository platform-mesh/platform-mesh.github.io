import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { loadNavigation, pageLink, readFrontmatter } from './docs-navigation.mjs'
import { latestStableVersion } from './version-paths.mjs'

async function fixture(t, sidebar = '- index.md\n- guide.md\n') {
  const root = await mkdtemp(join(tmpdir(), 'pm-navigation-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const area = join(root, 'docs', 'main', 'tutorials')
  await mkdir(area, { recursive: true })
  await writeFile(join(root, 'docs', 'main', 'index.md'), '---\ntitle: Documentation\n---\n')
  await writeFile(join(area, '.sidebar.yaml'), sidebar)
  await writeFile(join(area, 'index.md'), '---\ntitle: Tutorials\n---\n')
  await writeFile(join(area, 'guide.md'), '---\ntitle: Full guide title\nnavTitle: Short guide\n---\n# Guide\n')
  return { root, area }
}

test('loads file-only sidebars in order and uses frontmatter labels', async t => {
  const { root } = await fixture(t)
  const nav = loadNavigation(root)
  assert.deepEqual(nav.sidebar, {
    '/docs/main/tutorials/': [
      { text: 'Tutorials', link: '/docs/main/tutorials/' },
      { text: 'Short guide', link: '/docs/main/tutorials/guide.html' },
    ],
  })
  assert.deepEqual(nav.versions, [{ name: 'main', label: 'main (latest)', path: '/docs/main/', pages: ['/', '/tutorials/guide.html', '/tutorials/'] }])
})

test('discovers copied versions, nested sidebars, and unlisted pages without config entries', async t => {
  const { root, area } = await fixture(t)
  const { cp } = await import('node:fs/promises')
  for (const version of ['v26.9', 'v26.11', 'v27.1']) {
    await cp(join(root, 'docs', 'main'), join(root, 'docs', version), { recursive: true })
  }
  await mkdir(join(root, 'unrelated'))
  await mkdir(join(area, 'nested'))
  await writeFile(join(area, 'nested', 'index.md'), '---\ntitle: Nested\n---\n')
  await writeFile(join(area, 'nested', '.sidebar.yaml'), '- index.md\n')
  await writeFile(join(area, 'unlisted.md'), '# No navigation metadata needed\n')
  const nav = loadNavigation(root)
  assert.deepEqual(nav.versions.map(v => v.name), ['main', 'v27.1', 'v26.11', 'v26.9'])
  assert.equal(latestStableVersion(nav.versions).path, '/docs/v27.1/')
  assert.equal(nav.sidebar['/docs/v26.11/tutorials/'][1].link, '/docs/v26.11/tutorials/guide.html')
  assert.equal(nav.sidebar['/docs/main/tutorials/nested/'][0].text, 'Nested')
  assert.ok(nav.versions[0].pages.includes('/tutorials/unlisted.html'))
  assert.ok(!nav.sidebar['/docs/main/tutorials/'].some(item => item.link.endsWith('unlisted.html')))
})

for (const [name, yaml, error] of [
  ['mapping', 'nav: [guide.md]', /expected a YAML list/],
  ['objects', '- text: Guide\n  link: guide.md', /single group heading/],
  ['group without a list', '- Guides: guide.md', /must contain a non-empty list/],
  ['empty group', '- Guides: []', /must contain a non-empty list/],
  ['blank group heading', '- " ": [guide.md]', /group heading must not be empty/],
  ['duplicate across groups', '- First: [guide.md]\n- Second: [./guide.md]', /duplicate entry/],
  ['missing grouped file', '- Guides: [missing.md]', /missing\.md.*file does not exist/],
  ['missing file', '- missing.md', /missing\.md.*file does not exist/],
  ['duplicate', '- guide.md\n- ./guide.md', /duplicate entry/],
  ['outside area', '- ../index.md', /stay inside/],
  ['absolute path', '- /guide.md', /relative Markdown filename/],
  ['URL', '- https://example.com/guide.md', /stay inside|does not exist/],
  ['extension', '- guide', /relative Markdown filename/],
  ['invalid YAML', '- [', /\.sidebar\.yaml:/],
]) {
  test(`rejects ${name} with a sidebar-specific error`, async t => {
    const { root } = await fixture(t, yaml)
    assert.throws(() => loadNavigation(root), error)
  })
}

test('supports ordered nested groups while keeping article labels in frontmatter', async t => {
  const { root } = await fixture(t, '- index.md\n- Learning:\n    - Quickstarts:\n        - guide.md\n')
  assert.deepEqual(loadNavigation(root).sidebar['/docs/main/tutorials/'], [
    { text: 'Tutorials', link: '/docs/main/tutorials/' },
    { text: 'Learning', items: [
      { text: 'Quickstarts', items: [{ text: 'Short guide', link: '/docs/main/tutorials/guide.html' }] },
    ] },
  ])
  const { cp } = await import('node:fs/promises')
  await cp(join(root, 'docs', 'main'), join(root, 'docs', 'v26.11'), { recursive: true })
  assert.equal(loadNavigation(root).sidebar['/docs/v26.11/tutorials/'][1].items[0].items[0].link, '/docs/v26.11/tutorials/guide.html')
})

test('rejects nesting beyond the theme limit and recursive YAML aliases', async t => {
  const { root, area } = await fixture(t)
  for (const source of [
    '- One:\n  - Two:\n    - Three:\n      - Four:\n        - Five:\n          - Six:\n            - guide.md\n',
    '- Loop: &loop\n    - Recursive: *loop\n',
  ]) {
    await writeFile(join(area, '.sidebar.yaml'), source)
    assert.throws(() => loadNavigation(root), /nesting must not exceed 6 levels/)
  }
})

test('requires nonempty frontmatter titles, not headings', async t => {
  const { root, area } = await fixture(t)
  for (const source of ['# Heading only', '---\ntitle: ""\n---\n', '---\ntitle: Guide\nnavTitle: false\n---\n']) {
    await writeFile(join(area, 'guide.md'), source)
    assert.throws(() => loadNavigation(root), /\.sidebar\.yaml: "guide.md".*navTitle or title/)
  }
})

test('rejects symlinks that escape the sidebar area', async t => {
  const { root, area } = await fixture(t, '- outside.md')
  await symlink(join(root, 'docs', 'main', 'index.md'), join(area, 'outside.md'))
  assert.throws(() => loadNavigation(root), /stay inside/)
})

test('shared Community is loaded once and documentation-area navigation is inherited', async t => {
  const { root } = await fixture(t)
  const versionRoot = join(root, 'docs', 'main')
  await writeFile(join(versionRoot, '.sidebar.yaml'), '- Documentation:\n    - index.md\n    - tutorials/index.md\n')
  await mkdir(join(root, 'community'))
  await writeFile(join(root, 'community', 'index.md'), '---\ntitle: Community\n---\n')
  await writeFile(join(root, 'community', '.sidebar.yaml'), '- index.md\n')
  // Old root directories are not documentation versions anymore.
  await mkdir(join(root, 'v99.99'))
  const navigation = loadNavigation(root)
  assert.deepEqual(navigation.versions.map(version => version.name), ['main'])
  assert.deepEqual(navigation.sharedPages, ['/community/'])
  assert.equal(navigation.sidebar['/community/'][0].text, 'Community')
  assert.deepEqual(navigation.sidebar['/docs/main/tutorials/'][0], navigation.sidebar['/docs/main/'][0])
  assert.equal(navigation.sidebar['/docs/main/tutorials/'][1].text, 'Tutorials')
})

test('requires a homepage for every version directory', async t => {
  const { root } = await fixture(t)
  await mkdir(join(root, 'docs', 'v26.11'))
  assert.throws(() => loadNavigation(root), /v26\.11.*index\.md/)
})

test('supports CRLF frontmatter and reports malformed metadata', async t => {
  const { area } = await fixture(t)
  const file = join(area, 'guide.md')
  await writeFile(file, '\uFEFF---\r\ntitle: Guide\r\n---\r\n')
  assert.deepEqual(readFrontmatter(file), { title: 'Guide' })
  await writeFile(file, '---\ntitle: [\n---\n')
  assert.throws(() => readFrontmatter(file), /guide\.md:/)
})

test('maps files and index pages without route rewrites', () => {
  assert.equal(pageLink('docs/main/concepts/architecture.md'), '/docs/main/concepts/architecture.html')
  assert.equal(pageLink('docs/main/concepts/index.md'), '/docs/main/concepts/')
  assert.equal(pageLink('index.md'), '/')
})
