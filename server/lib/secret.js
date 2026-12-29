import crypto from 'node:crypto';
import mongoose from 'mongoose';

// One signing key per database, so log-ins survive restarts without the host
// having to set JWT_SECRET. The first server to start creates it.
export async function storedSecret() {
  const doc = await mongoose.connection.db.collection('settings').findOneAndUpdate(
    { _id: 'jwt' },
    { $setOnInsert: { value: crypto.randomBytes(48).toString('hex') } },
    { upsert: true, returnDocument: 'after' },
  );
  return doc.value;
}
