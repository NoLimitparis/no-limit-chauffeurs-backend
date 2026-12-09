'use strict';

const nodemailer = require('nodemailer');
const { pdf, version } = require('../../../../legal/cgv');

const uid = 'api::message.message';

function details(result) {
  return [
    ['Full name', result.prenom],
    ['Email', result.email],
    ['Phone', result.telephone],
    ['Pick-up date', result.date_depart],
    ['Arrival location', result.lieu_arrivee],
    ['Train / flight', result.numero_train_vol],
    ['Passengers', result.nombre_passagers],
    ['Vehicle', result.modele_vehicule],
    ['Additional details', result.details],
    ['Terms version', result.cgvVersion],
    ['Accepted on (UTC)', result.cgvAcceptedAt],
  ].map(([label, value]) => `${label}: ${value ?? 'Not specified'}`).join('\n');
}

function transport() {
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'ssl0.ovh.net',
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

module.exports = {
  async afterCreate({ result }) {
    // Strapi 5 creates a draft and published row. Dispatch only after
    // published validation succeeds, and do not send again on republication.
    if (!result.publishedAt || result.confirmationEmailStatus) return;

    const transporter = transport();
    const summary = details(result);
    try {
      await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: 'contact@nls.cab',
        subject: 'Nouveau message - Site No Limit Chauffeur',
        text: `Nouveau message reçu\n\n${summary}`,
      });
    } catch (error) {
      strapi.log.error('Booking staff notification failed: ' + (error.code || 'SMTP error'));
    }

    // Older/admin-created messages without acceptance must never trigger a
    // customer receipt alleging acceptance of these terms.
    if (result.cgvAccepted !== true || result.cgvVersion !== version.version ||
        result.cgvSha256 !== version.sha256 || !result.cgvAcceptedAt || !result.email) return;

    let status = 'failed';
    let sentAt = null;
    try {
      await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: { address: result.email, name: result.prenom },
        replyTo: 'contact@nls.cab',
        subject: 'Your booking request - No Limit Chauffeur',
        text: `Dear ${result.prenom},\n\nThank you for your request. We have received the following information:\n\n${summary}\n\nAttached are the General Terms and Conditions of Sale you accepted (V3, effective 9 December 2026, English translation). This acknowledgement is not a confirmed booking: your booking becomes binding upon our written confirmation and receipt of the required payment. Our team will contact you shortly.\n\nNo Limit Chauffeur\ncontact@nls.cab\n+33 6 68 36 54 18`,
        attachments: [{ filename: version.filename, content: pdf, contentType: 'application/pdf' }],
      });
      status = 'sent';
      sentAt = new Date().toISOString();
    } catch (error) {
      strapi.log.error('Booking customer receipt failed: ' + (error.code || 'SMTP error'));
    }
    // Record SMTP submission outcome, not a claim of delivery or reading.
    try {
      await strapi.db.query(uid).updateMany({
        where: { documentId: result.documentId },
        data: { confirmationEmailStatus: status, confirmationEmailSentAt: sentAt },
      });
    } catch {
      strapi.log.error('Unable to persist booking confirmation email status');
    }
  },
};
