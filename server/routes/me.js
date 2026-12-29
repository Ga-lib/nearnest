import { Router } from 'express';
import { Enquiry, Listing, User } from '../models.js';
import { MAX_FAVOURITES } from '../lib/constants.js';
import { HttpError } from '../lib/http.js';
import { privateListing, publicListing } from '../lib/serialize.js';
import { parse, schemas } from '../lib/validate.js';

export function meRoutes({ auth, limits }) {
  const router = Router();
  router.use(auth.requireUser);

  router.get('/listings', async (req, res) => {
    const items = await Listing.find({ owner: req.user._id }).sort({ createdAt: -1 });
    res.json({ items: items.map(privateListing) });
  });

  router.get('/enquiries', async (req, res) => {
    const items = await Enquiry.find({ owner: req.user._id })
      .sort({ createdAt: -1 }).limit(100).populate('listing', 'title').populate('sender', 'name');
    res.json({
      items: items.map((e) => ({
        id: String(e._id), message: e.message, contact: e.contact, createdAt: e.createdAt,
        from: e.sender?.name ?? 'Deleted user', listing: e.listing?.title ?? '',
      })),
    });
  });

  router.get('/favourites', async (req, res) => {
    const items = await Listing.find({ _id: { $in: req.user.favourites }, status: 'active' });
    res.json({ items: items.map(publicListing) });
  });

  router.put('/favourites/:id', limits.write, async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    if (!(await Listing.exists({ _id: id, status: 'active' }))) throw new HttpError(404, 'Listing not found');
    if (req.user.favourites.length >= MAX_FAVOURITES) throw new HttpError(409, 'Favourites are full');
    await User.updateOne({ _id: req.user._id }, { $addToSet: { favourites: id } });
    res.status(204).end();
  });

  router.delete('/favourites/:id', limits.write, async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $pull: { favourites: parse(schemas.id, req.params.id) } });
    res.status(204).end();
  });

  return router;
}
