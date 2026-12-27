const assert = require('node:assert/strict');
const { test } = require('node:test');
const { customerReceipt, receiptLanguage } = require('../src/api/message/emails/customer-receipt');
const texts = require('../src/api/message/emails/customer-receipt.json');
const { version } = require('../src/legal/cgv');

const booking = {
  prenom: 'Ana $& Li', telephone: '+33612345678', email: 'client@example.invalid', type_service: 'Airport transfer',
  date_depart: '2027-01-02', heure_prise_en_charge: '14:30:00.000', lieu_arrivee: 'CDG', lieu_destination: '',
  nombre_passagers: 2, nombre_bagages: 0, modele_vehicule: 'Sprinter', cgvVersion: version.version,
  cgvAcceptedAt: '2026-12-22T08:00:00.000Z',
};

test('every site language has the complete receipt', () => {
  assert.deepEqual(Object.keys(texts).sort(), ['ar', 'de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'nl', 'pt', 'ru', 'tr', 'zh']);
  const keys = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v).map((x) => `${k}.${x}`) : [k]));
  for (const [language, text] of Object.entries(texts)) {
    assert.deepEqual(keys(text), keys(texts.en), language);
    const receipt = customerReceipt({ ...booking, langue: language });
    assert.equal(receipt.language, language);
    assert.ok(receipt.text.includes('Ana $& Li'), language);
    assert.ok(receipt.text.includes('14:30') && !receipt.text.includes('14:30:00'), language);
    assert.ok(receipt.text.includes(text.notSpecified), language);
    assert.ok(!/undefined|\{|\}/.test(receipt.text), language);
    // The date of the terms always comes from the version actually attached.
    const date = new Intl.DateTimeFormat(text.dateLocale, { dateStyle: 'long', timeZone: 'UTC' })
      .format(new Date(`${version.effectiveDate}T00:00:00Z`));
    assert.ok(receipt.text.includes(date), language);
  }
});

test('Arabic values are isolated so that phone numbers keep their order', () => {
  const { text } = customerReceipt({ ...booking, langue: 'ar' });
  assert.ok(text.includes('\u2068+33612345678\u2069'));
  assert.ok(!customerReceipt({ ...booking, langue: 'fr' }).text.includes('\u2068'));
});

test('Indian English and unknown languages receive the English receipt', () => {
  assert.equal(receiptLanguage('en-in'), 'en');
  for (const locale of [undefined, null, '', 'xx', 'constructor', ['fr']]) assert.equal(receiptLanguage(locale), null);
  assert.equal(customerReceipt(booking).language, 'en');
  assert.match(customerReceipt({ ...booking, langue: 'en-in' }).text, /^Dear Ana/);
});
