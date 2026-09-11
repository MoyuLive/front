import { sanitizeRedirect } from './viewerIdentity.ts'

function assertEqual(actual: string | null, expected: string | null) {
  if (actual !== expected) {
    throw new Error(`expected ${expected}, got ${actual}`)
  }
}

const origin = 'https://yantube.example'
assertEqual(sanitizeRedirect('/live/room-1?x=1#chat', origin), '/live/room-1?x=1#chat')
assertEqual(sanitizeRedirect('https://evil.test', origin), '/')
assertEqual(sanitizeRedirect('//evil.test', origin), '/')
assertEqual(sanitizeRedirect('javascript:alert(1)', origin), '/')
assertEqual(sanitizeRedirect('\\admin', origin), '/')
assertEqual(sanitizeRedirect('/%2F%2Fevil.test', origin), '/')
assertEqual(sanitizeRedirect('/%5C%5Cevil.test', origin), '/')
assertEqual(sanitizeRedirect('/%252F%252Fevil.test', origin), '/')
assertEqual(sanitizeRedirect('/%09%2F%2Fevil.test', origin), '/')
