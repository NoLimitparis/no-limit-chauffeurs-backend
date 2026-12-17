'use strict';

// One-time content for the vehicle pages (/fleet/{slug}) of the English site,
// taken from the pages validated on 10/12/2026. It only fills fields that are
// still empty, so anything edited in the Strapi admin always wins.
// Vehicles are matched on brand + model, as they exist in Strapi.

const item = (texte) => ({ texte });

const VEHICLES = [
  {
    match: ['Mercedes-Benz', 'E Class'],
    data: {
      slug: 'mercedes-e-class', ordre_affichage: 1, grille_tarifaire: 'e-class',
      categorie: 'Business sedan',
      accroche: 'Elegant, efficient and discreet for everyday luxury.',
      introduction: 'The E-Class combines comfort and efficiency for city transfers and business trips. A refined choice for travellers who want a premium chauffeur service at the right price.',
      ideal_pour: ['Airport and station transfers', 'Business trips in the city', 'Hotel to meeting transfers', 'Solo travellers and couples'],
      equipements: ['Comfortable rear seats', 'Quiet, smooth ride', 'Climate control', 'Agile in city traffic', 'Professional chauffeur'],
    },
  },
  {
    match: ['Mercedes-Benz', 'S Class'],
    data: {
      slug: 'mercedes-s-class', ordre_affichage: 2, grille_tarifaire: 's-class',
      categorie: 'First-class sedan',
      accroche: 'The reference for business travel and evenings in Paris.',
      introduction: 'The S-Class is the car our clients choose when every detail counts: a calm, spacious rear cabin to work, call or simply rest between two appointments, and the discreet presence of a professional chauffeur.',
      ideal_pour: ['Business meetings and roadshows', 'Airport and station transfers', 'Evenings, dinners and events', 'VIP guests and executives'],
      equipements: ['Generous rear legroom', 'Quiet, insulated cabin', 'Climate control', 'Luggage space for your stay', 'Professional chauffeur'],
    },
  },
  {
    match: ['Mercedes-Benz', 'V Class'],
    data: {
      slug: 'mercedes-v-class', ordre_affichage: 3, grille_tarifaire: 'v-class',
      categorie: 'Executive van',
      accroche: 'Lounge-style comfort for families and small groups.',
      introduction: 'Spacious and versatile, the V-Class welcomes up to seven passengers and their luggage. Families, teams and small delegations travel together, in comfort, with room to relax.',
      ideal_pour: ['Families with luggage', 'Small groups and teams', 'Airport transfers with several suitcases', 'Day trips and private tours'],
      equipements: ['Seven comfortable seats', 'Large luggage space', 'Wide sliding doors', 'Climate control', 'Professional chauffeur'],
    },
  },
  {
    match: ['Mercedes-Maybach', 'S Class'],
    data: {
      slug: 'mercedes-maybach', ordre_affichage: 4, grille_tarifaire: 'maybach',
      categorie: 'Ultra-luxury limousine',
      accroche: 'The ultimate expression of comfort, privacy and prestige.',
      introduction: 'For the most demanding guests, the Maybach brings a level of refinement and silence that turns every journey into a private lounge. A natural choice for heads of delegation, celebrities and very special occasions.',
      ideal_pour: ['VIP and celebrity transport', 'Weddings and gala evenings', 'Official visits and delegations', 'Palace hotel guests'],
      equipements: ['Extended rear cabin with exceptional legroom', 'Exceptionally quiet, refined interior', 'Climate control', 'Discreet, elegant arrival', 'Professional chauffeur'],
    },
  },
  {
    match: [null, 'Range Rover'],
    data: {
      slug: 'range-rover', ordre_affichage: 5, grille_tarifaire: 'range-rover',
      categorie: 'Luxury SUV',
      accroche: 'Prestige and presence, in the city as in the mountains.',
      introduction: 'Powerful and prestigious, the Range Rover is ideal for long-distance journeys and for making a statement on arrival. In winter, it is our vehicle of choice for the Alps.',
      ideal_pour: ['Long-distance journeys', 'Ski resorts in the Alps', 'Arrivals that make a statement', 'Clients who prefer an SUV'],
      equipements: ['Four-wheel drive', 'High, commanding seating position', 'Spacious boot', 'Winter-ready for the Alps: snow tyres and chains on board', 'Climate control', 'Professional chauffeur'],
    },
  },
  {
    match: ['Mercedes-Benz', 'Bus Sprinter'],
    data: {
      slug: 'mercedes-sprinter', ordre_affichage: 6, grille_tarifaire: null,
      categorie: 'Premium minibus',
      accroche: 'High-capacity comfort for groups and delegations.',
      introduction: 'Up to 19 passengers travel together with their luggage. The Sprinter is designed for corporate delegations, events and group transfers, with the same standard of service as our sedans.',
      ideal_pour: ['Corporate delegations', 'Events and conferences', 'Group airport transfers', 'Weddings: transport for guests'],
      equipements: ['Up to 19 seats: the whole group travels together', 'Space for up to 12 suitcases', 'Climate control', 'Professional chauffeur'],
    },
  },
];

const NAMES = {
  'mercedes-e-class': 'Mercedes-Benz E-Class', 'mercedes-s-class': 'Mercedes-Benz S-Class',
  'mercedes-v-class': 'Mercedes-Benz V-Class', 'mercedes-maybach': 'Mercedes-Maybach S-Class',
  'range-rover': 'Range Rover', 'mercedes-sprinter': 'Mercedes-Benz Sprinter',
};

const isEmpty = (value) => value === null || value === undefined || value === '' ||
  (Array.isArray(value) && value.length === 0);

function contentFor(vehicle) {
  const entry = VEHICLES.find(({ match: [brand, model] }) =>
    vehicle.modele_vehicule?.trim() === model &&
    (brand === null || vehicle.marque_vehicule?.trim() === brand));
  if (!entry) return null;
  const name = NAMES[entry.data.slug];
  return {
    ...entry.data,
    nom_affiche: name,
    ideal_pour: entry.data.ideal_pour.map(item),
    equipements: entry.data.equipements.map(item),
    meta_title: `${name} with Chauffeur in Paris | No Limit Chauffeur`,
    meta_description: `${name} with a professional chauffeur in Paris and across Europe. ${entry.data.accroche}`,
  };
}

const UID = 'api::vehicle.vehicle';
const STORE_KEY = 'vehicle-pages-seed-v1';
const LOCALE = 'en';

async function seedVehiclePages(strapi) {
  const store = strapi.store({ type: 'plugin', name: 'no-limit' });
  if (await store.get({ key: STORE_KEY })) return;

  const drafts = await strapi.documents(UID).findMany({
    locale: LOCALE, status: 'draft', populate: ['ideal_pour', 'equipements'],
  });
  let filled = 0;
  for (const vehicle of drafts) {
    const content = contentFor(vehicle);
    if (!content) continue;
    const data = Object.fromEntries(Object.entries(content)
      .filter(([key, value]) => value !== null && isEmpty(vehicle[key])));
    if (!Object.keys(data).length) continue;
    const wasPublished = Boolean(await strapi.documents(UID).findOne({
      documentId: vehicle.documentId, locale: LOCALE, status: 'published',
    }));
    await strapi.documents(UID).update({ documentId: vehicle.documentId, locale: LOCALE, data });
    if (wasPublished) await strapi.documents(UID).publish({ documentId: vehicle.documentId, locale: LOCALE });
    filled += 1;
  }
  await store.set({ key: STORE_KEY, value: { doneAt: new Date().toISOString(), filled } });
  strapi.log.info(`Vehicle pages: content filled for ${filled} vehicle(s)`);
}

module.exports = { seedVehiclePages, contentFor };
