import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'

import { createServer } from 'vite'

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
const originalWindow = globalThis.window
const location = { href: '/', origin: 'https://live.example' }
const storage = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key)
  }
})
globalThis.window = { location }

const vite = await createServer({
  configFile: false,
  envFile: false,
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { ws: false, middlewareMode: true }
})
const { ApiError, getAdminMe, logout } = await vite.ssrLoadModule('/src/libs/api.ts')
await vite.close()

beforeEach(() => {
  storage.set('jwt', 'test-session-token')
  location.href = '/'
})

after(() => {
  if (originalLocalStorage) {
    Object.defineProperty(globalThis, 'localStorage', originalLocalStorage)
  } else {
    delete globalThis.localStorage
  }
  globalThis.window = originalWindow
})

test('logout 401 neither refreshes the token nor forces a login navigation', async (t) => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, method: options.method })
    return new Response(null, { status: 401 })
  })

  await assert.rejects(logout(), (error) => error instanceof ApiError && error.status === 401)
  assert.deepEqual(requests, [
    { url: 'https://live.example/api/account/logout', method: 'POST' }
  ])
  assert.equal(storage.get('jwt'), 'test-session-token')
  assert.equal(location.href, '/')
})

test('concurrent protected requests share a refresh after empty 401 responses', async (t) => {
  let refreshes = 0
  t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    if (url.endsWith('/account/refresh')) {
      refreshes++
      return Response.json({ code: 0, data: { token: 'renewed' } })
    }
    if (new Headers(headers).get('Authorization') !== 'Bearer renewed') {
      return new Response(null, { status: 401 })
    }
    return Response.json({ code: 0, data: { username: '观众' } })
  })

  const accounts = await Promise.all([getAdminMe(), getAdminMe()])
  assert.deepEqual(accounts.map(account => account.username), ['观众', '观众'])
  assert.equal(refreshes, 1)
})
