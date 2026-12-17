'use strict';

const nodemailer = require('nodemailer');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pdf, originalPdf, version } = require('../../../../legal/cgv');

const uid = 'api::message.message';
const logoCid = 'no-limit-booking-logo@nls.cab';
// Raster copy of the exact frontend navbar logo (white/gold on a dark background).
// PNG + CID avoids relying on external image URLs or SVG support in mail clients.
const logo = readFileSync(join(__dirname, '../../assets/no-limit-booking-logo.png'));

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function customerHtml(text) {
  const paragraphs = escapeHtml(text).split('\n\n')
    .map((paragraph) => '<p style="margin:0 0 16px;">' + paragraph.replace(/\n/g, '<br>') + '</p>')
    .join('');
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f4f4f4;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f4;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;background:#ffffff;">
          <tr>
            <td align="center" bgcolor="#171717" style="padding:24px;background:#171717;">
              <img src="cid:${logoCid}" alt="No Limit Chauffeur &amp; Conciergerie Service" width="180" style="display:block;width:180px;max-width:100%;height:auto;border:0;">
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222222;background:#ffffff;">
              ${paragraphs}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function pickupTime(value) {
  // Strapi stores times as HH:mm:ss.SSS; show HH:mm.
  return typeof value === 'string' && value.length >= 5 ? value.slice(0, 5) : value;
}

// Same order as the booking form.
function details(result) {
  return [
    ['Full name', result.prenom],
    ['Phone', result.telephone],
    ['Email', result.email],
    ['Service', result.type_service],
    ['Pick-up date', result.date_depart],
    ['Pick-up time', pickupTime(result.heure_prise_en_charge)],
    ['Pick-up location', result.lieu_arrivee],
    ['Destination', result.lieu_destination],
    ['Flight / train number', result.numero_train_vol],
    ['Passengers', result.nombre_passagers],
    ['Luggage', result.nombre_bagages],
    ['Vehicle', result.modele_vehicule],
    ['Additional details', result.details],
    ['Terms version', result.cgvVersion],
    ['Accepted on (UTC)', result.cgvAcceptedAt],
  ].map(([label, value]) => `${label}: ${value === '' || value == null ? 'Not specified' : value}`).join('\n');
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

    const customerText = `Dear ${result.prenom},\n\nThank you for your request. We have received the following information:\n\n${summary}\n\nAttached are the General Terms and Conditions of Sale you accepted (Version 3 of 9 December 2026, updated on 16 December 2026; original French document and English translation). This acknowledgement is not a confirmed booking: your booking becomes binding upon our written confirmation and receipt of the required payment. Our team will contact you shortly.\n\nNo Limit Chauffeur\ncontact@nls.cab\n+33 6 68 36 54 18`;
    let status = 'failed';
    let sentAt = null;
    try {
      await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: { address: result.email, name: result.prenom },
        replyTo: 'contact@nls.cab',
        subject: 'Your booking request - No Limit Chauffeur',
        text: customerText,
        html: customerHtml(customerText),
        attachments: [
          { filename: version.filename, content: pdf, contentType: 'application/pdf' },
          { filename: version.originalFilename, content: originalPdf, contentType: 'application/pdf' },
          { filename: 'no-limit-booking-logo.png', content: logo, contentType: 'image/png', cid: logoCid, contentDisposition: 'inline' },
        ],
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
