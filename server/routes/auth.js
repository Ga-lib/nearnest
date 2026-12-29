import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { User } from '../models.js';
import { signToken } from '../lib/auth.js';
import { HttpError } from '../lib/http.js';
import { parse, schemas } from '../lib/validate.js';

const view = (u) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, favourites: u.favourites.map(String) });
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

export function authRoutes({ config, auth, limits }) {
  const router = Router();

  router.post('/register', limits.auth, async (req, res) => {
    const { name, email, password } = parse(schemas.register, req.body);
    if (email === config.adminEmail || (await User.exists({ email }))) throw new HttpError(409, 'That email cannot be used');
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: signToken(user, config.jwtSecret), user: view(user) });
  });

  router.post('/login', limits.auth, async (req, res) => {
    const { email, password } = parse(schemas.login, req.body);
    const user = await User.findOne({ email });
    // Compare against a dummy hash too, so timing does not reveal which emails exist.
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, 'Wrong email or password');
    res.json({ token: signToken(user, config.jwtSecret), user: view(user) });
  });

  router.get('/me', auth.requireUser, (req, res) => res.json({ user: view(req.user) }));
  return router;
}
