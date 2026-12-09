const assert = require('node:assert/strict');
const { test } = require('node:test');
const { acceptanceProof, pdf, version } = require('../src/legal/cgv');
const { createHash } = require('node:crypto');

const accepted = { cgvAccepted: true, cgvVersion: version.version, cgvSha256: version.sha256 };
test('acceptance requires strict true and exact current version and document hash', () => {
  for (const input of [{}, { ...accepted, cgvAccepted: false }, { ...accepted, cgvAccepted: 'true' },
    { ...accepted, cgvVersion: 'V2' }, { ...accepted, cgvSha256: 'wrong' }]) {
    assert.equal(acceptanceProof(input, '203.0.113.1'), null);
  }
  assert.throws(() => acceptanceProof(accepted, 'not-an-ip'));
});
test('proof uses server time and IP, not user-provided evidence', () => {
  const now = new Date('2026-12-09T12:34:56.000Z');
  const proof = acceptanceProof({ ...accepted, cgvIp: 'fake', cgvAcceptedAt: 'fake', cgvLanguage: 'fr' }, '2001:db8::1', now);
  assert.deepEqual(proof, { ...accepted, cgvAcceptedAt: now.toISOString(), cgvIp: '2001:db8::1', cgvLanguage: 'en' });
  assert.equal(createHash('sha256').update(pdf).digest('hex'), version.sha256);
});

test('previous revision is archived and cannot be accepted as the current PDF', () => {
  const prior = require('../src/legal/archive/V3-2026-12-09/cgv-version.json');
  const oldPdf = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/legal/archive/V3-2026-12-09', prior.filename));
  assert.equal(createHash('sha256').update(oldPdf).digest('hex'), prior.sha256);
  assert.notEqual(prior.sha256, version.sha256);
  assert.equal(acceptanceProof({ cgvAccepted: true, cgvVersion: prior.version, cgvSha256: prior.sha256 }, '203.0.113.1'), null);
});
