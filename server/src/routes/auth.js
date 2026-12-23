import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { User } from '../models.js';
import { startSession, endSession, requireUser } from '../auth.js';
import { HttpError } from '../errors.js';
import * as schemas from '../schemas.js';
import { config } from '../config.js';

const router = Router();
const limiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  skip: () => config.isTest,
  message: { message: 'Too many attempts, try again later' },
});
const publicUser = (u) => ({ _id: u._id, name: u.name, email: u.email });

router.post('/register', limiter, async (req, res) => {
  const { name, email, password } = schemas.register.parse(req.body);
  try {
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
    startSession(res, user);
    res.status(201).json(publicUser(user));
  } catch (err) {
    // The unique index decides, so two simultaneous sign-ups cannot both win.
    if (err.code === 11000) throw new HttpError(409, 'That email is already registered');
    throw err;
  }
});

router.post('/login', limiter, async (req, res) => {
  const { email, password } = schemas.login.parse(req.body);
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Wrong email or password');
  }
  startSession(res, user);
  res.json(publicUser(user));
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.status(204).end();
});

router.get('/me', requireUser, (req, res) => res.json(publicUser(req.user)));

export default router;
