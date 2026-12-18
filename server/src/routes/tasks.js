import { Router } from 'express'
import mongoose from 'mongoose'
import Task from '../models/Task.js'
import { requireAuth } from '../middleware/auth.js'
import { requireDatabase } from '../middleware/database.js'
import { validDate } from '../utils/validators.js'

const router = Router()
router.use(requireAuth, requireDatabase)
const priorities = ['low', 'medium', 'high']

router.get('/summary', async (req, res, next) => {
  try {
    const now = new Date()
    const upcomingEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    const [counts] = await Task.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(req.userId) } },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        completed: { $sum: { $cond: [{ $ne: ['$completedAt', null] }, 1, 0] } },
        open: { $sum: { $cond: [{ $eq: ['$completedAt', null] }, 1, 0] } },
        overdue: { $sum: { $cond: [{ $and: [{ $eq: ['$completedAt', null] }, { $ne: ['$dueAt', null] }, { $lt: ['$dueAt', now] }] }, 1, 0] } },
        upcoming: { $sum: { $cond: [{ $and: [{ $eq: ['$completedAt', null] }, { $ne: ['$dueAt', null] }, { $gte: ['$dueAt', now] }, { $lte: ['$dueAt', upcomingEnd] }] }, 1, 0] } }
      } }
    ])
    res.json({ summary: counts || { total: 0, completed: 0, open: 0, overdue: 0, upcoming: 0 } })
  } catch (error) { next(error) }
})

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Task not found.' })
    const task = await Task.findOne({ _id: req.params.id, userId: req.userId }).lean()
    if (!task) return res.status(404).json({ message: 'Task not found.' })
    res.json({ task })
  } catch (error) { next(error) }
})

function validateTask(body) {
  if (!body || typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 120) return 'A title between 1 and 120 characters is required.'
  if (body.description != null && (typeof body.description !== 'string' || body.description.length > 2000)) return 'Description must be at most 2,000 characters.'
  if (body.priority != null && !priorities.includes(body.priority)) return 'Choose a valid priority.'
  if (!validDate(body.dueAt)) return 'Choose a valid due date and time.'
  return null
}

router.get('/', async (req, res, next) => {
  try {
    const { search = '', status = 'all', priority = 'all' } = req.query
    if (typeof search !== 'string' || search.length > 120) return res.status(400).json({ message: 'Search text is too long.' })
    const filter = { userId: req.userId }
    if (priority !== 'all') {
      if (!priorities.includes(priority)) return res.status(400).json({ message: 'Choose a valid priority filter.' })
      filter.priority = priority
    }
    const now = new Date()
    const upcomingEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    if (status === 'completed') filter.completedAt = { $ne: null }
    else if (status === 'overdue') Object.assign(filter, { completedAt: null, dueAt: { $lt: now } })
    else if (status === 'upcoming') Object.assign(filter, { completedAt: null, dueAt: { $gte: now, $lte: upcomingEnd } })
    else if (status === 'pending') Object.assign(filter, { completedAt: null, $or: [{ dueAt: null }, { dueAt: { $gte: upcomingEnd } }] })
    else if (status !== 'all') return res.status(400).json({ message: 'Choose a valid task status.' })
    if (search.trim()) filter.$text = { $search: search.trim() }
    const tasks = await Task.find(filter).sort({ completedAt: 1, dueAt: 1, createdAt: -1 }).limit(200).lean()
    res.json({ tasks })
  } catch (error) {
    if (error?.code === 27 || error?.codeName === 'IndexNotFound') return next(error)
    next(error)
  }
})

router.post('/', async (req, res, next) => {
  try {
    const message = validateTask(req.body)
    if (message) return res.status(400).json({ message })
    const task = await Task.create({ userId: req.userId, title: req.body.title.trim(), description: (req.body.description || '').trim(), priority: req.body.priority || 'medium', dueAt: req.body.dueAt || null })
    res.status(201).json({ task })
  } catch (error) { next(error) }
})

router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Task not found.' })
    const message = validateTask(req.body)
    if (message) return res.status(400).json({ message })
    const task = await Task.findOneAndUpdate({ _id: req.params.id, userId: req.userId }, { title: req.body.title.trim(), description: (req.body.description || '').trim(), priority: req.body.priority || 'medium', dueAt: req.body.dueAt || null }, { returnDocument: 'after', runValidators: true })
    if (!task) return res.status(404).json({ message: 'Task not found.' })
    res.json({ task })
  } catch (error) { next(error) }
})

router.patch('/:id/status', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Task not found.' })
    if (typeof req.body?.completed !== 'boolean') return res.status(400).json({ message: 'Completed must be true or false.' })
    const task = await Task.findOneAndUpdate({ _id: req.params.id, userId: req.userId }, { completedAt: req.body.completed ? new Date() : null }, { returnDocument: 'after', runValidators: true })
    if (!task) return res.status(404).json({ message: 'Task not found.' })
    res.json({ task })
  } catch (error) { next(error) }
})

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Task not found.' })
    const task = await Task.findOneAndDelete({ _id: req.params.id, userId: req.userId })
    if (!task) return res.status(404).json({ message: 'Task not found.' })
    res.status(204).end()
  } catch (error) { next(error) }
})

export default router
