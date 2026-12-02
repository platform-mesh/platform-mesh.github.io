import assert from 'node:assert/strict'
import { test } from 'node:test'
import { movedPageRedirects } from './site-redirects.mjs'

test('old versioned URLs redirect to docs paths and one shared Community area', () => {
  const redirects = movedPageRedirects({
    versions: [
      { name: 'main', path: '/docs/main/', pages: ['/', '/concepts/', '/concepts/architecture.html'] },
      { name: 'v26.10', path: '/docs/v26.10/', pages: ['/', '/tutorials/'] },
    ],
    sharedPages: ['/community/', '/community/chat.html'],
  })
  assert.deepEqual(redirects[0], { source: '/main/', destination: '/docs/main/', output: 'main/index.html' })
  assert.deepEqual(redirects[2], { source: '/main/concepts/architecture.html', destination: '/docs/main/concepts/architecture.html', output: 'main/concepts/architecture.html' })
  assert.deepEqual(redirects.find(entry => entry.source === '/v26.10/community/chat.html'), {
    source: '/v26.10/community/chat.html', destination: '/community/chat.html', output: 'v26.10/community/chat.html',
  })
  assert.equal(redirects.length, 9)
  assert.equal(new Set(redirects.map(redirect => redirect.output)).size, redirects.length)
})
