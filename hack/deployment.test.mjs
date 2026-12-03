import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { access, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'

const exec = promisify(execFile)

test('deployment cleanup preserves nested legacy releases, previews, shared list, and domain configuration', async t => {
  try { await exec('rsync', ['--version']) } catch { return t.skip('rsync is not installed') }
  const root = await mkdtemp(join(tmpdir(), 'pm-deployment-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const source = join(root, 'build')
  const target = join(root, 'gh-pages')
  const write = async (directory, file, content) => {
    await mkdir(dirname(join(directory, file)), { recursive: true })
    await writeFile(join(directory, file), content)
  }
  const preserved = [
    'release-0.1/index.html', 'release-0.1/assets/chunks/theme.js',
    'release-26.10/concepts/index.html', 'release-26.10/assets/chunks/theme.js',
    'pr-preview/pr-123/index.html', 'pr-preview/pr-123/assets/theme.js',
    'versions.js', 'CNAME', '.nojekyll',
  ]
  for (const file of preserved) await write(target, file, `preserve ${file}`)
  for (const file of ['obsolete.html', 'docs/main/removed.html', 'docs/v26.9/index.html']) await write(target, file, 'obsolete')
  for (const file of ['index.html', 'community/index.html', 'docs/main/index.html', 'docs/v26.11/index.html', 'install.sh', 'llms.txt']) await write(source, file, `publish ${file}`)

  // These are the pinned deploy action's receiver-side protect filters, plus
  // its default exclusions for CNAME/.nojekyll when absent from the source.
  // versions.js is deliberately removed from the workflow's build artifact
  // before this sync; its serialized job publishes the shared list separately.
  await exec('rsync', [
    '-a', '--delete',
    '--filter', 'P pr-preview', '--filter', 'P release-*', '--filter', 'P versions.js',
    '--exclude', 'CNAME', '--exclude', '.nojekyll',
    source + '/', target + '/',
  ])
  for (const file of preserved) assert.equal(await readFile(join(target, file), 'utf8'), `preserve ${file}`)
  for (const file of ['obsolete.html', 'docs/main/removed.html', 'docs/v26.9/index.html']) await assert.rejects(access(join(target, file)))
  for (const file of ['index.html', 'community/index.html', 'docs/main/index.html', 'docs/v26.11/index.html', 'install.sh', 'llms.txt']) {
    assert.equal(await readFile(join(target, file), 'utf8'), `publish ${file}`)
  }
})
