import { posix } from 'node:path'
import { isVersionName, stableDocumentationLink } from './version-paths.mjs'

export function redirectURL(relativePath, target, base = '/', versions = []) {
  if (target === 'latest-stable') return base.replace(/\/$/, '') + stableDocumentationLink(versions)
  if (typeof target !== 'string' || !target || target.startsWith('/') || /^[a-z][a-z\d+.-]*:/i.test(target)) {
    throw new Error(`${relativePath}: redirect must be a relative documentation path`)
  }
  const url = new URL(target, 'https://docs.invalid/' + relativePath)
  const segments = relativePath.split('/')
  const versionRoot = segments[0] === 'docs' && isVersionName(segments[1])
    ? `/docs/${segments[1]}/`
    : isVersionName(segments[0]) ? `/${segments[0]}/` : null
  if (versionRoot && !url.pathname.startsWith(versionRoot)) {
    throw new Error(`${relativePath}: redirect must stay within its documentation version`)
  }
  if (!url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\.md$/, '.html')
    if (!posix.extname(url.pathname)) url.pathname += '.html'
  }
  return base.replace(/\/$/, '') + url.pathname + url.search + url.hash
}
