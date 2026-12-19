import 'dotenv/config'
import { configureMongoDns } from './config/dns.js'

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('Set JWT_SECRET to a random value of at least 32 characters in server/.env.')
  process.exit(1)
}

configureMongoDns()

// Load Mongoose and the Express app only after the resolver configuration is applied.
const [{ default: app }, { connectDatabase }] = await Promise.all([
  import('./app.js'),
  import('./config/db.js')
])

const port = Number(process.env.PORT) || 4000
try {
  await connectDatabase()
} catch (error) {
  const pending = [error]
  const seen = new Set()
  let errorCode = 'unavailable'
  while (pending.length && errorCode === 'unavailable') {
    const current = pending.pop()
    if (!current || typeof current !== 'object' || seen.has(current)) continue
    seen.add(current)
    if (typeof current.code === 'string') {
      errorCode = current.code
      break
    }
    if (current.cause) pending.push(current.cause)
    if (current.reason) pending.push(current.reason)
    if (current.error) pending.push(current.error)
    if (current.servers?.values) {
      for (const server of current.servers.values()) if (server.error) pending.push(server.error)
    }
  }
  console.error(`MongoDB connection failed: ${error.name || 'Error'} (${errorCode}). Connection details are omitted to protect credentials.`)
  console.error('The API will remain available for health checks; data routes will report database unavailability.')
}
app.listen(port, () => console.log(`GetFly API listening on http://localhost:${port}`))
