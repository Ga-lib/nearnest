import { Router } from 'express';
import multer from 'multer';
import { Enquiry, Listing, Photo, Report, User } from '../models.js';
import { canManage } from '../lib/auth.js';
import { MAX_LISTINGS_PER_USER, MAX_PHOTOS } from '../lib/constants.js';
import { blurPoint } from '../lib/geo.js';
import { HttpError } from '../lib/http.js';
import { compressPhoto } from '../lib/photos.js';
import { buildPipeline } from '../lib/search.js';
import { privateListing, publicListing } from '../lib/serialize.js';
import { parse, schemas, searchSchema } from '../lib/validate.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0, parts: 2 } });

export async function deleteListing(listing) {
  await Promise.all([
    Photo.deleteMany({ listing: listing._id }),
    Enquiry.deleteMany({ listing: listing._id }),
    Report.deleteMany({ listing: listing._id }),
    User.updateMany({ favourites: listing._id }, { $pull: { favourites: listing._id } }),
  ]);
  await listing.deleteOne();
}

async function find(req) {
  const listing = await Listing.findById(parse(schemas.id, req.params.id));
  if (!listing) throw new HttpError(404, 'Listing not found');
  return listing;
}

async function findVisible(req) {
  const listing = await find(req);
  if (listing.status !== 'active' && !canManage(req.user, listing)) throw new HttpError(404, 'Listing not found');
  return listing;
}

// Owner or admin. A removed listing is frozen for its owner.
async function findEditable(req) {
  const listing = await find(req);
  if (!canManage(req.user, listing)) throw new HttpError(403, 'This is not your listing');
  if (listing.status === 'removed' && req.user.role !== 'admin') throw new HttpError(403, 'This listing was removed by an admin');
  return listing;
}

export function listingRoutes({ auth, limits }) {
  const router = Router();
  const { requireUser, optionalUser } = auth;

  router.get('/', async (req, res) => {
    const q = parse(searchSchema, req.query);
    const [result] = await Listing.aggregate(buildPipeline(q));
    const total = result.count[0]?.total ?? 0;
    res.json({ items: result.items.map(publicListing), total, page: q.page, pages: Math.ceil(total / q.limit) });
  });

  router.post('/', requireUser, limits.write, async (req, res) => {
    const { location, ...data } = parse(schemas.listing, req.body);
    if ((await Listing.countDocuments({ owner: req.user._id })) >= MAX_LISTINGS_PER_USER) {
      throw new HttpError(409, `You can have at most ${MAX_LISTINGS_PER_USER} listings`);
    }
    const exact = [location.lng, location.lat];
    const listing = await Listing.create({
      ...data,
      owner: req.user._id,
      exactLocation: { type: 'Point', coordinates: exact },
      publicLocation: { type: 'Point', coordinates: blurPoint(exact) },
    });
    res.status(201).json({ listing: privateListing(listing) });
  });

  router.get('/:id', optionalUser, async (req, res) => {
    const listing = await findVisible(req);
    res.json({ listing: publicListing(listing), canEdit: canManage(req.user, listing) });
  });

  router.get('/:id/private', requireUser, async (req, res) => {
    const listing = await find(req);
    if (!canManage(req.user, listing)) throw new HttpError(403, 'This is not your listing');
    res.json({ listing: privateListing(listing) });
  });

  router.put('/:id', requireUser, limits.write, async (req, res) => {
    const listing = await findEditable(req);
    const { location, ...data } = parse(schemas.listing, req.body);
    const [lng, lat] = listing.exactLocation.coordinates;
    listing.set({ ...data, sizeSqft: data.sizeSqft ?? undefined });
    // Only move the public pin when the real one moved.
    if (location.lng !== lng || location.lat !== lat) {
      listing.exactLocation = { type: 'Point', coordinates: [location.lng, location.lat] };
      listing.publicLocation = { type: 'Point', coordinates: blurPoint([location.lng, location.lat]) };
    }
    await listing.save();
    res.json({ listing: privateListing(listing) });
  });

  router.delete('/:id', requireUser, limits.write, async (req, res) => {
    const listing = await find(req);
    if (!canManage(req.user, listing)) throw new HttpError(403, 'This is not your listing');
    // An owner cannot erase a removed listing's reports.
    if (listing.status === 'removed' && req.user.role !== 'admin') throw new HttpError(403, 'This listing was removed by an admin');
    await deleteListing(listing);
    res.status(204).end();
  });

  // Ownership is checked before the upload is read into memory.
  router.post(
    '/:id/photos',
    requireUser,
    limits.write,
    async (req, _res, next) => {
      req.listing = await findEditable(req);
      next();
    },
    upload.single('photo'),
    async (req, res) => {
      if (!req.file) throw new HttpError(400, 'Choose a photo');
      const data = await compressPhoto(req.file.buffer);
      const photo = await Photo.create({ listing: req.listing._id, data });
      // Atomic, so parallel uploads cannot pass the limit.
      const updated = await Listing.findOneAndUpdate(
        { _id: req.listing._id, [`photos.${MAX_PHOTOS - 1}`]: { $exists: false } },
        { $push: { photos: photo._id } },
        { returnDocument: 'after' },
      );
      if (!updated) {
        await photo.deleteOne();
        throw new HttpError(409, `A listing can have ${MAX_PHOTOS} photos`);
      }
      res.status(201).json({ listing: privateListing(updated) });
    },
  );

  router.delete('/:id/photos/:photoId', requireUser, limits.write, async (req, res) => {
    const listing = await findEditable(req);
    const photoId = parse(schemas.id, req.params.photoId);
    const removed = await Photo.findOneAndDelete({ _id: photoId, listing: listing._id });
    if (!removed) throw new HttpError(404, 'Photo not found');
    listing.photos.pull(removed._id);
    await listing.save();
    res.json({ listing: privateListing(listing) });
  });

  router.post('/:id/enquiries', requireUser, limits.message, async (req, res) => {
    const listing = await findVisible(req);
    if (String(listing.owner) === String(req.user._id)) throw new HttpError(400, 'This is your own listing');
    if (listing.isDemo) throw new HttpError(400, 'This is a fictional demo listing, nobody would read your message');
    const data = parse(schemas.enquiry, req.body);
    await Enquiry.create({ ...data, listing: listing._id, owner: listing.owner, sender: req.user._id });
    res.status(201).json({ ok: true });
  });

  router.post('/:id/report', requireUser, limits.message, async (req, res) => {
    const listing = await findVisible(req);
    const { reason } = parse(schemas.report, req.body);
    await Report.updateOne(
      { listing: listing._id, reporter: req.user._id },
      { $set: { reason, status: 'open' } },
      { upsert: true },
    );
    res.status(201).json({ ok: true });
  });

  return router;
}
