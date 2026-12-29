import { Router } from 'express';
import { Listing, Report } from '../models.js';
import { requireAdmin } from '../lib/auth.js';
import { HttpError } from '../lib/http.js';
import { privateListing } from '../lib/serialize.js';
import { parse, schemas } from '../lib/validate.js';

export function adminRoutes({ auth }) {
  const router = Router();
  router.use(auth.requireUser, requireAdmin);

  router.get('/reports', async (_req, res) => {
    const reports = await Report.find({ status: 'open' }).sort({ createdAt: 1 }).limit(100).populate('listing');
    res.json({
      items: reports.filter((r) => r.listing).map((r) => ({
        id: String(r._id), reason: r.reason, createdAt: r.createdAt, listing: privateListing(r.listing),
      })),
    });
  });

  router.post('/listings/:id/remove', async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    const listing = await Listing.findByIdAndUpdate(id, { status: 'removed' }, { returnDocument: 'after' });
    if (!listing) throw new HttpError(404, 'Listing not found');
    await Report.updateMany({ listing: id, status: 'open' }, { status: 'actioned' });
    res.json({ listing: privateListing(listing) });
  });

  router.post('/reports/:id/dismiss', async (req, res) => {
    const report = await Report.findByIdAndUpdate(parse(schemas.id, req.params.id), { status: 'dismissed' });
    if (!report) throw new HttpError(404, 'Report not found');
    res.status(204).end();
  });

  return router;
}
