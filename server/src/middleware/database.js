import mongoose from 'mongoose'

export function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    const message = process.env.MONGODB_URI
      ? 'Database connection is unavailable. Check the MongoDB Atlas connection and API logs.'
      : 'Database is not configured. Add MONGODB_URI to server/.env and restart the API.'
    return res.status(503).json({ message })
  }
  next()
}
