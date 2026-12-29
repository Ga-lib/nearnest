# Decisions

| Decision | Why |
|---|---|
| Search uses an offset public pin | Exact distances would let someone triangulate the real address |
| `$geoNear` for radius, `$geoWithin` polygon for map view | Both use the 2dsphere index; polygon edges are split so they follow the screen edges |
| "Area" filter means neighbourhood, with a separate size filter | "Area" can mean either, so both are offered |
| Photos in MongoDB, re-encoded with sharp | No extra service or card; strips EXIF |
| Signing key is created by the server and stored in the database unless `JWT_SECRET` is set | One less secret for the host to set up |
| `<db_password>` in `MONGODB_URI` is filled from `DB_PASSWORD` | Only the password has to be typed on the host, with no string editing |
| Admin comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD` | No sign-up path to admin, and the address cannot be registered |
| Database name `nearnest` | Stays separate on a shared cluster |
| One Render service serves API and site | Free, and no cross-origin setup |
| Demo listings cannot receive enquiries | Nobody would read them |
| Plain, calm visual style | Phone-first; map and prices stand out |
