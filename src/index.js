'use strict';

const { seedVehiclePages } = require('./seed/vehicle-pages');

module.exports = {
  register(/*{ strapi }*/) {},

  async bootstrap({ strapi }) {
    // Fills the new vehicle page fields once; never blocks the start-up.
    try {
      await seedVehiclePages(strapi);
    } catch (error) {
      strapi.log.error('Vehicle pages seed failed: ' + error.message);
    }
  },
};
