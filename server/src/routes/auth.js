import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { Admin } from '../models/Admin.js';
import { COOKIE_NAME, cookieOptions, requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again in a few minutes' },
});

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.email('Enter a valid email').max(200),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
});
const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

router.post('/register', authLimiter, async (req, res) => {
  const { name, email, password } = registerSchema.parse(req.body);
  if (await Admin.exists({ email: email.toLowerCase() })) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }
  const admin = await Admin.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  res.cookie(COOKIE_NAME, signToken(admin._id), cookieOptions());
  res.status(201).json({ admin: admin.toPublic() });
});

router.post('/login', authLimiter, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const admin = await Admin.findOne({ email: email.toLowerCase() });
  if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  res.cookie(COOKIE_NAME, signToken(admin._id), cookieOptions());
  res.json({ admin: admin.toPublic() });
});

router.post('/logout', (req, res) => {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE_NAME, opts);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  const admin = await Admin.findById(req.adminId);
  if (!admin) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ admin: admin.toPublic() });
});

export default router;
