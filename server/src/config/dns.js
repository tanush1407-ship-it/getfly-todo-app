import dns from 'node:dns'

const atlasResolvers = ['8.8.8.8', '1.1.1.1']

export function configureMongoDns() {
  const uri = process.env.MONGODB_URI || ''
  if (!uri.toLowerCase().startsWith('mongodb+srv://')) return false

  // This affects only Node's resolver in this backend process, and only Atlas SRV lookups.
  dns.setServers(atlasResolvers)
  console.log('Configured process-local DNS resolvers for MongoDB Atlas SRV.')
  return true
}
