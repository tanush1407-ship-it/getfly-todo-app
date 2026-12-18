import jwt from 'jsonwebtoken'

export function requireAuth(req, res, next) {
  const token = req.cookies?.getfly_token
  if (!token) return res.status(401).json({ message: 'Please sign in to continue.' })
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    req.userId = payload.sub
    next()
  } catch {
    res.clearCookie('getfly_token', cookieOptions(true))
    return res.status(401).json({ message: 'Your session has expired. Please sign in again.' })
  }
}

export function cookieOptions(clear = false) {
  const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' }
  if (!clear) options.maxAge = 7 * 24 * 60 * 60 * 1000
  return options
}
