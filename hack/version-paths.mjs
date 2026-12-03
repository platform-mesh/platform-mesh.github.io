// Shared by the build configuration and browser components. Keep this module
// independent of Node APIs so version-aware navigation also works during SSR.
export const isVersionName = name => name === 'main' || /^(?:v|release-)\d+\.\d+$/.test(name)

// Prefer imported directories over their legacy deployed aliases, including
// when a browser has loaded an older shared /versions.js during deployment.
export function mergeVersions(...lists) {
  const combined = new Map()
  for (const version of lists.flat()) combined.set(version.name, version)
  return [...combined.values()]
    .filter(version => !version.name.startsWith('release-') || !combined.has(version.name.replace(/^release-/, 'v')))
    .sort((a, b) => {
      if (a.name === 'main') return -1
      if (b.name === 'main') return 1
      return b.name.replace(/^release-/, 'v').localeCompare(a.name.replace(/^release-/, 'v'), 'en', { numeric: true })
    })
}

function pathSegments(path, base = '/') {
  const pathname = path.split(/[?#]/)[0]
  const prefix = '/' + base.split('/').filter(Boolean).join('/')
  const normalizedBase = prefix === '/' ? '/' : prefix + '/'
  return (pathname.startsWith(normalizedBase) ? pathname.slice(normalizedBase.length) : pathname.replace(/^\//, '')).split('/')
}

export function isDocumentationPath(path, base = '/') {
  const segments = pathSegments(path, base)
  return segments[0] === 'docs' && isVersionName(segments[1])
}

export function versionFromPath(path, base = '/') {
  const segments = pathSegments(path, base)
  const segment = segments[0] === 'docs' ? segments[1] : segments[0]
  return isVersionName(segment) ? segment : 'main'
}

export function latestStableVersion(versions = []) {
  const stable = versions.filter(version => /^v\d+\.\d+$/.test(version.name))
    .sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true }))[0]
  if (!stable) throw new Error('No stable documentation version found; expected a vMAJOR.MINOR directory under content/docs/')
  return stable
}

export function stableDocumentationLink(versions, page = '') {
  const stable = latestStableVersion(versions)
  const [, pathname, suffix = ''] = page.match(/^([^?#]*)([?#].*)?$/)
  if (!/^(?:[a-zA-Z0-9._-]+\/)*(?:[a-zA-Z0-9._-]+)?$/.test(pathname) || pathname.split('/').some(part => part === '.' || part === '..')) {
    throw new Error(`Invalid stable documentation path: ${page}`)
  }
  const canonical = canonicalPagePath('/' + pathname.replace(/\.md$/, '.html'))
  if (stable.pages && !stable.pages.includes(canonical)) {
    throw new Error(`${stable.name}: stable documentation page does not exist: ${page}`)
  }
  return (stable.path || `/docs/${stable.name}/`) + canonical.slice(1) + suffix
}

export function versionNavigationLink(relativePath, versions = []) {
  return isDocumentationPath(relativePath)
    ? `/docs/${versionFromPath(relativePath)}/`
    : stableDocumentationLink(versions)
}

export function canonicalPagePath(path) {
  const pathname = path.split(/[?#]/)[0]
  if (pathname.endsWith('/index.html')) return pathname.slice(0, -'index.html'.length)
  if (pathname === '' || pathname === '/') return '/'
  if (pathname.endsWith('/')) return pathname
  return pathname.endsWith('.html') ? pathname : pathname + '.html'
}

export function versionSwitchTarget(pathname, base, selected, knownPages) {
  const prefix = '/' + base.split('/').filter(Boolean).join('/')
  const normalizedBase = prefix === '/' ? '/' : prefix + '/'
  const segments = pathSegments(pathname, base)
  if (segments[0] === 'docs') segments.shift()
  if (isVersionName(segments[0])) segments.shift()
  let page = canonicalPagePath('/' + segments.join('/'))
  if (selected.rootOnly || (knownPages && !knownPages.includes(page))) page = '/'
  const targetRoot = selected.path || (selected.name.startsWith('release-') ? `/${selected.name}/` : `/docs/${selected.name}/`)
  return normalizedBase + targetRoot.replace(/^\//, '').replace(/\/$/, '') + page
}
