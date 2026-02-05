module.exports = ({ env }) => ({
  email: {
    config: {
      provider: "nodemailer",
      providerOptions: {
        host: env("SMTP_HOST", "ssl0.ovh.net"), // Serveur OVH par défaut
        port: env.int("SMTP_PORT", 465),
        secure: true,
        auth: {
          user: env("SMTP_USER"), // Votre email complet : contact@nls.cab
          pass: env("SMTP_PASS"),
        },
        tls: {
          rejectUnauthorized: false, // Important pour OVH
        },
        logger: true,
        debug: true,
      },
      settings: {
        defaultFrom: env("SMTP_USER"),
        defaultReplyTo: env("SMTP_USER"),
      },
    },
  },
});
