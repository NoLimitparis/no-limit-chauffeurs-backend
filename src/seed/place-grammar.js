'use strict';

const entries = require('./place-grammar.json');

// One-time migration of grammatical forms that were previously hardcoded
// in the frontend ICU catalogs. Target the existing localized document IDs.
// Only these new scalar fields are filled, for existing rows only.
// Query Engine is intentional here: update draft and published rows separately
// without publishing pending drafts or changing existing content.
async function seedPlaceGrammar(strapi) {
  let filled = 0;
  let missing = 0;
  for (const [locale, collections] of Object.entries(entries)) {
    for (const [collection, records] of Object.entries(collections)) {
      const isCity = collection === 'cities';
      const uid = isCity ? 'api::city.city' : 'api::country.country';
      const nameKey = isCity ? 'nom_ville' : 'nom_pays';
      const query = strapi.db.query(uid);
      for (const [documentId, { name, ...values }] of Object.entries(records)) {
        const rows = await query.findMany({
          where: { documentId, locale },
          select: ['id', nameKey, ...Object.keys(values)],
        });
        if (!rows.length) {
          missing++;
          strapi.log.warn(`Place grammar: missing ${uid}/${documentId}/${locale}`);
        }
        for (const row of rows) {
          // A changed place name needs editorial review; never seed stale forms.
          if (row[nameKey] !== name) {
            missing++;
            strapi.log.warn(`Place grammar: name changed for ${uid}/${documentId}/${locale}, row ${row.id}`);
            continue;
          }
          for (const [field, value] of Object.entries(values)) {
            if (row[field] !== null && row[field] !== undefined && row[field] !== '') continue;
            const result = await query.updateMany({
              where: { id: row.id, $or: [{ [field]: { $null: true } }, { [field]: '' }] },
              data: { [field]: value },
            });
            filled += result.count;
          }
        }
      }
    }
  }
  strapi.log.info(`Place grammar: ${filled} fields filled, ${missing} entries to review`);
  return { filled, missing };
}

module.exports = { seedPlaceGrammar };
