import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export const COOKIE_NAME = 'fb_token';

export function signToken(adminId) {
  return jwt.sign({ sub: String(adminId) }, config.jwtSecret, { expiresIn: '7d' });
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.adminId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired, please log in again' });
  }
}
