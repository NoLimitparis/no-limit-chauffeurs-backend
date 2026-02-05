module.exports = {
  async afterCreate(event) {
    const { result } = event;

    try {
      await strapi
        .plugin("email")
        .service("email")
        .send({
          to: "contact@nls.cab",
          subject: "📩 Nouveau message – No Limit Chauffeur",
          html: `
            <h2>Nouveau message reçu</h2>
            <p><strong>Prénom :</strong> ${result.prenom}</p>
            <p><strong>Email :</strong> ${result.email}</p>
            <p><strong>Téléphone :</strong> ${result.telephone}</p>
            <hr />
            <p><strong>Départ :</strong> ${result.date_depart}</p>
            <p><strong>Arrivée :</strong> ${result.lieu_arrivee}</p>
            <p><strong>Train / Vol :</strong> ${result.numero_train_vol ?? "Non précisé"}</p>
            <p><strong>Passagers :</strong> ${result.nombre_passagers}</p>
            <p><strong>Véhicule :</strong> ${result.modele_vehicule}</p>
            <hr />
            <p><strong>Détails :</strong></p>
            <p>${result.details ?? "Pas de détails mentionnés par le client"}</p>
          `,
        });
    } catch (error) {
      strapi.log.error("EMAIL ERROR MESSAGE:", error.message);
      strapi.log.error("EMAIL ERROR STACK:", error.stack);
      strapi.log.error("EMAIL ERROR RAW:", error);
    }
  },
};
