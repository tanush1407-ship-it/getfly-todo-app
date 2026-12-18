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
  const errorCode = error.code || error.cause?.code || 'unknown error code'
  console.error(`MongoDB connection failed: ${error.name || 'Error'} (${errorCode}). Connection details are omitted to protect credentials.`)
  console.error('The API will remain available for health checks; data routes will return a setup message.')
}
app.listen(port, () => console.log(`GetFly API listening on http://localhost:${port}`))
