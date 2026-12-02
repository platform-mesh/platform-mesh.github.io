// Compatibility URLs for the former all-versioned site. These do not affect
// normal routing: the canonical documentation URLs still mirror the filesystem.
export function movedPageRedirects(navigation) {
  const redirects = []
  const add = (source, destination) => redirects.push({
    source,
    destination,
    output: source.endsWith('/') ? source.slice(1) + 'index.html' : source.slice(1),
  })
  for (const version of navigation.versions) {
    for (const page of version.pages) add(`/${version.name}${page}`, version.path + page.slice(1))
    for (const page of navigation.sharedPages) add(`/${version.name}${page}`, page)
  }
  return redirects
}
