export function notFound(req, res) {
  res.status(404).json({ message: 'That endpoint was not found.' })
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Request body must be valid JSON.' })
  if (error?.type === 'entity.too.large') return res.status(413).json({ message: 'Request body is too large.' })
  if (error?.name === 'ValidationError' || error?.name === 'CastError') return res.status(400).json({ message: 'Please check the submitted information.' })
  if (error?.code === 11000) return res.status(409).json({ message: 'An account with that email already exists.' })
  console.error(`Request failed: ${error?.name || 'Error'} (${error?.code || 'no code'}). Details omitted.`)
  res.status(error.status || 500).json({ message: error.status ? error.message : 'Something went wrong. Please try again.' })
}
