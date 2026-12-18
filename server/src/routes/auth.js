import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { cookieOptions, requireAuth } from '../middleware/auth.js'
import { requireDatabase } from '../middleware/database.js'
import { validEmail, validName, validPassword } from '../utils/validators.js'

const router = Router()
router.post('/logout', (req, res) => {
  res.clearCookie('getfly_token', cookieOptions(true))
  res.status(204).end()
})

router.use(requireDatabase)

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email }
}

function issueToken(res, user) {
  const token = jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' })
  res.cookie('getfly_token', token, cookieOptions())
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {}
    if (!validName(name) || !validEmail(email) || !validPassword(password)) return res.status(400).json({ message: 'Enter a name, valid email, and password with at least 8 characters.' })
    const normalizedEmail = email.trim().toLowerCase()
    if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ message: 'An account with that email already exists.' })
    const passwordHash = await bcrypt.hash(password, 12)
    const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash })
    issueToken(res, user)
    res.status(201).json({ user: publicUser(user) })
  } catch (error) { next(error) }
})

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {}
    if (!validEmail(email) || typeof password !== 'string' || password.length > 128) return res.status(400).json({ message: 'Enter a valid email and password.' })
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash')
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: 'Email or password is incorrect.' })
    issueToken(res, user)
    res.json({ user: publicUser(user) })
  } catch (error) { next(error) }
})

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(401).json({ message: 'Account not found. Please sign in again.' })
    res.json({ user: publicUser(user) })
  } catch (error) { next(error) }
})

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const { name, email } = req.body || {}
    if (!validName(name) || !validEmail(email)) return res.status(400).json({ message: 'Enter a valid name and email.' })
    const normalizedEmail = email.trim().toLowerCase()
    if (await User.exists({ email: normalizedEmail, _id: { $ne: req.userId } })) return res.status(409).json({ message: 'That email is already in use.' })
    const user = await User.findByIdAndUpdate(req.userId, { name: name.trim(), email: normalizedEmail }, { returnDocument: 'after', runValidators: true })
    if (!user) return res.status(404).json({ message: 'Account not found.' })
    res.json({ user: publicUser(user) })
  } catch (error) { next(error) }
})

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {}
    if (typeof currentPassword !== 'string' || !validPassword(newPassword)) return res.status(400).json({ message: 'Enter your current password and a new password with at least 8 characters.' })
    const user = await User.findById(req.userId).select('+passwordHash')
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) return res.status(400).json({ message: 'Your current password is incorrect.' })
    user.passwordHash = await bcrypt.hash(newPassword, 12)
    await user.save()
    issueToken(res, user)
    res.json({ message: 'Password updated successfully.' })
  } catch (error) { next(error) }
})

export default router
