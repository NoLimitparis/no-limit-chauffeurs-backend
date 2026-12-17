// Integration check of the vehicle page fields and their one-time seed,
// on a temporary SQLite database. Run manually: node tests/vehicle-pages-integration.cjs
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const database = `.tmp/vehicle-test-${randomUUID()}.db`;
Object.assign(process.env, {
  NODE_ENV: 'test', STRAPI_TELEMETRY_DISABLED: 'true', DATABASE_CLIENT: 'sqlite',
  DATABASE_FILENAME: database, HOST: '127.0.0.1', PORT: '13392',
  APP_KEYS: 'test-key1,test-key2', ADMIN_JWT_SECRET: 'test-admin-secret',
  API_TOKEN_SALT: 'test-api-salt', TRANSFER_TOKEN_SALT: 'test-transfer-salt',
  JWT_SECRET: 'test-jwt-secret', ENCRYPTION_KEY: 'test-encryption-key',
});
const { createStrapi } = require('@strapi/strapi');
const { seedVehiclePages } = require('../src/seed/vehicle-pages');
const UID = 'api::vehicle.vehicle';
(async () => {
  let app;
  try {
    app = await createStrapi().load();
    const file = await app.db.query('plugin::upload.file').create({ data: {
      name: 'car.avif', hash: 'car', ext: '.avif', mime: 'image/avif', size: 1, url: '/uploads/car.avif', provider: 'local',
    } });
    const base = { description_vehicule: 'Test', nombre_places: 3, nombre_bagages: 2, prix_transfert_aeroport: 1,
      prix_transfert_ville: 1, prix_voiture_disposition: 1, image_vehicule: file.id };
    const fleet = [['Mercedes-Benz', 'S Class'], ['Mercedes-Maybach', 'S Class'], [null, 'Range Rover'],
      ['Mercedes-Benz', 'Bus Sprinter'], ['Tesla', 'Model X']];
    for (const [marque_vehicule, modele_vehicule] of fleet) {
      await app.documents(UID).create({ locale: 'en', status: 'published', data: { ...base, marque_vehicule, modele_vehicule } });
    }
    // An edit made in the admin must never be overwritten.
    const sClass = (await app.documents(UID).findMany({ locale: 'en', filters: { modele_vehicule: 'S Class', marque_vehicule: 'Mercedes-Benz' } }))[0];
    await app.documents(UID).update({ documentId: sClass.documentId, locale: 'en', data: { accroche: 'Edited by Yann' } });
    await app.documents(UID).publish({ documentId: sClass.documentId, locale: 'en' });

    await app.store({ type: 'plugin', name: 'no-limit' }).delete({ key: 'vehicle-pages-seed-v1' });
    await seedVehiclePages(app);

    const published = await app.documents(UID).findMany({ locale: 'en', status: 'published', populate: ['ideal_pour', 'equipements', 'galerie'] });
    const by = (slug) => published.find((v) => v.slug === slug);
    assert.equal(published.length, 5);
    assert.equal(by('mercedes-s-class').accroche, 'Edited by Yann');
    assert.equal(by('mercedes-s-class').categorie, 'First-class sedan');
    assert.equal(by('mercedes-s-class').grille_tarifaire, 's-class');
    assert.equal(by('mercedes-maybach').equipements.length, 5);
    assert.equal(by('range-rover').ideal_pour[1].texte, 'Ski resorts in the Alps');
    assert.equal(by('mercedes-sprinter').grille_tarifaire, null);
    assert.equal(by('mercedes-sprinter').nom_affiche, 'Mercedes-Benz Sprinter');
    assert.match(by('mercedes-maybach').meta_title, /Mercedes-Maybach S-Class with Chauffeur in Paris/);
    assert.ok(!published.find((v) => v.modele_vehicule === 'Model X').slug, 'unknown vehicles are left untouched');

    // Runs once only: a later edit is not overwritten on the next start.
    await app.documents(UID).update({ documentId: by('range-rover').documentId, locale: 'en', data: { categorie: '' } });
    await seedVehiclePages(app);
    const rr = await app.documents(UID).findOne({ documentId: by('range-rover').documentId, locale: 'en', status: 'draft' });
    assert.equal(rr.categorie, '');
    console.log('Vehicle pages OK: new fields, one-time seed of published vehicles, admin edits preserved.');
  } finally {
    if (app) await app.destroy();
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(database + suffix, { force: true });
  }
})().catch((err) => { console.error(err); process.exitCode = 1; });
