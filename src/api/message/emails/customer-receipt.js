'use strict';

const { version } = require('../../../legal/cgv');
// One entry per site language. A new language = add its entry to the JSON file
// (same keys as "en"); until then its clients receive the English e-mail.
const texts = require('./customer-receipt.json');

// /en-in/ (Indian English) reads the English texts.
const ALIASES = { 'en-in': 'en' };

// Languages written from right to left. Values in Latin letters or digits (phone, e-mail, flight
// number) are wrapped in invisible Unicode isolates, otherwise "+33…" is shown as "…33+".
const RTL = new Set(['ar']);
const isolate = (language, value) => (RTL.has(language) ? `\u2068${value}\u2069` : value);

/** Language of the texts to use for a site locale, or null when it is unknown. */
function receiptLanguage(locale) {
  if (typeof locale !== 'string') return null;
  const language = ALIASES[locale] || locale;
  return Object.hasOwn(texts, language) ? language : null;
}

function longDate(value, dateLocale) {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(dateLocale, { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}

/** Subject and body of the acknowledgement e-mail, in the language the client booked in. */
function customerReceipt(booking) {
  const language = receiptLanguage(booking.langue) || 'en';
  const text = texts[language];
  const values = {
    ...booking,
    type_service: text.services[booking.type_service] || booking.type_service,
    date_depart: booking.date_depart && longDate(booking.date_depart, text.dateLocale),
    // Strapi stores times as HH:mm:ss.SSS; show HH:mm.
    heure_prise_en_charge: booking.heure_prise_en_charge && booking.heure_prise_en_charge.slice(0, 5),
  };
  const summary = Object.entries(text.labels)
    .map(([field, label]) => {
      const value = values[field];
      return label + text.separator + (value === '' || value == null ? text.notSpecified : isolate(language, value));
    })
    .join('\n');
  // Functions as replacements: a "$&" typed by a client must stay plain text.
  const greeting = text.greeting.replace('{name}', () => isolate(language, booking.prenom));
  const terms = text.terms.replace('{date}', () => longDate(version.effectiveDate, text.dateLocale));

  return {
    language,
    subject: text.subject,
    text: `${greeting}\n\n${text.intro}\n\n${summary}\n\n${terms}\n\n${text.notice}\n\nNo Limit Chauffeur\ncontact@nls.cab\n${isolate(language, '+33 6 68 36 54 18')}`,
  };
}

module.exports = { customerReceipt, receiptLanguage };
