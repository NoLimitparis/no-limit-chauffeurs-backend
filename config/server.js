module.exports = ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // Enable only when the trusted ingress overwrites the selected IP header.
  proxy: {
    koa: env.bool('CGV_TRUST_PROXY', false),
    ipHeader: env('CGV_PROXY_IP_HEADER', 'X-Forwarded-For'),
    maxIpsCount: env.int('CGV_PROXY_MAX_IPS_COUNT', 1),
  },
  app: {
    keys: env.array('APP_KEYS'),
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
});
