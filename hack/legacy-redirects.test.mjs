import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { loadLegacyRedirects, legacyRedirectTarget, renderLegacyRedirect, writeLegacyRedirects, legacyRedirectsPlugin } from './legacy-redirects.mjs'

async function fixture(t, source = '/old/: https://platform-mesh.io/release-0.2/getting-started/\n/old/page.html: /main/tutorials/\n') {
  const root = await mkdtemp(join(tmpdir(), 'pm-legacy-redirects-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const file = join(root, 'redirects.yaml')
  await writeFile(file, source)
  return { root, file }
}

test('loads centralized redirects and emits standalone HTML without Markdown pages', async t => {
  const { root, file } = await fixture(t)
  const redirects = loadLegacyRedirects(file)
  assert.deepEqual(redirects.map(entry => entry.output), ['old/index.html', 'old/page.html'])
  await writeLegacyRedirects(redirects, join(root, 'dist'), '/pr-preview/pr-123/')
  assert.match(await readFile(join(root, 'dist/old/index.html'), 'utf8'), /url=https:\/\/platform-mesh.io\/release-0.2\/getting-started\//)
  assert.match(await readFile(join(root, 'dist/old/page.html'), 'utf8'), /url=\/pr-preview\/pr-123\/main\/tutorials\//)
  assert.equal(legacyRedirectTarget('https://platform-mesh.io/release-0.2/', '/preview/'), 'https://platform-mesh.io/release-0.2/')
})

for (const [name, source, error] of [
  ['a list', '- /old/', /expected a mapping/],
  ['traversal', '/../old/: /main/', /absolute site path/],
  ['asset path', '/assets/app.js: /main/', /absolute site path/],
  ['duplicate output', '/old/: /main/\n/old/index.html: /main/', /duplicate output/],
  ['duplicate key', '/old/: /main/\n/old/: /main/', /unique/],
  ['unsafe scheme', '/old/: javascript:alert(1)', /HTTPS URL/],
  ['protocol-relative URL', '/old/: //example.com/', /HTTPS URL/],
  ['self redirect', '/old/: /old/', /points to itself/],
  ['self index redirect', '/old/: /old/index.html', /points to itself/],
  ['HTML injection', '/old/: https://example.com/"bad', /invalid destination/],
]) {
  test(`rejects ${name}`, async t => {
    const { file } = await fixture(t, source)
    assert.throws(() => loadLegacyRedirects(file), error)
  })
}

test('accepts version-directory paths without allowing traversal', async t => {
  const { file } = await fixture(t, '/v26.10/tutorials/: /docs/v26.10/tutorials/\n')
  assert.deepEqual(loadLegacyRedirects(file), [{ source: '/v26.10/tutorials/', destination: '/docs/v26.10/tutorials/', output: 'v26.10/tutorials/index.html' }])
})

test('never overwrites a real built page', async t => {
  const { root, file } = await fixture(t)
  await mkdir(join(root, 'old'))
  await writeFile(join(root, 'old/index.html'), 'real page')
  await assert.rejects(writeLegacyRedirects(loadLegacyRedirects(file), root), /overwrite an existing built page/)
  assert.equal(await readFile(join(root, 'old/index.html'), 'utf8'), 'real page')
})

test('redirect scripts preserve query strings and anchors unless the target specifies them', () => {
  for (const [target, expected] of [
    ['https://platform-mesh.io/release-0.2/getting-started/', 'https://platform-mesh.io/release-0.2/getting-started/?from=bookmark#installation'],
    ['https://platform-mesh.io/release-0.2/?fixed=yes#specific', 'https://platform-mesh.io/release-0.2/?fixed=yes#specific'],
    ['/main/tutorials/', 'https://docs.invalid/main/tutorials/?from=bookmark#installation'],
  ]) {
    const html = renderLegacyRedirect(target)
    let replaced
    runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], {
      URL,
      location: { href: 'https://docs.invalid/old/?from=bookmark#installation', search: '?from=bookmark', hash: '#installation', replace: url => { replaced = url } },
    })
    assert.equal(replaced, expected)
    assert.match(html, /http-equiv="refresh"/)
    assert.match(html, /Continue to the documentation/)
  }
})

test('development redirects support aliases, preview bases, and live YAML edits', async t => {
  const { file } = await fixture(t)
  let middleware
  legacyRedirectsPlugin(file, '/preview/').configureServer({
    watcher: { add() {} },
    middlewares: { use(handler) { middleware = handler } },
  })
  const server = createServer((req, res) => middleware(req, res, error => { res.statusCode = error ? 500 : 404; res.end() }))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const origin = `http://127.0.0.1:${server.address().port}`
  for (const path of ['old/', 'old', 'old/index.html']) {
    const response = await fetch(`${origin}/preview/${path}?from=bookmark`, { redirect: 'manual' })
    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), 'https://platform-mesh.io/release-0.2/getting-started/?from=bookmark')
  }
  const page = await fetch(`${origin}/preview/old/page`, { redirect: 'manual' })
  assert.equal(page.headers.get('location'), '/preview/main/tutorials/')
  assert.equal((await fetch(`${origin}/old/`)).status, 404)
  await writeFile(file, '/old/: /main/concepts/\n')
  const changed = await fetch(`${origin}/preview/old/`, { redirect: 'manual' })
  assert.equal(changed.headers.get('location'), '/preview/main/concepts/')
})
