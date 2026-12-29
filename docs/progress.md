# Progress

## 2026-12-29
- Done: API, front end, 47 tests, CI workflow, benchmark, deploy config.
- Checked locally: tests, build, speed test, phone-width click-through of search, sign-up, listing, photo, save, enquiry, report and admin removal (map tiles were not loadable there).
- Pushed to GitHub. First CI run passed with 44 tests, speed test included. Three config tests were added later (47 in total) and CI passed again on e013658.
- Created the free Render web service (Singapore): https://nearnest-eczc.onrender.com
- Set MONGODB_URI and ADMIN_EMAIL in Render, and allowed Render's Singapore address ranges in Atlas.
- Next: create the `nearnest-app` database user, add DB_PASSWORD and ADMIN_PASSWORD in Render, check the live site, add screenshots and live link.
