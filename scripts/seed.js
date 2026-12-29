import mongoose from 'mongoose';
import { loadConfig } from '../server/config.js';
import { seedDemo } from '../server/lib/demo.js';

const config = loadConfig();
await mongoose.connect(config.mongoUri, { dbName: config.dbName });
console.log(`Added ${await seedDemo()} fictional listings`);
await mongoose.disconnect();
