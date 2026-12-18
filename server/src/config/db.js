import mongoose from 'mongoose'

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    console.warn('MONGODB_URI is not configured. The API is running, but data routes will be unavailable until a database is configured.')
    return false
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 })
  console.log('Connected to MongoDB')
  return true
}
