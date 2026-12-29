import compression from 'compression';
import express from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Listing, Photo } from './models.js';
import { authMiddleware, canManage } from './lib/auth.js';
import { AREAS, TYPES } from './lib/constants.js';
import { HttpError } from './lib/http.js';
import { parse, schemas } from './lib/validate.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { listingRoutes } from './routes/listings.js';
import { meRoutes } from './routes/me.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

export function createApp(config, { rateLimits = {} } = {}) {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { imgSrc: ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org'] },
      },
      // OpenStreetMap's tile rules require a Referer. Helmet's default sends none.
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '20kb' }));

  const limit = (max, minutes) =>
    rateLimit({
      windowMs: minutes * 60_000,
      limit: max,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: (req) => ipKeyGenerator((config.clientIpHeader && req.get(config.clientIpHeader)) || req.ip),
      message: { error: 'Too many requests. Please wait and try again.' },
    });
  const limits = {
    api: limit(rateLimits.api ?? 600, 15),
    auth: limit(rateLimits.auth ?? 20, 15),
    write: limit(rateLimits.write ?? 100, 15),
    message: limit(rateLimits.message ?? 10, 60),
  };
  const auth = authMiddleware(config.jwtSecret);
  const context = { config, auth, limits };

  // Photos have their own path, outside the API limit: one page loads many.
  app.get('/api/photos/:id', auth.optionalUser, async (req, res) => {
    const photo = await Photo.findById(parse(schemas.id, req.params.id));
    const listing = photo && (await Listing.findById(photo.listing, 'status owner'));
    if (!listing || (listing.status !== 'active' && !canManage(req.user, listing))) throw new HttpError(404, 'Photo not found');
    res.set('Cache-Control', 'public, max-age=300').type('image/webp').send(photo.data);
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api', limits.api);
  app.get('/api/options', (_req, res) => res.json({ areas: AREAS, types: TYPES }));
  app.use('/api/auth', authRoutes(context));
  app.use('/api/listings', listingRoutes(context));
  app.use('/api/me', meRoutes(context));
  app.use('/api/admin', adminRoutes(context));
  app.use('/api', () => {
    throw new HttpError(404, 'Not found');
  });

  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, _req, res, _next) => {
    if (err.name === 'MulterError') return res.status(413).json({ error: 'Photo must be one file under 2 MB' });
    if (err.code === 11000) return res.status(409).json({ error: 'That already exists' });
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Something went wrong' : err.message });
  });
  return app;
}
