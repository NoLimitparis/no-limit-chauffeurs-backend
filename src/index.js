'use strict';

const { seedVehiclePages } = require('./seed/vehicle-pages');
const { seedPlaceGrammar } = require('./seed/place-grammar');

module.exports = {
  register(/*{ strapi }*/) {},

  async bootstrap({ strapi }) {
    // Fill only empty localized grammar fields, without publishing any drafts.
    try {
      await seedPlaceGrammar(strapi);
    } catch (error) {
      strapi.log.error('Place grammar seed failed: ' + error.message);
    }

    // Fills the new vehicle page fields once; never blocks the start-up.
    try {
      await seedVehiclePages(strapi);
    } catch (error) {
      strapi.log.error('Vehicle pages seed failed: ' + error.message);
    }
  },
};
