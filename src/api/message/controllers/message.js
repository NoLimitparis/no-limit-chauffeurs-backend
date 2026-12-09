'use strict';

const { createCoreController } = require('@strapi/strapi').factories;
const { acceptanceProof } = require('../../../legal/cgv');

const uid = 'api::message.message';
const fields = [
  'prenom', 'telephone', 'email', 'date_depart', 'lieu_arrivee',
  'numero_train_vol', 'nombre_passagers', 'type_service', 'modele_vehicule', 'details',
];

module.exports = createCoreController(uid, ({ strapi }) => ({
  async create(ctx) {
    const input = ctx.request.body?.data;
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return ctx.badRequest('Missing booking request data');
    }

    // Only the server determines the timestamp and network address. A stale
    // browser must accept the currently deployed PDF explicitly.
    let proof;
    try {
      proof = acceptanceProof(input, ctx.request.ip);
    } catch {
      return ctx.badRequest('Unable to verify the client network address');
    }
    if (!proof) return ctx.badRequest('Acceptance of the current terms of sale is required');

    // Keep requests from older clients compatible during the rollout, while
    // rejecting any supplied value outside the four supported services.
    if (Object.hasOwn(input, 'type_service') &&
        !strapi.contentType(uid).attributes.type_service.enum.includes(input.type_service)) {
      return ctx.badRequest('Invalid booking service');
    }

    // Never pass client-supplied evidence fields (or arbitrary model fields) to Strapi.
    const booking = Object.fromEntries(fields.filter((key) => Object.hasOwn(input, key))
      .map((key) => [key, input[key]]));
    await this.validateInput(booking, ctx);
    const sanitized = await this.sanitizeInput(booking, ctx);
    // Draft validation alone in Strapi 5 may not reject an invalid email or
    // missing required field until publication. Validate before any database
    // write or lifecycle can occur.
    const data = await strapi.entityValidator.validateEntityCreation(
      strapi.contentType(uid), { ...sanitized, ...proof }, { isDraft: false }
    );
    const result = await strapi.documents(uid).create({
      data,
      status: 'published',
    });

    ctx.status = 201;
    // The form needs only an acknowledgement. Do not return IP or booking PII.
    ctx.body = { data: { documentId: result.documentId } };
  },
}));
