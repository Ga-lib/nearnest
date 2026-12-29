import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { User } from './models.js';
import { seedDemo } from './lib/demo.js';
import { storedSecret } from './lib/secret.js';

const config = loadConfig();
await mongoose.connect(config.mongoUri, { dbName: config.dbName });
await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
config.jwtSecret ||= await storedSecret();

// The admin account comes only from the host's secret settings.
if (config.adminEmail && config.adminPassword.length >= 8) {
  await User.updateOne(
    { email: config.adminEmail },
    { $set: { role: 'admin', passwordHash: await bcrypt.hash(config.adminPassword, 10) }, $setOnInsert: { name: 'Admin' } },
    { upsert: true },
  );
}
if (config.seedDemo) await seedDemo();

createApp(config).listen(config.port, () => console.log(`NearNest listening on ${config.port}`));
