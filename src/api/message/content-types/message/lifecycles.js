module.exports = {
  async afterCreate(event) {
    const { result } = event;

    try {
      await strapi.plugin('email').service('email').send({
        to: 'contact@tondomaine.com',
        replyTo: result.email,
        subject: '📩 Nouveau message – Formulaire de contact',
        html: `
          <h2>Nouveau message reçu</h2>
          <p><strong>Prénom :</strong> ${result.prenom}</p>
          <p><strong>Email :</strong> ${result.email}</p>
          <p><strong>Téléphone :</strong> ${result.telephone}</p>
          <hr />
          <p><strong>Départ :</strong> ${result.date_depart}</p>
          <p><strong>Arrivée :</strong> ${result.lieu_arrivee}</p>
          <p><strong>Train / Vol :</strong> ${result.numero_train_vol || "Non précisé"}</p>
          <p><strong>Passagers :</strong> ${result.nombre_passagers}</p>
          <p><strong>Véhicule :</strong> ${result.modele_vehicule}</p>
          <hr />
          <p><strong>Détails :</strong></p>
          <p>${result.details || "Pas de détails mentionnés par le client"}</p>
        `,
      });
    } catch (error) {
      strapi.log.error('Erreur lors de l\'envoi de l\'email:', error);
    }
  },
};