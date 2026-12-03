import { existsSync, readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parse } from 'yaml'

export function loadLegacyRedirects(file) {
  const fail = message => { throw new Error(`${file}: ${message}`) }
  let entries
  try { entries = parse(readFileSync(file, 'utf8')) } catch (error) { fail(error.message) }
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) fail('expected a mapping of source paths to redirect destinations')
  const outputs = new Set()
  return Object.entries(entries).map(([source, destination]) => {
    // Restrict output names to canonical static HTML paths. This also prevents
    // redirects from writing outside the build output or replacing site assets.
    if (!/^\/(?:[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\/)*(?:[a-zA-Z0-9_-]+\.html)?$/.test(source)) {
      fail(`${source}: expected an absolute site path ending in / or .html`)
    }
    const output = source.endsWith('/') ? source.slice(1) + 'index.html' : source.slice(1)
    if (outputs.has(output)) fail(`${source}: duplicate output path ${output}`)
    outputs.add(output)
    if (typeof destination !== 'string' || /[\s"<>\\]/.test(destination)) fail(`${source}: invalid destination`)
    if (!destination.startsWith('https://') && !/^\/(?!\/)/.test(destination)) fail(`${source}: destination must be an HTTPS URL or absolute site path`)
    let target
    try { target = new URL(destination, 'https://docs.invalid') } catch { fail(`${source}: invalid destination`) }
    if (target.username || target.password || target.href.includes('\\')) fail(`${source}: invalid destination`)
    if (target.origin === 'https://docs.invalid' && (target.pathname === source || target.pathname === '/' + output)) fail(`${source}: redirect points to itself`)
    return { source, destination, output }
  })
}

export function legacyRedirectTarget(destination, base = '/') {
  return destination.startsWith('/') ? base.replace(/\/$/, '') + destination : destination
}

export function renderLegacyRedirect(destination) {
  const escaped = destination.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  // Preserve old anchor links and query parameters, without overriding any
  // explicitly specified by the destination. Meta refresh and a link work
  // independently for clients without JavaScript.
  const literal = JSON.stringify(destination).replaceAll('<', '\\u003c')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page moved</title>
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${escaped}">
<script>
const target = new URL(${literal}, location.href);
if (!target.search) target.search = location.search;
if (!target.hash) target.hash = location.hash;
location.replace(target.href);
</script>
</head>
<body><p>This page has moved. <a href="${escaped}">Continue to the documentation</a>.</p></body>
</html>
`
}

export async function writeLegacyRedirects(redirects, outputDirectory, base = '/') {
  for (const { source, destination, output } of redirects) {
    const file = resolve(outputDirectory, output)
    if (existsSync(file)) throw new Error(`${source}: redirect would overwrite an existing built page`)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, renderLegacyRedirect(legacyRedirectTarget(destination, base)))
  }
}

export function legacyRedirectsPlugin(redirectsFile, base = '/', additionalRedirects = []) {
  return {
    name: 'platform-mesh:legacy-redirects',
    configureServer(server) {
      server.watcher.add(redirectsFile)
      server.middlewares.use((req, res, next) => {
        // Read on request so edits to the centralized file are immediately live.
        try {
          const url = new URL(req.url, 'https://docs.invalid')
          if (!url.pathname.startsWith(base)) return next()
          let source = '/' + url.pathname.slice(base.length)
          if (source.endsWith('/index.html')) source = source.slice(0, -'index.html'.length)
          const redirects = [...loadLegacyRedirects(redirectsFile), ...additionalRedirects]
          const redirect = redirects.find(entry => entry.source === source || entry.source === source + '/' || entry.source === source + '.html')
          if (!redirect) return next()
          const target = new URL(legacyRedirectTarget(redirect.destination, base), url)
          if (!target.search) target.search = url.search
          res.statusCode = 302
          res.setHeader('Location', target.origin === url.origin ? target.pathname + target.search + target.hash : target.href)
          res.end()
        } catch (error) { next(error) }
      })
    },
  }
}
