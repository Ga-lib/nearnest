import { z } from 'zod';
import { AREAS, BOUNDS, TYPES } from './constants.js';
import { HttpError } from './http.js';

// Public text must not carry a phone number. Also catches Bengali digits and
// numbers split by spaces, dots or dashes.
export function hasPhoneNumber(text) {
  const latin = text.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
  return /(?:\d[\s().+\-_]*){10,}/.test(latin) || /01[3-9](?:[\s().\-_]*\d){8}/.test(latin);
}

const publicText = (min, max) =>
  z.string().trim().min(min).max(max).refine((s) => !hasPhoneNumber(s), 'Do not put phone numbers in public text');
const id = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
const lng = z.number().min(BOUNDS.west).max(BOUNDS.east);
const lat = z.number().min(BOUNDS.south).max(BOUNDS.north);

export const schemas = {
  id,
  register: z.strictObject({
    name: publicText(2, 60),
    email: z.string().trim().toLowerCase().pipe(z.email().max(120)),
    // bcrypt only reads the first 72 bytes.
    password: z.string().min(8).refine((s) => Buffer.byteLength(s) <= 72, 'Password is too long'),
  }),
  login: z.strictObject({ email: z.string().trim().toLowerCase().max(120), password: z.string().min(1).max(200) }),
  listing: z.strictObject({
    title: publicText(8, 100),
    description: publicText(0, 1500).default(''),
    type: z.enum(TYPES),
    price: z.number().int().min(500).max(1_000_000),
    rooms: z.number().int().min(1).max(20),
    sizeSqft: z.number().int().min(50).max(20_000).nullish(),
    area: z.enum(AREAS),
    address: z.string().trim().min(5).max(200),
    phone: z.string().trim().regex(/^\+?[\d\s-]{7,20}$/, 'Enter a valid phone number'),
    location: z.strictObject({ lat, lng }),
  }),
  enquiry: z.strictObject({ message: z.string().trim().min(5).max(1000), contact: z.string().trim().min(5).max(120) }),
  report: z.strictObject({ reason: z.string().trim().min(5).max(500) }),
};

const num = (schema) => z.preprocess((v) => (v === '' || v === undefined ? undefined : Number(v)), schema.optional());
const blank = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const searchSchema = z
  .object({
    lat: num(z.number().min(-90).max(90)),
    lng: num(z.number().min(-180).max(180)),
    radiusKm: num(z.number().min(0.1).max(50)),
    bbox: blank(
      z.string().transform((value, ctx) => {
        const [west, south, east, north, ...rest] = value.split(',').map(Number);
        const ok =
          rest.length === 0 && [west, south, east, north].every(Number.isFinite) &&
          west >= -180 && east <= 180 && south >= -90 && north <= 90 &&
          west < east && south < north && east - west <= 6 && north - south <= 7;
        if (!ok) {
          ctx.addIssue({ code: 'custom', message: 'bbox must be west,south,east,north' });
          return z.NEVER;
        }
        return { west, south, east, north };
      }),
    ),
    type: blank(z.enum(TYPES)),
    area: blank(z.enum(AREAS)),
    rooms: num(z.number().int().min(1).max(20)),
    minPrice: num(z.number().min(0)),
    maxPrice: num(z.number().min(0)),
    minSize: num(z.number().min(0)),
    maxSize: num(z.number().min(0)),
    sort: blank(z.enum(['distance', 'price_asc', 'price_desc', 'newest'])),
    page: num(z.number().int().min(1).max(500)).transform((v) => v ?? 1),
    limit: num(z.number().int().min(1).max(50)).transform((v) => v ?? 20),
  })
  .refine((q) => (q.lat === undefined) === (q.lng === undefined), 'Send lat and lng together')
  .refine((q) => q.radiusKm === undefined || q.lat !== undefined, 'radiusKm needs lat and lng')
  .refine((q) => q.sort !== 'distance' || q.lat !== undefined, 'Distance sort needs lat and lng');

export function parse(schema, value) {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new HttpError(400, `${issue.path.join('.') || 'input'}: ${issue.message}`);
}
