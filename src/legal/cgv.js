'use strict';

const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { isIP } = require('node:net');
const version = require('./cgv-version.json');

const pdf = readFileSync(join(__dirname, version.filename));
if (createHash('sha256').update(pdf).digest('hex') !== version.sha256) {
  throw new Error('CGV PDF does not match the configured version');
}

const originalPdf = readFileSync(join(__dirname, version.originalFilename));
if (createHash('sha256').update(originalPdf).digest('hex') !== version.originalSha256) {
  throw new Error('Original French CGV PDF does not match the configured version');
}

function acceptanceProof(input, ip, now = new Date()) {
  if (input?.cgvAccepted !== true ||
      input.cgvVersion !== version.version ||
      input.cgvSha256 !== version.sha256) {
    return null;
  }
  if (!isIP(ip || '')) throw new Error('Client IP unavailable');
  return {
    cgvAccepted: true,
    cgvAcceptedAt: now.toISOString(),
    cgvVersion: version.version,
    cgvLanguage: version.language,
    cgvSha256: version.sha256,
    cgvIp: ip,
  };
}

module.exports = { acceptanceProof, pdf, originalPdf, version };
