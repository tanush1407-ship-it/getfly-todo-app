import mongoose from 'mongoose'

export function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: 'Database is not connected. Add MONGODB_URI to server/.env and restart the API.' })
  }
  next()
}
