import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import app from '../src/app.js'

process.env.JWT_SECRET = randomBytes(32).toString('base64url')
const server = app.listen(0, '127.0.0.1')

try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  const address = server.address()
  const base = `http://127.0.0.1:${address.port}/api`

  const health = await fetch(`${base}/health`)
  assert.equal(health.status, 200)
  assert.equal((await health.json()).status, 'ok')

  const unauthenticatedTasks = await fetch(`${base}/tasks`)
  assert.equal(unauthenticatedTasks.status, 401)

  const logout = await fetch(`${base}/auth/logout`, { method: 'POST' })
  assert.equal(logout.status, 204)
  assert.match(logout.headers.get('set-cookie') || '', /getfly_token/)

  const unavailableRegistration = await fetch(`${base}/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke Check User', email: `smoke-${randomUUID()}@example.invalid`, password: randomBytes(24).toString('base64url') })
  })
  assert.equal(unavailableRegistration.status, 503)
  assert.match((await unavailableRegistration.json()).message, /Database (is not configured|connection is unavailable)/i)

  console.log('API smoke checks passed: health, protected task route, logout, and database-unavailable response.')
} finally {
  await new Promise((resolve) => server.close(resolve))
}
