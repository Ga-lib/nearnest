// Times the search queries on 10,000 sample listings, with and without the index.
// Uses its own database (nearnest_bench) and drops it afterwards.
import os from 'node:os';
import mongoose from 'mongoose';
import { boxPolygon } from '../server/lib/geo.js';
import { buildPipeline } from '../server/lib/search.js';
import { Listing } from '../server/models.js';

const COUNT = 10_000;
const RUNS = 100;
const uri = process.env.BENCH_MONGODB_URI || 'mongodb://127.0.0.1:27017';

let seed = 42;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

await mongoose.connect(uri, { dbName: 'nearnest_bench' });
await mongoose.connection.db.dropDatabase();
const owner = new mongoose.Types.ObjectId();
const rows = Array.from({ length: COUNT }, () => {
  const at = { type: 'Point', coordinates: [90.33 + random() * 0.13, 23.7 + random() * 0.2] };
  return {
    owner, title: 'Sample listing', type: ['flat', 'room', 'sublet', 'seat'][Math.floor(random() * 4)],
    price: 3000 + Math.floor(random() * 80) * 500, rooms: 1 + Math.floor(random() * 4), area: 'Other',
    address: 'sample', phone: '0000000', exactLocation: at, publicLocation: at, status: 'active',
  };
});
await Listing.collection.insertMany(rows);
await Listing.syncIndexes();

const centre = [90.3742, 23.7461];
const queries = {
  'Within 1 km': { status: 'active', publicLocation: { $geoWithin: { $centerSphere: [centre, 1 / 6378.1] } } },
  'Within 3 km, price up to 15,000': {
    status: 'active', price: { $lte: 15000 }, publicLocation: { $geoWithin: { $centerSphere: [centre, 3 / 6378.1] } },
  },
  'Map view (about 2 x 2 km)': {
    status: 'active', publicLocation: { $geoWithin: { $geometry: boxPolygon({ west: 90.365, south: 23.737, east: 90.385, north: 23.755 }) } },
  },
};

async function time(run) {
  for (let i = 0; i < 5; i += 1) await run(); // warm up
  const ms = [];
  for (let i = 0; i < RUNS; i += 1) {
    const start = process.hrtime.bigint();
    await run();
    ms.push(Number(process.hrtime.bigint() - start) / 1e6);
  }
  ms.sort((a, b) => a - b);
  return { median: ms[Math.floor(RUNS * 0.5)].toFixed(2), p95: ms[Math.floor(RUNS * 0.95)].toFixed(2) };
}

const version = (await mongoose.connection.db.admin().serverInfo()).version;
console.log(`${COUNT} listings, ${RUNS} timed runs each, MongoDB ${version}, ${os.cpus().length} CPUs, ${process.arch}\n`);
console.log('| Query | Index | Matches | Documents read | Median ms | p95 ms |\n|---|---|---|---|---|---|');
for (const [name, filter] of Object.entries(queries)) {
  for (const [label, hint] of [['yes', 'geo_search'], ['no', { $natural: 1 }]]) {
    const run = () => Listing.collection.find(filter).hint(hint).toArray();
    const stats = (await Listing.collection.find(filter).hint(hint).explain('executionStats')).executionStats;
    const t = await time(run);
    console.log(`| ${name} | ${label} | ${stats.nReturned} | ${stats.totalDocsExamined} | ${t.median} | ${t.p95} |`);
  }
}

const near = buildPipeline({ lat: centre[1], lng: centre[0], radiusKm: 3, page: 1, limit: 20 });
const t = await time(() => Listing.aggregate(near));
console.log(`| App "near me" request, 3 km, nearest 20 with total | yes | 20 shown | - | ${t.median} | ${t.p95} |`);
await Listing.collection.dropIndex('geo_search');
const failure = await Listing.aggregate(near).then(() => 'it ran', (e) => e.message);
console.log(`\n"Near me" with the geo index dropped: ${failure.split('\n')[0]}`);

await mongoose.connection.db.dropDatabase();
await mongoose.disconnect();
