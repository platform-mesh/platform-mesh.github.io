import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve, relative } from 'node:path'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { loadLegacyRedirects, legacyRedirectTarget } from './legacy-redirects.mjs'
import { loadNavigation } from './docs-navigation.mjs'
import { movedPageRedirects } from './site-redirects.mjs'
import { stableDocumentationLink } from './version-paths.mjs'

export function verifyBuild(directory, base = '/') {
  const root = resolve(directory)
  const prefix = '/' + base.split('/').filter(Boolean).join('/')
  const normalizedBase = prefix === '/' ? '/' : prefix + '/'
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = resolve(dir, entry.name)
    return entry.isDirectory() ? walk(file) : [file]
  })
  const files = walk(root)
  const htmlFiles = files.filter(file => file.endsWith('.html'))
  assert.ok(htmlFiles.length > 1, 'expected rendered documentation pages')
  assert.ok(!existsSync(resolve(root, 'README.html')), 'repository README must not be published')
  assert.ok(!existsSync(resolve(root, 'STYLE.html')), 'repository style guide must not be published')
  for (const file of htmlFiles) {
    const source = readFileSync(file, 'utf8')
    const pageURL = 'https://docs.invalid' + normalizedBase + relative(root, file).replaceAll('\\', '/')
    for (const match of source.matchAll(/\b(?:href|src)="([^"<>]+)"/g)) {
      const url = new URL(match[1].replaceAll('&amp;', '&'), pageURL)
      if (url.origin !== 'https://docs.invalid') continue
      assert.ok(url.pathname.startsWith(normalizedBase), `${file}: link escapes build base: ${match[1]}`)
      const target = resolve(root, decodeURIComponent(url.pathname.slice(normalizedBase.length)))
      const isFile = statSync(target, { throwIfNoEntry: false })?.isFile()
      assert.ok(isFile || existsSync(resolve(target, 'index.html')), `${file}: missing linked file: ${match[1]}`)
    }
    const redirect = source.match(/http-equiv="refresh"[^>]*content="0; url=([^"<>]+)"/)
    if (redirect) {
      const url = new URL(redirect[1], pageURL)
      if (url.origin === 'https://docs.invalid') {
        assert.ok(url.pathname.startsWith(normalizedBase), `${file}: redirect escapes build base`)
        const target = resolve(root, url.pathname.slice(normalizedBase.length))
        assert.ok(existsSync(target) && statSync(target).isFile() || existsSync(resolve(target, 'index.html')), `${file}: missing redirect destination`)
      }
    }
  }
  // VitePress's router needs both regular and lean page bundles. Vite 8 can
  // report successful builds while silently dropping the lean bundles.
  const hashes = JSON.parse(readFileSync(resolve(root, 'hashmap.json'), 'utf8'))
  for (const [page, hash] of Object.entries(hashes)) {
    for (const suffix of ['.js', '.lean.js']) {
      assert.ok(existsSync(resolve(root, 'assets', `${page}.${hash}${suffix}`)), `missing page bundle: ${page}.${hash}${suffix}`)
    }
  }
  const window = {}
  runInNewContext(readFileSync(resolve(root, 'versions.js'), 'utf8'), { window })
  assert.ok(window.PLATFORM_MESH_VERSIONS.some(version => version.name === 'main'))
  for (const file of ['install.sh', 'llms.txt', '.nojekyll']) assert.ok(existsSync(resolve(root, file)), `missing ${file}`)
  const redirectsFile = fileURLToPath(new URL('../.vitepress/redirects.yaml', import.meta.url))
  const navigation = loadNavigation(fileURLToPath(new URL('../content', import.meta.url)))
  const stableRoot = legacyRedirectTarget(stableDocumentationLink(navigation.versions), normalizedBase)
  const docsEntry = readFileSync(resolve(root, 'docs/index.html'), 'utf8')
  assert.ok(docsEntry.includes(`url=${stableRoot}`), 'documentation entry must redirect to the latest stable version')
  assert.ok(docsEntry.includes(`href="${stableRoot}"`), 'documentation entry fallback link must use the latest stable version')
  const homepage = readFileSync(resolve(root, 'index.html'), 'utf8')
  assert.ok(homepage.includes(`href="${stableRoot}"`), 'shared Documentation header link must use the latest stable version')
  for (const redirect of [...loadLegacyRedirects(redirectsFile), ...movedPageRedirects(navigation)]) {
    const source = readFileSync(resolve(root, redirect.output), 'utf8')
    const target = legacyRedirectTarget(redirect.destination, normalizedBase)
    assert.ok(source.includes(`url=${target}`), `${redirect.source}: missing centralized redirect to ${target}`)
    assert.ok(source.includes('location.replace('), `${redirect.source}: missing script redirect`)
  }
  // llms.txt is served at the site root, not processed as VitePress Markdown.
  // Its documentation links must therefore use actual emitted page URLs.
  for (const match of readFileSync(resolve(root, 'llms.txt'), 'utf8').matchAll(/\]\(([^)\s]+)\)/g)) {
    const url = new URL(match[1], `https://docs.invalid${normalizedBase}llms.txt`)
    if (url.origin !== 'https://docs.invalid') continue
    assert.ok(url.pathname.startsWith(normalizedBase), `llms.txt: link escapes build base: ${match[1]}`)
    const target = resolve(root, url.pathname.slice(normalizedBase.length))
    assert.ok(statSync(target, { throwIfNoEntry: false })?.isFile() || existsSync(resolve(target, 'index.html')), `llms.txt: missing linked page: ${match[1]}`)
  }
  console.log(`Verified ${htmlFiles.length} HTML pages, links, redirects, ${Object.keys(hashes).length} page bundles, and root files (${normalizedBase}).`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  verifyBuild(process.argv[2] || '.vitepress/dist', process.env.PAGES_BASE || '/')
}
