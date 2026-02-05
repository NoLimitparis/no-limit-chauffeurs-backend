const nodemailer = require("nodemailer");

module.exports = {
  async afterCreate(event) {
    const { result } = event;

    // Configuration du transporteur SMTP OVH
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "ssl0.ovh.net",
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: false, // true pour le port 465, false pour 587
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });

    try {
      console.log("📧 Tentative d'envoi email...");

      const info = await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: "contact@nls.cab",
        subject: "📩 Nouveau message - Site No Limit Chauffeur",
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
          <p>${result.details ?? "Pas de détails"}</p>
        `,
      });

      console.log("✅ Email envoyé avec succès:", info.messageId);
    } catch (error) {
      console.error("❌ Erreur envoi email:", error.message);
      console.error("Détails:", error);
    }
  },
};
