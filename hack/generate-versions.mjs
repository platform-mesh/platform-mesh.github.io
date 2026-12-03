// Generate the shared script from built/deployed documentation. Include legacy
// release directories during the transition to directory-based source versions.
import { access, mkdir, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isVersionName, mergeVersions } from './version-paths.mjs'

export async function generateVersions(deploymentDirectory) {
  const versions = []
  for (const prefix of ['', 'docs']) {
    let entries
    try { entries = await readdir(join(deploymentDirectory, prefix), { withFileTypes: true }) } catch (error) {
      if (prefix && error.code === 'ENOENT') continue
      throw error
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !isVersionName(entry.name)) continue
      try {
        await access(join(deploymentDirectory, prefix, entry.name, 'index.html'))
      } catch (error) {
        if (error.code === 'ENOENT') continue
        throw error
      }
      versions.push({
        name: entry.name,
        label: entry.name === 'main' ? 'main (latest)' : entry.name.replace(/^release-/, 'v'),
        path: `/${prefix ? prefix + '/' : ''}${entry.name}/`,
        // Old deployed selectors cannot check page availability. Preserve their
        // pre-0.3 root fallback even when the imported name replaces the alias.
        // Current selectors override this with their built-in full page lists.
        ...(['release-0.1', 'release-0.2', 'v0.1', 'v0.2'].includes(entry.name) ? { rootOnly: true } : {}),
      })
    }
  }
  return mergeVersions(versions)
}

export function renderVersions(versions) {
  return '// Generated from deployed documentation. Do not edit.\n'
    + `window.PLATFORM_MESH_VERSIONS = ${JSON.stringify(versions, null, 2)};\n`
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [, , deploymentDirectory, outputFile] = process.argv
  if (!deploymentDirectory || !outputFile) {
    console.error('Usage: node hack/generate-versions.mjs <gh-pages-directory> <output-file>')
    process.exitCode = 1
  } else {
    const versions = await generateVersions(deploymentDirectory)
    if (!versions.length) throw new Error('No deployed documentation versions found')
    await mkdir(dirname(outputFile), { recursive: true })
    await writeFile(outputFile, renderVersions(versions))
  }
}
