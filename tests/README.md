# Booking acceptance tests

`node --test tests/cgv-booking.test.cjs` validates the acceptance predicate and the exact PDF hash.
`node tests/cgv-integration.cjs` starts Strapi 5 with a fresh temporary SQLite database, enables the public create permission in that database only, mocks Nodemailer, submits valid and invalid HTTP requests and verifies both stored records, the receipt attachment and private output. No real mail is sent.

`node tests/vehicle-pages-integration.cjs` checks the vehicle page fields and the one-time seed of their content (`src/seed/vehicle-pages.js`), which never overwrites a field already filled in the admin.
