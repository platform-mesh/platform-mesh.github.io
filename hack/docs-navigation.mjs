import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { parse } from 'yaml'

export const isContentVersion = name => name === 'main' || /^v\d+\.\d+$/.test(name)

export function readFrontmatter(file) {
  const source = readFileSync(file, 'utf8')
  const match = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  if (!match) return {}
  try {
    const data = parse(match[1])
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('frontmatter must be a YAML mapping')
    }
    return data
  } catch (error) {
    throw new Error(`${file}: ${error.message}`)
  }
}

export function navigationTitle(file) {
  const data = readFrontmatter(file)
  const title = data.navTitle ?? data.title
  if (typeof title !== 'string' || !title.trim()) {
    throw new Error(`${file}: expected a non-empty navTitle or title in frontmatter`)
  }
  return title.trim()
}

export function pageLink(file) {
  return '/' + file.replaceAll(sep, '/').replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '.html')
}

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const file = join(directory, entry.name)
    if (entry.isDirectory()) return walk(file)
    return entry.isFile() ? [file] : []
  })
}

export function loadNavigation(contentDirectory) {
  const root = resolve(contentDirectory)
  const sidebar = {}
  const versions = []
  const titles = new Map()
  const sidebarFiles = new Set()
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !isContentVersion(entry.name)) continue
    const versionRoot = join(root, entry.name)
    if (!statSync(join(versionRoot, 'index.md'), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`${versionRoot}: documentation versions must have an index.md`)
    }
    const files = walk(versionRoot)
    versions.push({
      name: entry.name,
      label: entry.name === 'main' ? 'main (latest)' : entry.name,
      pages: files.filter(file => file.endsWith('.md')).map(file => pageLink(relative(versionRoot, file))),
    })
    for (const file of files.filter(file => file.endsWith(`${sep}.sidebar.yaml`))) {
      sidebarFiles.add(file)
      let entries
      try {
        entries = parse(readFileSync(file, 'utf8'))
      } catch (error) {
        throw new Error(`${file}: ${error.message}`)
      }
      if (!Array.isArray(entries)) throw new Error(`${file}: expected a YAML list of Markdown filenames or named groups`)
      const area = realpathSync(dirname(file))
      const seen = new Set()
      const parseItems = (entries, depth = 1) => entries.map(entry => {
        const fail = message => { throw new Error(`${file}: ${typeof entry === 'string' ? JSON.stringify(entry) : 'group'}: ${message}`) }
        if (depth > 6) fail('sidebar nesting must not exceed 6 levels (VitePress limit)')
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          const groups = Object.entries(entry)
          if (groups.length !== 1) fail('expected a single group heading with a list of entries')
          const [heading, children] = groups[0]
          if (!heading.trim()) fail('group heading must not be empty')
          if (!Array.isArray(children) || !children.length) fail(`group ${JSON.stringify(heading)} must contain a non-empty list`)
          return { text: heading.trim(), items: parseItems(children, depth + 1) }
        }
        if (typeof entry !== 'string' || !entry.endsWith('.md') || entry.includes('\\') || entry.startsWith('/')) {
          fail('expected a relative Markdown filename')
        }
        const target = resolve(area, entry)
        if (!target.startsWith(area + sep)) fail('path must stay inside the sidebar area')
        if (!statSync(target, { throwIfNoEntry: false })?.isFile()) fail('file does not exist')
        if (!realpathSync(target).startsWith(area + sep)) fail('path must stay inside the sidebar area')
        const canonical = realpathSync(target)
        if (seen.has(canonical)) fail('duplicate entry')
        seen.add(canonical)
        let text
        try { text = navigationTitle(target) } catch (error) { fail(error.message) }
        titles.set(target, text)
        return { text, link: pageLink(relative(root, target)) }
      })
      sidebar['/' + relative(root, dirname(file)).replaceAll(sep, '/') + '/'] = parseItems(entries)
    }
  }
  versions.sort((a, b) => a.name === 'main' ? -1 : b.name === 'main' ? 1 : b.name.localeCompare(a.name, 'en', { numeric: true }))
  return { sidebar, versions, titles, sidebarFiles }
}

// Let VitePress's normal config-change handler recreate its server. A Vite-only
// restart would retain VitePress's old site data and page discovery results.
export function watchNavigation(contentDirectory, configFile, initial) {
  return {
    name: 'platform-mesh:watch-navigation',
    configureServer(server) {
      const root = resolve(contentDirectory) + sep
      let timer
      server.watcher.add(contentDirectory)
      const onChange = (event, file) => {
        if (!file.startsWith(root)) return
        const sidebarChanged = file.endsWith(`${sep}.sidebar.yaml`)
        const pageAddedOrRemoved = file.endsWith('.md') && event !== 'change'
        let titleChanged = false
        if (event === 'change' && initial.titles.has(file)) {
          try { titleChanged = navigationTitle(file) !== initial.titles.get(file) } catch { titleChanged = true }
        }
        if (!sidebarChanged && !pageAddedOrRemoved && !titleChanged) return
        clearTimeout(timer)
        timer = setTimeout(() => server.watcher.emit('change', configFile), 100)
      }
      server.watcher.on('all', onChange)
      server.httpServer?.once('close', () => {
        clearTimeout(timer)
        server.watcher.off('all', onChange)
      })
    },
  }
}
