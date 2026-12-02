import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { loadNavigation, readFrontmatter } from './docs-navigation.mjs'
import { redirectURL } from './redirects.mjs'
import { parse } from 'yaml'
import { loadLegacyRedirects } from './legacy-redirects.mjs'
import { stableDocumentationLink } from './version-paths.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const content = resolve(root, 'content')
const walk = directory => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const file = resolve(directory, entry.name)
  return entry.isDirectory() ? walk(file) : entry.isFile() ? [file] : []
})

test('the actual content has valid sidebars and copy-safe links and redirects', () => {
  const navigation = loadNavigation(content)
  assert.ok(navigation.versions.some(version => version.name === 'main'))
  const concepts = navigation.sidebar['/docs/main/concepts/'].slice(1)
  assert.equal(concepts[0].text, 'Foundations')
  assert.ok(concepts[0].items.some(item => item.link === '/docs/main/concepts/architecture.html'))
  const guides = navigation.sidebar['/docs/main/how-to-guides/'].slice(1)
  assert.deepEqual(guides.map(group => group.text), ['Set up and run', 'Platform operators', 'Access local services', 'Operate the local setup'])
  assert.equal(guides[0].items[3].text, 'Upgrading')
  assert.equal(guides[0].items[3].items[0].link, '/docs/main/how-to-guides/upgrading/26.11/')
  for (const version of navigation.versions) {
    const versionRoot = resolve(content, 'docs', version.name)
    for (const file of walk(versionRoot).filter(file => file.endsWith('.md'))) {
      const source = readFileSync(file, 'utf8')
      assert.doesNotMatch(source, /\]\(\/(?!\/)|(?:href|src)=["']\/(?!\/)/, `${file}: documentation links and assets must be relative`)
      const data = readFrontmatter(file)
      if (data.redirect) redirectURL(file.slice(content.length + 1), data.redirect)
      for (const action of data.hero?.actions || []) {
        assert.ok(!action.link.startsWith('/'), `${file}: homepage actions must be relative`)
      }
      // Relative Markdown links should not escape the release directory.
      for (const match of source.matchAll(/\]\((\.{1,2}\/[^\s)#?]+)/g)) {
        const target = resolve(dirname(file), match[1])
        const sharedCommunity = resolve(content, 'community')
        assert.ok(target.startsWith(versionRoot + '/') || target === sharedCommunity || target.startsWith(sharedCommunity + '/'), `${file}: ${match[1]} escapes its release`)
      }
    }
  }
})

test('homepage and Community are shared while documentation has version-specific landing pages', () => {
  const homepage = readFrontmatter(resolve(content, 'index.md'))
  assert.equal(homepage.layout, 'home')
  assert.ok(!homepage.redirect)
  const navigation = loadNavigation(content)
  assert.ok(navigation.sidebar['/community/'])
  for (const version of navigation.versions) {
    assert.equal(version.path, `/docs/${version.name}/`)
    assert.ok(!existsSync(resolve(content, 'docs', version.name, 'community')))
    assert.notEqual(readFrontmatter(resolve(content, 'docs', version.name, 'index.md')).layout, 'home')
    const rootSidebar = navigation.sidebar[version.path]
    assert.equal(rootSidebar[0].text, 'Documentation')
    const oldStructure = ['v0.1', 'v0.2'].includes(version.name)
    assert.equal(rootSidebar[0].items.length, oldStructure ? 4 : 5)
    const areas = oldStructure ? ['getting-started', 'overview'] : ['tutorials', 'how-to-guides', 'concepts', 'reference']
    for (const area of areas) {
      assert.deepEqual(navigation.sidebar[`${version.path}${area}/`][0], rootSidebar[0])
    }
  }
})

test('shared entry points select stable documentation without hardcoding a release', () => {
  const navigation = loadNavigation(content)
  const entry = resolve(content, 'docs/index.md')
  assert.equal(readFrontmatter(entry).redirect, 'latest-stable')
  assert.match(readFileSync(entry, 'utf8'), /<StableDocLink>/)
  const homepage = readFrontmatter(resolve(content, 'index.md'))
  for (const action of homepage.hero.actions) {
    assert.ok(action.link.startsWith('latest-stable:'))
    stableDocumentationLink(navigation.versions, action.link.slice('latest-stable:'.length))
  }
  for (const file of walk(resolve(content, 'community')).filter(file => file.endsWith('.md'))) {
    const source = readFileSync(file, 'utf8')
    assert.doesNotMatch(source, /\.\.\/docs\/(?:main|v\d)/, `${file}: shared docs links should follow stable automatically`)
    for (const match of source.matchAll(/<StableDocLink path="([^"]+)"/g)) stableDocumentationLink(navigation.versions, match[1])
  }
})

test('26.10 keeps its historical content and grouped navigation separate from main', () => {
  const navigation = loadNavigation(content)
  const release = navigation.versions.find(version => version.name === 'v26.10')
  assert.ok(release, '26.10 must be discovered without central registration')
  assert.ok(release.pages.includes('/concepts/why-platform-mesh.html'))
  assert.ok(!release.pages.includes('/concepts/platform-mesh-manifesto.html'))
  assert.ok(!release.pages.some(page => page.startsWith('/how-to-guides/upgrading/')))
  const concepts = navigation.sidebar['/docs/v26.10/concepts/'].slice(1)
  assert.equal(concepts[0].text, 'Foundations')
  assert.deepEqual(concepts[0].items[0], { text: 'Why Platform Mesh?', link: '/docs/v26.10/concepts/why-platform-mesh.html' })
  for (const area of ['tutorials', 'how-to-guides', 'concepts', 'reference']) {
    assert.ok(navigation.sidebar[`/docs/v26.10/${area}/`], `${area}: release sidebar must be present`)
  }
  assert.ok(existsSync(resolve(content, 'docs/v26.10/assets/diagrams/high-level-arch-lgt.svg')))
  assert.ok(existsSync(resolve(content, 'docs/v26.10/assets/img/pm-portal.png')))
  for (const path of ['getting-started', 'overview', 'scenarios', 'scenarios.md', 'get-involved.md']) {
    assert.ok(!existsSync(resolve(content, 'docs/v26.10', path)), `${path}: retired 0.2 remnants must not be reimported`)
  }
})

test('0.3 through 0.5 retain their historical installation instructions and available areas', () => {
  const navigation = loadNavigation(content)
  for (const [version, command] of [
    ['0.3', 'git checkout 0.3.0'],
    ['0.4', 'git clone --branch 0.4.0'],
    ['0.5', 'git clone --branch 0.5.2'],
  ]) {
    const release = navigation.versions.find(release => release.name === `v${version}`)
    assert.equal(release?.path, `/docs/v${version}/`)
    const source = readFileSync(resolve(content, 'docs', `v${version}`, 'how-to-guides/set-up-platform-mesh-locally.md'), 'utf8')
    assert.ok(source.includes(command), `${version}: must retain its own installation commands`)
    assert.ok(!release.pages.includes('/how-to-guides/install-platform-mesh.html'))
    assert.ok(!release.pages.some(page => /^\/(getting-started|overview|scenarios)\//.test(page)))
  }
  assert.ok(!existsSync(resolve(content, 'docs/v0.3/tutorials/code-based-provider-quick-start.md')))
  assert.ok(!existsSync(resolve(content, 'docs/v0.4/how-to-guides/install-air-gapped.md')))
  assert.ok(existsSync(resolve(content, 'docs/v0.5/how-to-guides/install-air-gapped.md')))
})

test('0.1 and 0.2 keep the original documentation structure and installation differences', () => {
  const navigation = loadNavigation(content)
  const imported = ['main', 'v26.10', 'v0.5', 'v0.4', 'v0.3', 'v0.2', 'v0.1']
  assert.deepEqual(navigation.versions.map(version => version.name).filter(name => imported.includes(name)), imported)
  for (const version of ['v0.1', 'v0.2']) {
    const release = navigation.versions.find(release => release.name === version)
    assert.ok(!release.rootOnly, 'imported old releases support matching-page switching')
    for (const page of ['/getting-started/', '/overview/', '/scenarios.html', '/scenarios/details.html']) {
      assert.ok(release.pages.includes(page), `${version}: missing historical page ${page}`)
    }
    const versionRoot = resolve(content, 'docs', version)
    assert.ok(!existsSync(resolve(versionRoot, 'tutorials')))
    assert.ok(!existsSync(resolve(versionRoot, 'get-involved.md')))
    const guide = readFileSync(resolve(versionRoot, 'getting-started/index.md'), 'utf8')
    assert.ok(guide.includes('../assets/source/diagrams/Bootstrap-process.excalidraw.svg'))
    assert.ok(existsSync(resolve(versionRoot, 'assets/source/diagrams/Bootstrap-process.excalidraw.svg')))
    const scenarios = readFileSync(resolve(versionRoot, 'scenarios.md'), 'utf8')
    assert.ok(scenarios.includes('./scenarios/details.md#provider-to-provider-p2p'))
    assert.doesNotMatch(readFileSync(resolve(versionRoot, 'overview/principles.md'), 'utf8'), /<\/?(?:Project|Term)\b/)
  }
  assert.match(readFileSync(resolve(content, 'docs/v0.1/getting-started/quick-start.md'), 'utf8'), /git clone --depth 1 --branch 0\.1\.1/)
  assert.doesNotMatch(readFileSync(resolve(content, 'docs/v0.2/getting-started/quick-start.md'), 'utf8'), /--branch 0\.1\.1/)
  assert.ok(existsSync(resolve(content, 'docs/v0.1/assets/img/pm-mailpit.png')))
  assert.ok(existsSync(resolve(content, 'docs/v0.2/assets/img/pm-org-login.png')))
})

test('retired compatibility URLs live only in the centralized redirect list', () => {
  for (const path of ['main/getting-started', 'main/scenarios', 'main/scenarios.md', 'main/overview', 'main/get-involved.md']) {
    assert.ok(!existsSync(resolve(content, 'docs', path)), `${path}: retired content must not remain in main`)
  }
  const redirects = loadLegacyRedirects(resolve(root, '.vitepress/redirects.yaml'))
  for (const prefix of ['', '/main']) {
    for (const suffix of ['/', '/example-msp.html', '/next-steps.html', '/quick-start.html', '/troubleshooting.html']) {
      const entry = redirects.find(entry => entry.source === `${prefix}/getting-started${suffix}`)
      assert.equal(entry?.destination, `/docs/v0.2/getting-started${suffix}`)
    }
  }
  for (const prefix of ['', '/main']) {
    for (const [source, target] of [
      ['/scenarios.html', '/scenarios.html'],
      ['/scenarios/', '/scenarios.html'],
      ['/scenarios/details.html', '/scenarios/details.html'],
    ]) {
      const entry = redirects.find(entry => entry.source === prefix + source)
      assert.equal(entry?.destination, '/docs/v0.2' + target)
    }
  }
  for (const prefix of ['', '/main']) {
    for (const suffix of ['/', '/account-model.html', '/control-planes.html', '/design-decision.html', '/principles.html']) {
      const entry = redirects.find(entry => entry.source === `${prefix}/overview${suffix}`)
      assert.equal(entry?.destination, `/docs/v0.2/overview${suffix}`)
    }
  }
  for (const prefix of ['', '/main']) {
    const entry = redirects.find(entry => entry.source === `${prefix}/get-involved.html`)
    assert.equal(entry?.destination, '/community/')
  }
  const main = loadNavigation(content).versions.find(version => version.name === 'main')
  assert.ok(!main.pages.some(page => /^\/(getting-started|scenarios|overview)\//.test(page) || ['/scenarios.html', '/get-involved.html'].includes(page)), 'legacy redirects must not become main documentation pages')
})

test('main deployment preserves legacy releases, previews, and the shared version list', () => {
  const workflow = parse(readFileSync(resolve(root, '.github/workflows/release.yml'), 'utf8'))
  assert.deepEqual(workflow.on.push.branches, ['main'])
  assert.equal(workflow.jobs.build.if, "${{ github.ref == 'refs/heads/main' }}")
  const steps = workflow.jobs.build.steps
  const deploy = steps.find(step => step.uses?.startsWith('JamesIves/github-pages-deploy-action@'))
  assert.equal(deploy.with['target-folder'], '.')
  assert.deepEqual(deploy.with['clean-exclude'].trim().split('\n'), ['pr-preview', 'release-*', 'versions.js'])
  assert.ok(steps.some(step => step.run === 'rm .vitepress/dist/versions.js'))
  assert.equal(workflow.jobs.versions.concurrency.group, 'pages-shared-versions')
})
