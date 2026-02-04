module.exports = () => ({

    email: {
    config: {
      provider: '@strapi/provider-email-nodemailer',
      providerOptions: {
        host: 'ssl0.ovh.net',
        port: 465,
        secure: true,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      },
      settings: {
        defaultFrom: 'contact@nls.cab',
        defaultReplyTo: 'contact@nls.cab',
      },
    },
  },

});
