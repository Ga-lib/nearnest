# Known issues

- See "Honest limits" in the README.
- Price pins overlap when homes are close together; zoom in to separate them.
- Rate limiting by visitor address on Render is not yet checked on the live site.
- The Atlas access list allows Render's Singapore outbound ranges (74.220.52.0/24 and 74.220.60.0/24). Other Render services in that region share them, so the database password is the real protection.
- CI warns that some actions still target Node 20.
