import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: err.issues[0]?.message || 'Invalid input', issues: err.issues });
  }
  if (err?.name === 'CastError') return res.status(404).json({ error: 'Not found' });
  if (err?.name === 'VersionError') {
    return res.status(409).json({ error: 'Your previous message is still being processed, please send again' });
  }
  if (err?.code === 11000) return res.status(409).json({ error: 'Already exists' });
  // Errors with an explicit status carry a user-facing message; anything else is unexpected.
  if (!err?.status) console.error(err);
  res.status(err?.status || 500).json({ error: err?.status ? err.message : 'Something went wrong' });
}
