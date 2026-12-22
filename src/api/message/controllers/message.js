'use strict';

const { createCoreController } = require('@strapi/strapi').factories;
const { acceptanceProof } = require('../../../legal/cgv');
const { receiptLanguage } = require('../emails/customer-receipt');

const uid = 'api::message.message';
const fields = [
  'prenom', 'telephone', 'email', 'type_service', 'date_depart', 'heure_prise_en_charge',
  'lieu_arrivee', 'lieu_destination', 'numero_train_vol', 'nombre_passagers', 'nombre_bagages',
  'modele_vehicule', 'details',
];
// Airport and train-station transfers are booked under "Airport transfer":
// the chauffeur needs the flight or train number and the destination.
const transferServices = ['Airport transfer'];
const filled = (value) => typeof value === 'string' && value.trim() !== '';
const timePattern = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?$/;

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

    // The pick-up time is required from the current form. Requests from an
    // older cached form (without the field at all) stay accepted during rollout.
    if (Object.hasOwn(input, 'heure_prise_en_charge')) {
      if (typeof input.heure_prise_en_charge !== 'string' || !timePattern.test(input.heure_prise_en_charge)) {
        return ctx.badRequest('A valid pick-up time is required');
      }
      if (input.heure_prise_en_charge.length === 5) input.heure_prise_en_charge += ':00.000';
    }
    if (transferServices.includes(input.type_service)) {
      if (!filled(input.numero_train_vol)) {
        return ctx.badRequest('A flight or train number is required for transfers');
      }
      if (Object.hasOwn(input, 'lieu_destination') && !filled(input.lieu_destination)) {
        return ctx.badRequest('A destination is required for transfers');
      }
    }
    if (Object.hasOwn(input, 'nombre_bagages') && input.nombre_bagages !== null &&
        !(Number.isInteger(input.nombre_bagages) && input.nombre_bagages >= 0 && input.nombre_bagages <= 30)) {
      return ctx.badRequest('Invalid number of luggage');
    }

    // Never pass client-supplied evidence fields (or arbitrary model fields) to Strapi.
    const booking = Object.fromEntries(fields.filter((key) => Object.hasOwn(input, key))
      .map((key) => [key, input[key]]));
    // Site language, for the acknowledgement e-mail. An unknown one never blocks a booking.
    if (receiptLanguage(input.locale)) booking.langue = input.locale;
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
