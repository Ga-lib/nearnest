import crypto from 'node:crypto';
import sharp from 'sharp';
import { Listing, Photo, User } from '../models.js';
import { blurPoint } from './geo.js';

// Approximate neighbourhood centres [longitude, latitude].
export const CENTRES = {
  Uttara: [90.3985, 23.8759], Mirpur: [90.3654, 23.8223], Banani: [90.4043, 23.794], Gulshan: [90.4152, 23.7925],
  Bashundhara: [90.4318, 23.8191], Dhanmondi: [90.3742, 23.7461], Mohammadpur: [90.3588, 23.7658],
  Mohakhali: [90.4053, 23.778], Badda: [90.4265, 23.7806], Rampura: [90.421, 23.761], Farmgate: [90.3892, 23.7577],
  Khilgaon: [90.4251, 23.751], Motijheel: [90.4172, 23.733], Tongi: [90.4026, 23.8915],
};
const KINDS = [
  { type: 'flat', label: 'Family flat', rooms: 3, base: 22000, size: 1100 },
  { type: 'flat', label: 'Small flat', rooms: 2, base: 14000, size: 750 },
  { type: 'room', label: 'Single room', rooms: 1, base: 6500, size: 160 },
  { type: 'sublet', label: 'Sublet room', rooms: 1, base: 8500, size: 200 },
  { type: 'seat', label: 'Shared seat', rooms: 1, base: 3500, size: 90 },
];
const PREMIUM = { Gulshan: 1.9, Banani: 1.7, Bashundhara: 1.3, Dhanmondi: 1.4, Uttara: 1.15, Tongi: 0.6 };
const COLOURS = ['#2f6f62', '#b0573a', '#3d5a80', '#7a5c8e', '#8a6d1d'];

const drawing = (colour) =>
  sharp(Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="640" height="420" fill="#eef1ee"/>
    <path d="M140 210 320 80l180 130v150H140z" fill="${colour}"/><rect x="290" y="260" width="60" height="100" fill="#fff"/>
    <rect x="180" y="240" width="70" height="55" fill="#fff"/><rect x="390" y="240" width="70" height="55" fill="#fff"/></svg>`,
  )).webp({ quality: 70 }).toBuffer();

// Deterministic, so every install shows the same fictional homes.
export function demoListings() {
  let n = 0;
  return Object.entries(CENTRES).flatMap(([area, [lng, lat]]) =>
    KINDS.map((kind, k) => {
      n += 1;
      const exact = [lng + (((n * 37) % 100) - 50) / 6000, lat + (((n * 61) % 100) - 50) / 6000];
      const price = Math.round((kind.base * (PREMIUM[area] ?? 1) * (0.9 + ((n * 13) % 25) / 100)) / 500) * 500;
      return {
        title: `[Demo] ${kind.label} in ${area}`,
        description: 'Fictional listing made to show how NearNest works. This home does not exist.',
        type: kind.type, price, rooms: kind.rooms, sizeSqft: kind.size + ((n * 7) % 9) * 10, area,
        address: 'Fictional demo address', phone: '0000000', isDemo: true,
        exactLocation: { type: 'Point', coordinates: exact },
        publicLocation: { type: 'Point', coordinates: blurPoint(exact) },
        kindIndex: k,
      };
    }),
  );
}

export async function seedDemo() {
  if (await Listing.exists({ isDemo: true })) return 0;
  // Nobody can log in as this user: the value is not a bcrypt hash.
  const owner = await User.findOneAndUpdate(
    { email: 'demo@nearnest.invalid' },
    { $setOnInsert: { name: 'Demo data', passwordHash: crypto.randomBytes(24).toString('hex') } },
    { upsert: true, returnDocument: 'after' },
  );
  const pictures = await Promise.all(COLOURS.map(drawing));
  const rows = demoListings();
  for (const { kindIndex, ...row } of rows) {
    const listing = new Listing({ ...row, owner: owner._id });
    const photo = await Photo.create({ listing: listing._id, data: pictures[kindIndex] });
    listing.photos = [photo._id];
    await listing.save();
  }
  return rows.length;
}
