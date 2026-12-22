// Integration check using a temporary SQLite database and a mocked SMTP transport.
// Run manually: node tests/cgv-integration.cjs (never uses production credentials).
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { randomUUID } = require('node:crypto');
const trustProxy = process.env.TEST_TRUST_PROXY === "true";
const database = `.tmp/cgv-test-${randomUUID()}.db`;
Object.assign(process.env, {
  NODE_ENV: 'test', STRAPI_TELEMETRY_DISABLED: 'true', DATABASE_CLIENT: 'sqlite',
  DATABASE_FILENAME: database, HOST: '127.0.0.1', PORT: '13391',
  APP_KEYS: 'test-key1,test-key2', ADMIN_JWT_SECRET: 'test-admin-secret',
  API_TOKEN_SALT: 'test-api-salt', TRANSFER_TOKEN_SALT: 'test-transfer-salt',
  JWT_SECRET: 'test-jwt-secret', ENCRYPTION_KEY: 'test-encryption-key',
  SMTP_USER: 'test@example.invalid', CGV_TRUST_PROXY: String(trustProxy), CGV_PROXY_MAX_IPS_COUNT: '1',
});
const messages = [];
const nodemailer = require('nodemailer');
const createTransport = nodemailer.createTransport.bind(nodemailer);
nodemailer.createTransport = () => ({ sendMail: async (message) => { messages.push(message); if (message.to.address === 'failed@example.invalid') throw Object.assign(new Error('Mock failure'), { code: 'ETEST' }); return { messageId: 'test-mail' }; } });
const { version } = require('../src/legal/cgv');
const { createStrapi } = require('@strapi/strapi');
(async () => {
  let app;
  try {
    app = await createStrapi().load();
    const publicRole = await app.db.query('plugin::users-permissions.role').findOne({ where: { type: 'public' } });
    await app.db.query('plugin::users-permissions.permission').create({ data: { action: 'api::message.message.create', role: publicRole.id } });
    await app.start();
    const payload = {
      prenom: 'Test Customer', telephone: '+33123456789', email: 'customer@example.invalid',
      date_depart: '2027-01-02', heure_prise_en_charge: '14:30', lieu_arrivee: 'CDG Terminal 2E',
      lieu_destination: 'Four Seasons George V, Paris', numero_train_vol: 'AF007',
      nombre_passagers: 2, nombre_bagages: 3, type_service: 'Airport transfer', modele_vehicule: 'Saloon', details: 'Test only <script> & "quote"',
    };
    const send = async (data) => fetch('http://127.0.0.1:13391/api/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.1, 203.0.113.123' },
      body: JSON.stringify({ data })
    });
    let r = await send(payload);
    assert.equal(r.status, 400, await r.text());
    r = await send({ ...payload, cgvAccepted: true, cgvVersion: 'V2', cgvSha256: version.sha256 });
    assert.equal(r.status, 400, await r.text());
    assert.equal(messages.length, 0);
    for (const invalidService of ['Limousine service', '', null, ['Airport transfer']]) {
      r = await send({ ...payload, type_service: invalidService, cgvAccepted: true, cgvVersion: version.version, cgvSha256: version.sha256 });
      assert.equal(r.status, 400, await r.text());
    }
    assert.equal(messages.length, 0);
    const ok = { cgvAccepted: true, cgvVersion: version.version, cgvSha256: version.sha256 };
    for (const invalid of [{ heure_prise_en_charge: '' }, { heure_prise_en_charge: '25:00' }, { heure_prise_en_charge: null },
      { numero_train_vol: '' }, { numero_train_vol: '   ' }, { lieu_destination: '' }, { nombre_bagages: -1 }, { nombre_bagages: 'two' }]) {
      r = await send({ ...payload, ...ok, ...invalid });
      assert.equal(r.status, 400, JSON.stringify(invalid) + ' ' + await r.text());
    }
    assert.equal(messages.length, 0);
    r = await send({ ...payload, cgvAccepted: true, cgvVersion: version.version, cgvSha256: version.sha256, cgvIp: '203.0.113.222', cgvAcceptedAt: '2020-01-01T00:00:00Z' });
    const data = await r.json();
    assert.equal(r.status, 201, JSON.stringify(data));
    assert.deepEqual(Object.keys(data.data), ['documentId']);
    const rows = await app.db.query('api::message.message').findMany({ where: { documentId: data.data.documentId } });
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.equal(row.type_service, payload.type_service);
      assert.equal(row.cgvAccepted, true);
      assert.equal(row.cgvVersion, version.version);
      assert.equal(row.cgvSha256, version.sha256);
      assert.notEqual(row.cgvIp, '203.0.113.222');
      assert.notEqual(row.cgvIp, '198.51.100.1');
      if (trustProxy) assert.equal(row.cgvIp, '203.0.113.123');
      else assert.ok(row.cgvIp === '127.0.0.1' || row.cgvIp === '::ffff:127.0.0.1');
      assert.ok(Math.abs(Date.now() - new Date(row.cgvAcceptedAt).getTime()) < 60000);
      assert.equal(row.confirmationEmailStatus, 'sent');
    }
    assert.equal(messages.length, 2, 'one staff notification and one customer receipt');
    await app.documents('api::message.message').publish({ documentId: data.data.documentId });
    assert.equal(messages.length, 2, 'republishing must not send duplicate emails');
    assert.equal(messages[0].to, 'contact@nls.cab');
    assert.equal(messages[1].to.address, payload.email);
    assert.match(messages[0].text, /Service: Airport transfer/);
    assert.match(messages[1].text, /Service: Airport transfer/);
    assert.match(messages[1].html, /Service: Airport transfer/);
    assert.match(messages[1].text, /not a confirmed booking/);
    for (const line of ['Pick-up time: 14:30', 'Pick-up location: CDG Terminal 2E', 'Destination: Four Seasons George V, Paris',
      'Flight / train number: AF007', 'Luggage: 3']) {
      assert.ok(messages[0].text.includes(line), 'staff email: ' + line);
      assert.ok(messages[1].text.includes(line), 'customer email: ' + line);
    }
    const order = ['Full name', 'Phone', 'Email', 'Service', 'Pick-up date', 'Pick-up time', 'Pick-up location',
      'Destination', 'Flight / train number', 'Passengers', 'Luggage', 'Vehicle', 'Additional details'];
    const positions = order.map((label) => messages[0].text.indexOf(label + ':'));
    assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'fields follow the form order');
    assert.ok(!messages[0].html, 'staff notification is unchanged');
    assert.match(messages[1].html, /src="cid:no-limit-booking-logo@nls.cab"/);
    assert.match(messages[1].html, /Test only &lt;script&gt; &amp; &quot;quote&quot;/);
    assert.ok(!messages[1].html.includes('<script>'));
    const logo = messages[1].attachments.find(a => a.cid === 'no-limit-booking-logo@nls.cab');
    assert.equal(logo.cid, 'no-limit-booking-logo@nls.cab');
    assert.equal(logo.contentType, 'image/png');
    assert.equal(logo.contentDisposition, 'inline');
    assert.equal(logo.content.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const mime = (await createTransport({ streamTransport: true, buffer: true }).sendMail(messages[1])).message.toString();
    assert.match(mime, /Content-ID: <no-limit-booking-logo@nls.cab>/i);
    assert.match(mime, /Content-Type: multipart\/related/i);
    assert.match(mime, /Content-Type: application\/pdf/i);
    assert.equal(createHash('sha256').update(messages[1].attachments.find(a => a.filename === version.filename).content).digest('hex'), version.sha256);
    assert.equal(createHash('sha256').update(messages[1].attachments.find(a => a.filename === version.originalFilename).content).digest('hex'), version.originalSha256);
    assert.equal(messages[1].attachments.filter(a => a.contentType === 'application/pdf').length, 2);
    assert.match(messages[1].text, /original French document and English translation/);
    assert.match(messages[1].text, /updated on 22 December 2026/);
    r = await send({ ...payload, email: 'not-an-email', cgvAccepted: true, cgvVersion: version.version, cgvSha256: version.sha256 });
    assert.equal(r.status, 400, await r.text());
    assert.equal(messages.length, 2);
    r = await send({ ...payload, email: 'failed@example.invalid', cgvAccepted: true, cgvVersion: version.version, cgvSha256: version.sha256 });
    const failedBooking = await r.json();
    assert.equal(r.status, 201);
    const failedRows = await app.db.query('api::message.message').findMany({ where: { documentId: failedBooking.data.documentId } });
    assert.equal(failedRows.length, 2);
    assert.ok(failedRows.every(row => row.confirmationEmailStatus === 'failed' && !row.confirmationEmailSentAt));
    assert.equal(messages.length, 4);
    // A previous frontend version can still submit bookings while deploying.
    const { type_service: service, ...legacyPayload } = payload;
    r = await send({ ...legacyPayload, cgvAccepted: true, cgvVersion: version.version, cgvSha256: version.sha256 });
    assert.equal(r.status, 201, await r.text());
    assert.match(messages[5].text, /Service: Not specified/);
    for (const value of ['Hourly chauffeur service', 'Private chauffeur', 'Wedding chauffeur']) {
      r = await send({ ...payload, numero_train_vol: '', lieu_destination: '', type_service: value, cgvAccepted: true, cgvVersion: version.version, cgvSha256: version.sha256 });
      const saved = await r.json();
      assert.equal(r.status, 201, JSON.stringify(saved));
      const savedRows = await app.db.query('api::message.message').findMany({ where: { documentId: saved.data.documentId } });
      assert.ok(savedRows.every(row => row.type_service === value));
      assert.ok(messages.at(-1).text.includes('Service: ' + value));
      assert.ok(messages.at(-1).html.includes('Service: ' + value));
      assert.ok(messages.at(-1).text.includes('Flight / train number: Not specified'));
    }
    // The receipt follows the site language; an unknown language falls back to English.
    r = await send({ ...payload, ...ok, locale: 'fr' });
    assert.equal(r.status, 201, await r.text());
    assert.equal(messages.at(-1).subject, 'Votre demande de réservation - No Limit Chauffeur');
    assert.match(messages.at(-1).text, /Bonjour Test Customer/);
    assert.match(messages.at(-1).text, /mise à jour le 22 décembre 2026/);
    assert.match(messages.at(-1).html, /<html lang="fr">/);
    assert.match(messages.at(-2).text, /Website language: fr/);
    r = await send({ ...payload, ...ok, locale: '<b>xx</b>' });
    assert.equal(r.status, 201, await r.text());
    assert.match(messages.at(-1).text, /Dear Test Customer/);
    assert.match(messages.at(-2).text, /Website language: Not specified/);
    r = await fetch('http://127.0.0.1:13391/api/messages');
    assert.ok(r.status >= 400, 'public read must not expose any data');
    console.log('Strapi integration OK: strict acceptance, server proof, correct private data and PDF, service validation and mocked emails.');
  } finally {
    if (app) await app.destroy();
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(database + suffix, { force: true });
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
