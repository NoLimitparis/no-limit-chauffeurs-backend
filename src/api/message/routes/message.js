'use strict';

const { createCoreRouter } = require('@strapi/strapi').factories;

// The public booking form only needs to create a message. The content manager
// remains available to staff, but the REST API cannot read or modify evidence.
module.exports = createCoreRouter('api::message.message', { only: ['create'] });
