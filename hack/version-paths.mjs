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

export function versionFromPath(path, base = '/') {
  const pathname = path.split(/[?#]/)[0]
  const normalizedBase = '/' + base.split('/').filter(Boolean).join('/') + '/'
  const prefix = normalizedBase === '//' ? '/' : normalizedBase
  const relative = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname.replace(/^\//, '')
  const segment = relative.split('/')[0]
  return isVersionName(segment) ? segment : 'main'
}

export function versionNavigationLink(relativePath, area = '') {
  return `/${versionFromPath(relativePath)}/${area ? area.replace(/^\/+|\/+$/g, '') + '/' : ''}`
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
  const relative = pathname.startsWith(normalizedBase) ? pathname.slice(normalizedBase.length) : pathname.replace(/^\//, '')
  const segments = relative.split('/')
  if (isVersionName(segments[0])) segments.shift()
  let page = canonicalPagePath('/' + segments.join('/'))
  if (selected.rootOnly || (knownPages && !knownPages.includes(page))) page = '/'
  return normalizedBase + selected.name + page
}
