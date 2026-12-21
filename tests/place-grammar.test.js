'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const entries = require('../src/seed/place-grammar.json');
const { seedPlaceGrammar } = require('../src/seed/place-grammar');

test('localized seed covers each of the 22 existing city documents in all six affected locales', () => {
  for (const locale of ['de', 'fr', 'it', 'nl', 'pt', 'ru']) {
    assert.equal(Object.keys(entries[locale].cities).length, 22);
    for (const entry of Object.values(entries[locale].cities)) {
      assert.ok(entry.ville_lieu_prefixe);
      assert.ok(entry.ville_lieu_nom);
    }
  }
  for (const locale of ['de', 'ru']) {
    assert.equal(Object.keys(entries[locale].countries).length, 5);
  }
  const sardinia = Object.values(entries.fr.cities).find(x => x.name === 'Sardaigne');
  assert.equal(sardinia.ville_lieu_prefixe + ' ' + sardinia.ville_lieu_nom, 'en Sardaigne');
  const paris = Object.values(entries.ru.cities).find(x => x.name === 'Париж');
  assert.equal(paris.ville_lieu_nom, 'Париже');
});

test('migration fills only empty fields and keeps published and draft rows separate', async () => {
  const [documentId, entry] = Object.entries(entries.fr.cities)[0];
  const rows = [
    { id: 1, nom_ville: entry.name, ville_lieu_prefixe: 'custom', ville_lieu_nom: null, ville_objet: null, publishedAt: '2026-01-01' },
    { id: 2, nom_ville: entry.name, ville_lieu_prefixe: null, ville_lieu_nom: null, ville_objet: null, publishedAt: null },
    { id: 3, nom_ville: 'changed', ville_lieu_prefixe: null, ville_lieu_nom: null, ville_objet: null },
  ];
  const strapi = {
    log: { info() {}, warn() {} },
    db: { query: uid => ({
      async findMany({ where }) { return uid === 'api::city.city' && where.locale === 'fr' && where.documentId === documentId ? rows : []; },
      async updateMany({ where, data }) {
        const row = rows.find(x => x.id === where.id);
        const [key] = Object.keys(data);
        assert.ok(row[key] === null || row[key] === '');
        Object.assign(row, data);
        return { count: 1 };
      },
    }) },
  };
  const result = await seedPlaceGrammar(strapi);
  assert.equal(result.filled, 5);
  assert.equal(rows[0].ville_lieu_prefixe, 'custom');
  assert.equal(rows[0].publishedAt, '2026-01-01');
  assert.equal(rows[1].publishedAt, null);
  assert.equal(rows[2].ville_lieu_nom, null);
  assert.equal((await seedPlaceGrammar(strapi)).filled, 0);
});
