import { posix } from 'node:path'
import { isVersionName } from './version-paths.mjs'

export function redirectURL(relativePath, target, base = '/') {
  if (typeof target !== 'string' || !target || target.startsWith('/') || /^[a-z][a-z\d+.-]*:/i.test(target)) {
    throw new Error(`${relativePath}: redirect must be a relative documentation path`)
  }
  const url = new URL(target, 'https://docs.invalid/' + relativePath)
  const version = relativePath.split('/')[0]
  if (isVersionName(version) && !url.pathname.startsWith(`/${version}/`)) {
    throw new Error(`${relativePath}: redirect must stay within its documentation version`)
  }
  if (!url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\.md$/, '.html')
    if (!posix.extname(url.pathname)) url.pathname += '.html'
  }
  return base.replace(/\/$/, '') + url.pathname + url.search + url.hash
}
