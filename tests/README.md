# Booking acceptance tests

`node --test tests/cgv-booking.test.cjs` validates the acceptance predicate and the exact PDF hash.
`node tests/cgv-integration.cjs` starts Strapi 5 with a fresh temporary SQLite database, enables the public create permission in that database only, mocks Nodemailer, submits valid and invalid HTTP requests and verifies both stored records, the receipt attachment and private output. No real mail is sent.
