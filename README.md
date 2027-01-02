# NearNest

Find rooms and flats for rent in Dhaka on a map. React, Leaflet and OpenStreetMap in front; Express and MongoDB geo queries behind.

**Live link:** https://nearnest-eczc.onrender.com (free hosting: the first visit after a quiet spell can be slow)

[![CI](https://github.com/Ga-lib/nearnest/actions/workflows/ci.yml/badge.svg)](https://github.com/Ga-lib/nearnest/actions/workflows/ci.yml)

> All seeded listings are fictional and marked "Demo". This is a portfolio project, not a real rental service.

## Screenshots

Taken from a local copy with the demo listings, 500 px wide.

| Map and list | Drop a pin, 3 km | Listing |
|---|---|---|
| ![Map and list of homes](docs/screenshots/home.jpg) | ![Homes within 3 km of a dropped pin](docs/screenshots/pin-search.jpg) | ![Listing page with an approximate circle](docs/screenshots/listing.jpg) |

## Features

- Map and list show the same results; tap a price pin or station dot to highlight its row
- "Near me", drop-a-pin, a distance slider and "Search this area"
- Filters for price, rooms, type, neighbourhood and size; sort by distance, price or date
- Accounts, own listings with a map pin, compressed photos, saved homes, enquiries
- Reports, and an admin who can remove a listing

## How it works

```mermaid
flowchart LR
  B[Phone browser<br/>React + Leaflet] -->|map tiles| O[OpenStreetMap]
  B -->|/api and the React build| R[One Render web service<br/>Express]
  R -->|$geoNear and $geoWithin<br/>2dsphere index| M[(MongoDB)]
```

- Each listing stores two points. The **exact** pin, address and phone go only to the owner and admin. The **public** pin is moved 80 to 200 m once, and all search and distances use it, so repeated searches cannot locate the real home.
- Public responses are built from an allow-list of fields.
- Uploads are re-encoded to WebP (max 1280 px), which removes EXIF data such as GPS position.

## Run it

Needs Node 22+ and MongoDB.

```bash
cp .env.example .env      # then edit it (JWT_SECRET may be left out)
npm ci && npm run build
node --env-file=.env server/index.js
npm test                  # needs MongoDB on 127.0.0.1:27017
npm run bench             # 10,000 sample listings in a throwaway database
```

## Tests

47 tests cover distances and the radius edge, map-view edges (about 5 m each side), pagination, who may edit or delete, private fields, photo checks, admin removal and rate limiting. GitHub Actions runs them on every push.

## Query speed

10,000 sample listings, 100 timed runs each, MongoDB 8.0.40 on a 2-CPU arm64 development container, database on the same machine.

| Query | Index | Matches | Documents read | Median ms | p95 ms |
|---|---|---|---|---|---|
| Within 1 km | yes | 112 | 162 | 1.47 | 3.39 |
| Within 1 km | no | 112 | 10000 | 11.71 | 12.98 |
| Within 3 km, price up to 15,000 | yes | 324 | 438 | 4.54 | 5.75 |
| Within 3 km, price up to 15,000 | no | 324 | 10000 | 9.00 | 9.72 |
| Map view (about 2 x 2 km) | yes | 142 | 244 | 1.87 | 3.93 |
| Map view (about 2 x 2 km) | no | 142 | 10000 | 12.66 | 13.74 |
| "Near me" request, 3 km, nearest 20 with total | yes | 20 shown | - | 6.13 | 6.69 |

"Near me" uses `$geoNear`, which does not run at all without a geo index, so it has no "without" row. These times exclude the network; the free hosted site will be slower. The speed test also runs in CI: the first run, on a 4-CPU x64 machine, measured a median of 1.50 ms with the index and 10.63 ms without it for the 1 km search.

## Honest limits

- No email or phone verification, so accounts and listings can be fake.
- No password reset.
- Checked on the live site: search, filters, drop-a-pin, a listing page and the not-found page. Checked only locally: "Near me", sign-up, log-in, saving, adding and editing a listing, photo uploads, enquiries, reporting and admin removal.
- A private address typed into the title or description is not detected. Phone numbers usually are, but words or tricks can get past the check.
- The public pin is offset, not anonymous: it still shows the neighbourhood.
- Photos are stored in MongoDB, which suits a demo, not a large site (the free cluster is 512 MB).
- Rate limits are kept in memory and reset when the server restarts.
- Log-in tokens are kept in the browser's local storage and last 7 days; logging out does not revoke them.
- Map tiles come from OpenStreetMap's free public server, which is for light use only.
- The free Render service sleeps when idle, so the first visit is slow.

## Licence

[MIT](LICENSE)
