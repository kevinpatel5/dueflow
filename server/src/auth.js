import jwt from 'jsonwebtoken';
import { parse } from 'cookie';
import { config } from './config.js';
import { User } from './models.js';
import { HttpError } from './errors.js';

const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict', secure: config.cookieSecure, path: '/' });

export function startSession(res, user) {
  const token = jwt.sign({ sub: String(user._id) }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie('session', token, { ...cookieOptions(), maxAge: 7 * 86400_000 });
}

export const endSession = (res) => res.clearCookie('session', cookieOptions());

export async function userFromCookie(header = '') {
  const { session } = parse(header);
  if (!session) return null;
  try {
    const { sub } = jwt.verify(session, config.jwtSecret, { algorithms: ['HS256'] });
    return await User.findById(sub).select('name email').lean();
  } catch {
    return null;
  }
}

export async function requireUser(req, res, next) {
  req.user = await userFromCookie(req.headers.cookie);
  if (!req.user) throw new HttpError(401, 'Please sign in');
  next();
}
