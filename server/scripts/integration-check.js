import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'

const { configureMongoDns } = await import('../src/config/dns.js')
configureMongoDns()
const { default: mongoose } = await import('mongoose')
const { default: User } = await import('../src/models/User.js')
const { default: Task } = await import('../src/models/Task.js')
const { default: app } = await import('../src/app.js')

if (!process.env.MONGODB_URI || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('FAIL: dotenv did not provide the required MongoDB URI and JWT secret (values were not inspected or printed).')
  process.exit(1)
}

const runId = randomUUID()
const password = randomBytes(24).toString('base64url')
const nextPassword = randomBytes(24).toString('base64url')
const emailA = `getfly-a-${runId}@example.invalid`
const emailB = `getfly-b-${runId}@example.invalid`
const updatedEmailA = `getfly-a-updated-${runId}@example.invalid`
const knownEmails = [emailA, emailB, updatedEmailA]
const frontendOrigin = 'http://127.0.0.1:5173'
const server = app.listen(0, '127.0.0.1')
const serverListening = new Promise((resolve, reject) => {
  server.once('listening', resolve)
  server.once('error', reject)
})
let connected = false
let userAId
let userBId
let taskAId
let taskAUpcomingId
let taskAOverdueId
let taskBId
let cookieA
let cookieB
let base

function pass(label) { console.log(`PASS: ${label}`) }
function cookieFrom(response) {
  const value = response.headers.get('set-cookie')
  assert.ok(value?.startsWith('getfly_token='), 'session cookie was not issued')
  return value.split(';', 1)[0]
}
async function request(path, { method = 'GET', cookie, body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { origin: frontendOrigin, ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  })
  assert.equal(response.headers.get('access-control-allow-origin'), frontendOrigin, 'CORS allowed origin does not match the frontend')
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true', 'CORS does not allow credentialed requests')
  const data = response.status === 204 ? null : await response.json().catch(() => null)
  return { response, data }
}
function expectStatus(result, status, label) {
  assert.equal(result.response.status, status, `${label}: expected HTTP ${status}, received ${result.response.status}`)
}
function safeErrorMessage(error) {
  return String(error?.message || 'No error message supplied.')
    .replace(/mongodb(?:\+srv)?:\/\/[^\s'"<>]+/gi, '[MongoDB connection string redacted]')
    .replace(/[a-z0-9.-]+\.mongodb\.net/gi, '[Atlas hostname redacted]')
    .replace(/(password|passwd|pwd|username|user)\s*[:=]\s*[^,\s]+/gi, '$1=[redacted]')
}

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 12000 })
  connected = true
  await Promise.all([User.init(), Task.init()])
  pass('MongoDB Atlas connected; dotenv supplied required settings')

  await serverListening
  base = `http://127.0.0.1:${server.address().port}/api`
  const health = await request('/health')
  expectStatus(health, 200, 'API health')
  pass('Express API health route')

  const preflight = await fetch(`${base}/auth/register`, {
    method: 'OPTIONS',
    headers: { origin: frontendOrigin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' }
  })
  assert.equal(preflight.status, 204, 'CORS preflight did not succeed')
  assert.equal(preflight.headers.get('access-control-allow-origin'), frontendOrigin)
  assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true')
  pass('Credentialed CORS preflight for the local frontend origin')

  const registrationA = await request('/auth/register', { method: 'POST', body: { name: 'GetFly Test User A', email: emailA, password } })
  expectStatus(registrationA, 201, 'register user A')
  cookieA = cookieFrom(registrationA.response)
  userAId = registrationA.data.user.id
  const registrationB = await request('/auth/register', { method: 'POST', body: { name: 'GetFly Test User B', email: emailB, password } })
  expectStatus(registrationB, 201, 'register user B')
  cookieB = cookieFrom(registrationB.response)
  userBId = registrationB.data.user.id
  assert.notEqual(userAId, userBId)
  pass('Registration for two separate users')

  const loginA = await request('/auth/login', { method: 'POST', body: { email: emailA, password } })
  expectStatus(loginA, 200, 'login user A')
  cookieA = cookieFrom(loginA.response)
  const loginB = await request('/auth/login', { method: 'POST', body: { email: emailB, password } })
  expectStatus(loginB, 200, 'login user B')
  cookieB = cookieFrom(loginB.response)
  pass('Login for both users')

  let result = await request('/tasks', { method: 'POST', cookie: cookieA, body: { title: `User A main ${runId}`, description: 'Main integration task', priority: 'medium' } })
  expectStatus(result, 201, 'create user A task')
  taskAId = result.data.task._id
  result = await request('/tasks', { method: 'POST', cookie: cookieA, body: { title: `User A upcoming ${runId}`, priority: 'high', dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() } })
  expectStatus(result, 201, 'create user A upcoming task')
  taskAUpcomingId = result.data.task._id
  result = await request('/tasks', { method: 'POST', cookie: cookieA, body: { title: `User A overdue ${runId}`, priority: 'low', dueAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() } })
  expectStatus(result, 201, 'create user A overdue task')
  taskAOverdueId = result.data.task._id
  result = await request('/tasks', { method: 'POST', cookie: cookieB, body: { title: `User B private ${runId}`, description: 'Private integration task', priority: 'high' } })
  expectStatus(result, 201, 'create user B task')
  taskBId = result.data.task._id
  pass('Task creation under both accounts')

  const ownListA = await request('/tasks', { cookie: cookieA })
  const ownListB = await request('/tasks', { cookie: cookieB })
  expectStatus(ownListA, 200, 'list user A tasks')
  expectStatus(ownListB, 200, 'list user B tasks')
  assert.deepEqual(new Set(ownListA.data.tasks.map((task) => task._id)), new Set([taskAId, taskAUpcomingId, taskAOverdueId]))
  assert.deepEqual(new Set(ownListB.data.tasks.map((task) => task._id)), new Set([taskBId]))
  const ownDetail = await request(`/tasks/${taskAId}`, { cookie: cookieA })
  expectStatus(ownDetail, 200, 'view owned task by ID')
  assert.equal(ownDetail.data.task._id, taskAId)
  pass('Task listing and direct owner-scoped task view')

  const edited = await request(`/tasks/${taskAId}`, { method: 'PATCH', cookie: cookieA, body: { title: `User A edited ${runId}`, description: 'Updated details', priority: 'high', dueAt: null } })
  expectStatus(edited, 200, 'edit user A task')
  assert.equal(edited.data.task.title, `User A edited ${runId}`)
  const searched = await request(`/tasks?search=${encodeURIComponent(runId)}`, { cookie: cookieA })
  expectStatus(searched, 200, 'search user A tasks')
  assert.ok(searched.data.tasks.some((task) => task._id === taskAId))
  const priorityFiltered = await request('/tasks?priority=high', { cookie: cookieA })
  expectStatus(priorityFiltered, 200, 'priority filter')
  assert.ok(priorityFiltered.data.tasks.length > 0 && priorityFiltered.data.tasks.every((task) => task.priority === 'high'))
  const pending = await request('/tasks?status=pending', { cookie: cookieA })
  const upcoming = await request('/tasks?status=upcoming', { cookie: cookieA })
  const overdue = await request('/tasks?status=overdue', { cookie: cookieA })
  assert.ok(pending.data.tasks.some((task) => task._id === taskAId))
  assert.ok(upcoming.data.tasks.some((task) => task._id === taskAUpcomingId))
  assert.ok(overdue.data.tasks.some((task) => task._id === taskAOverdueId))
  pass('Task edit, search, priority filter, and pending/upcoming/overdue filters')

  const summaryBefore = await request('/tasks/summary', { cookie: cookieA })
  expectStatus(summaryBefore, 200, 'dashboard summary')
  assert.equal(summaryBefore.data.summary.total, 3)
  assert.equal(summaryBefore.data.summary.open, 3)
  assert.equal(summaryBefore.data.summary.completed, 0)
  assert.equal(summaryBefore.data.summary.overdue, 1)
  assert.equal(summaryBefore.data.summary.upcoming, 1)
  pass('Dashboard summary counts')

  let statusChange = await request(`/tasks/${taskAId}/status`, { method: 'PATCH', cookie: cookieA, body: { completed: true } })
  expectStatus(statusChange, 200, 'complete task')
  const completedFilter = await request('/tasks?status=completed', { cookie: cookieA })
  assert.ok(completedFilter.data.tasks.some((task) => task._id === taskAId))
  statusChange = await request(`/tasks/${taskAId}/status`, { method: 'PATCH', cookie: cookieA, body: { completed: false } })
  expectStatus(statusChange, 200, 'reopen task')
  const reopenedSummary = await request('/tasks/summary', { cookie: cookieA })
  assert.equal(reopenedSummary.data.summary.completed, 0)
  assert.equal(reopenedSummary.data.summary.open, 3)
  pass('Complete, completed filter, reopen, and refreshed summary')

  const crossUserChecks = [
    ['GET', `/tasks/${taskBId}`, 404],
    ['PATCH', `/tasks/${taskBId}`, 404],
    ['PATCH', `/tasks/${taskBId}/status`, 404],
    ['DELETE', `/tasks/${taskBId}`, 404]
  ]
  for (const [method, path, expected] of crossUserChecks) {
    const body = method === 'PATCH' && path.endsWith('/status') ? { completed: true } : method === 'PATCH' ? { title: `Unauthorized ${runId}`, description: '', priority: 'low', dueAt: null } : undefined
    const attempt = await request(path, { method, cookie: cookieA, body })
    expectStatus(attempt, expected, `user A ${method} user B task`)
  }
  const searchBFromA = await request('/tasks?search=private', { cookie: cookieA })
  assert.equal(searchBFromA.data.tasks.length, 0)
  const reverseChecks = [
    ['GET', `/tasks/${taskAId}`, 404],
    ['PATCH', `/tasks/${taskAId}`, 404],
    ['PATCH', `/tasks/${taskAId}/status`, 404],
    ['DELETE', `/tasks/${taskAId}`, 404]
  ]
  for (const [method, path, expected] of reverseChecks) {
    const body = method === 'PATCH' && path.endsWith('/status') ? { completed: true } : method === 'PATCH' ? { title: `Unauthorized ${runId}`, description: '', priority: 'low', dueAt: null } : undefined
    const attempt = await request(path, { method, cookie: cookieB, body })
    expectStatus(attempt, expected, `user B ${method} user A task`)
  }
  const searchAFromB = await request('/tasks?search=edited', { cookie: cookieB })
  assert.equal(searchAFromB.data.tasks.length, 0)
  const ownerStillHasBTask = await request(`/tasks/${taskBId}`, { cookie: cookieB })
  expectStatus(ownerStillHasBTask, 200, 'user B task remained unchanged after rejected attempts')
  const ownerStillHasATask = await request(`/tasks/${taskAId}`, { cookie: cookieA })
  expectStatus(ownerStillHasATask, 200, 'user A task remained unchanged after rejected attempts')
  pass('Multi-user isolation: cross-account list/search and direct read/edit/complete/delete denied both ways')

  const profile = await request('/auth/profile', { method: 'PATCH', cookie: cookieA, body: { name: 'Updated Test User A', email: updatedEmailA } })
  expectStatus(profile, 200, 'update profile')
  assert.equal(profile.data.user.name, 'Updated Test User A')
  assert.equal(profile.data.user.email, updatedEmailA)
  const passwordChange = await request('/auth/change-password', { method: 'POST', cookie: cookieA, body: { currentPassword: password, newPassword: nextPassword } })
  expectStatus(passwordChange, 200, 'change password')
  const oldPasswordLogin = await request('/auth/login', { method: 'POST', body: { email: updatedEmailA, password } })
  expectStatus(oldPasswordLogin, 401, 'old password rejected')
  const newPasswordLogin = await request('/auth/login', { method: 'POST', body: { email: updatedEmailA, password: nextPassword } })
  expectStatus(newPasswordLogin, 200, 'new password accepted')
  const finalCookie = cookieFrom(newPasswordLogin.response)
  const logout = await request('/auth/logout', { method: 'POST', cookie: finalCookie })
  expectStatus(logout, 204, 'logout')
  assert.match(logout.response.headers.get('set-cookie') || '', /getfly_token=.*(?:Expires=Thu, 01 Jan 1970|Max-Age=0)/i)
  const afterLogout = await request('/tasks')
  expectStatus(afterLogout, 401, 'session rejected after logout')
  pass('Profile update, password change, login with new password, and logout')

  const deleteTask = await request(`/tasks/${taskAId}`, { method: 'DELETE' })
  expectStatus(deleteTask, 401, 'request without the cleared session cannot delete task')
  const ownerLogin = await request('/auth/login', { method: 'POST', body: { email: updatedEmailA, password: nextPassword } })
  expectStatus(ownerLogin, 200, 'owner login for cleanup')
  const finalDelete = await request(`/tasks/${taskAId}`, { method: 'DELETE', cookie: cookieFrom(ownerLogin.response) })
  expectStatus(finalDelete, 204, 'delete owned task')
  const missingOwnedTask = await request(`/tasks/${taskAId}`, { cookie: cookieFrom(ownerLogin.response) })
  expectStatus(missingOwnedTask, 404, 'deleted task no longer visible')
  pass('Task deletion and deleted task verification')
} catch (error) {
  const code = error?.code || error?.cause?.code
  if (error?.name === 'AssertionError') console.error(`FAIL: ${error.message}`)
  else console.error(`FAIL: integration run stopped with ${error?.name || 'Error'}${code ? ` (${code})` : ''}: ${safeErrorMessage(error)}`)
  process.exitCode = 1
} finally {
  if (connected) {
    try {
      const ids = [userAId, userBId].filter(Boolean)
      if (ids.length) await Task.deleteMany({ userId: { $in: ids } })
      await User.deleteMany({ email: { $in: knownEmails } })
      console.log('CLEANUP: temporary integration users and tasks removed.')
    } catch (error) {
      console.error(`CLEANUP FAILED: ${error?.name || 'Error'} (${error?.code || 'no code'}). Remove the temporary integration records manually.`)
      process.exitCode = 1
    }
    await mongoose.disconnect()
  }
  await new Promise((resolve) => server.close(resolve))
}
