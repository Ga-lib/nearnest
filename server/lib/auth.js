import jwt from 'jsonwebtoken';
import { User } from '../models.js';
import { HttpError } from './http.js';

export const signToken = (user, secret) => jwt.sign({ sub: String(user._id) }, secret, { algorithm: 'HS256', expiresIn: '7d' });

// The role is read from the database on every request, never from the token.
async function readUser(req, secret) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  try {
    const { sub } = jwt.verify(token, secret, { algorithms: ['HS256'] });
    return await User.findById(sub);
  } catch {
    return null;
  }
}

export const authMiddleware = (secret) => ({
  optionalUser: async (req, _res, next) => {
    req.user = await readUser(req, secret);
    next();
  },
  requireUser: async (req, _res, next) => {
    req.user = await readUser(req, secret);
    if (!req.user) throw new HttpError(401, 'Please log in');
    next();
  },
});

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') throw new HttpError(403, 'Admins only');
  next();
}

export const canManage = (user, listing) =>
  Boolean(user) && (user.role === 'admin' || String(listing.owner) === String(user._id));
