import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const point = new Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }, // [longitude, latitude]
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    favourites: [{ type: Schema.Types.ObjectId, ref: 'Listing' }],
  },
  { timestamps: true },
);

const listingSchema = new Schema(
  {
    owner: { ...ref('User'), index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    type: { type: String, required: true },
    price: { type: Number, required: true },
    rooms: { type: Number, required: true },
    sizeSqft: { type: Number },
    area: { type: String, required: true },
    // Private: only the owner and admins ever receive these three.
    address: { type: String, required: true },
    phone: { type: String, required: true },
    exactLocation: { type: point, required: true },
    // Public: an offset copy of the pin. All search runs on this field.
    publicLocation: { type: point, required: true },
    photos: [{ type: Schema.Types.ObjectId, ref: 'Photo' }],
    status: { type: String, enum: ['active', 'removed'], default: 'active' },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);
listingSchema.index({ publicLocation: '2dsphere', status: 1, type: 1, price: 1 }, { name: 'geo_search' });
listingSchema.index({ status: 1, price: 1 });

const photoSchema = new Schema({ listing: { ...ref('Listing'), index: true }, data: { type: Buffer, required: true } });

const enquirySchema = new Schema(
  {
    listing: ref('Listing'),
    owner: { ...ref('User'), index: true },
    sender: ref('User'),
    message: { type: String, required: true },
    contact: { type: String, required: true },
  },
  { timestamps: true },
);

const reportSchema = new Schema(
  {
    listing: ref('Listing'),
    reporter: ref('User'),
    reason: { type: String, required: true },
    status: { type: String, enum: ['open', 'dismissed', 'actioned'], default: 'open', index: true },
  },
  { timestamps: true },
);
reportSchema.index({ listing: 1, reporter: 1 }, { unique: true });

export const User = model('User', userSchema);
export const Listing = model('Listing', listingSchema);
export const Photo = model('Photo', photoSchema);
export const Enquiry = model('Enquiry', enquirySchema);
export const Report = model('Report', reportSchema);
