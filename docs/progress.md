# Progress

## 2026-12-29
- Done: API, front end, 47 tests, CI workflow, benchmark, deploy config.
- Checked locally: tests, build, speed test, phone-width click-through of search, sign-up, listing, photo, save, enquiry, report and admin removal (map tiles were not loadable there).
- Pushed to GitHub. First CI run passed with 44 tests, speed test included. Three config tests were added later (47 in total) and CI passed again on e013658.
- Created the free Render web service (Singapore): https://nearnest-eczc.onrender.com
- Set MONGODB_URI and ADMIN_EMAIL in Render, and allowed Render's Singapore address ranges in Atlas.
- Database user added and the service deployed. Live: https://nearnest-eczc.onrender.com
- Checked on the live site at 500 px wide: map tiles, 70 demo homes, drop-a-pin with the 3 km circle, "Search this area", listing page, combined filters through the API, page-size limit, and no address or phone in the public listing response.
- Checked on the live site as admin: log-in, saving a home, adding and editing a listing, address and phone missing from its public response, reporting, admin removal (public request then gave "not found") and deletion. The test listing was deleted.
- Not checked on the live site: "Near me", sign-up, photo upload, enquiries, rate limiting by visitor address.
