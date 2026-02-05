module.exports = ({ env }) => ({
  email: {
    config: {
      provider: "nodemailer",
      providerOptions: {
        host: "ssl0.ovh.net",
        port: 587,
        secure: false, // false pour le port 587
        auth: {
          user: env("SMTP_USER"),
          pass: env("SMTP_PASS"),
        },
        tls: {
          rejectUnauthorized: false,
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
