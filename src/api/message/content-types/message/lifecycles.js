module.exports = {
  async afterCreate(event) {
    const { result } = event;

    // ⛔️ ne jamais await directement dans la transaction
    setImmediate(async () => {
      try {
        await strapi.plugin('email').service('email').send({
          to: 'contact@tondomaine.com',
          subject: '📩 Nouveau message – No Limit Chauffeur',
          html: `
            <h2>Nouveau message reçu</h2>
            <p><strong>Prénom :</strong> ${result.prenom ?? 'Non renseigné'}</p>
            <p><strong>Email :</strong> ${result.email ?? 'Non renseigné'}</p>
            <p><strong>Téléphone :</strong> ${result.telephone ?? 'Non renseigné'}</p>
            <hr />
            <p><strong>Départ :</strong> ${result.date_depart ?? 'Non renseigné'}</p>
            <p><strong>Arrivée :</strong> ${result.lieu_arrivee ?? 'Non renseigné'}</p>
            <p><strong>Train / Vol :</strong> ${result.numero_train_vol ?? 'Non précisé'}</p>
            <p><strong>Passagers :</strong> ${result.nombre_passagers ?? 'Non renseigné'}</p>
            <p><strong>Véhicule :</strong> ${result.modele_vehicule ?? 'Non renseigné'}</p>
            <hr />
            <p><strong>Détails :</strong></p>
            <p>${result.details ?? 'Pas de détails mentionnés par le client'}</p>
          `,
        });
      } catch (error) {
        strapi.log.error('Erreur email (afterCreate async)', error);
      }
    });
  },
};
