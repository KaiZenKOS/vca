// SYNESIS - SYNTHETIC demo data. All sites, assets, numbers and thresholds are invented.
// Do not present these values as real measurements.
// The server keeps its own copy of the ticket context in api/explain.js (never trust the client).
window.SYNESIS_DATA = {
  sites: [
    { id: "A", name: "Site A · Hainaut", status: "ok", statusLabel: "Normal", openTickets: 0, lastAntibody: "AB-016 · fuite d’air comprimé" },
    { id: "B", name: "Site B · Escaut", status: "ab", statusLabel: "Préventif · P-220", openTickets: 1, lastAntibody: "AB-017 · vibration de pompe" },
    { id: "C", name: "Site C · Dunkerque", status: "alarm", statusLabel: "Alarme · capteur pH", openTickets: 1, lastAntibody: "AB-017 · vibration de pompe" }
  ],

  antibodies: [
    { id: "AB-017", origin: "Site A", title: "Vibration de pompe centrifuge", signal: "Vibration > 4,5 mm/s et en hausse sur 48 h", action: "Remplacer le roulement côté accouplement", result: "Vibration ramenée de 7,1 à 2,0 mm/s", sharedTo: "Sites B et C", validatedBy: "technicien, site A" },
    { id: "AB-016", origin: "Site C", title: "Fuite d’air comprimé", signal: "Consommation du compresseur +18 % à production égale", action: "Ronde de détection ultrason, raccords remplacés", result: "Consommation revenue au niveau de référence", sharedTo: "Sites A et B", validatedBy: "responsable utilités, site C" },
    { id: "AB-015", origin: "Site B", title: "Capteur de pH abîmé par le produit", signal: "Sauts de valeur physiquement impossibles (> 2 pH en 1 s)", action: "Remplacer la sonde, vérifier la compatibilité chimique", result: "Mesure stable après remplacement", sharedTo: "Sites A et C", validatedBy: "instrumentiste, site B" }
  ],

  tickets: [
    { id: "MT-0232", site: "Site B", title: "Pompe P-220 : vibration en hausse", cause: "même signature que P-104 (site A)", action: "remplacer le roulement côté accouplement", antibody: "AB-017", severity: "prev", status: "new" },
    { id: "MT-0229", site: "Site C", title: "Capteur pH : sauts de valeur", cause: "sonde dégradée par le produit", action: "remplacer la sonde", antibody: "AB-015", severity: "alarm", status: "doing" },
    { id: "MT-0231", site: "Site A", title: "Pompe P-104 : vibration 7,1 mm/s", cause: "roulement usé", action: "remplacer le roulement", antibody: "", severity: "alarm", status: "done" }
  ],

  // Network scenario on the home page: 4 steps.
  scenario: {
    buttons: ["Simuler une dérive", "Clôturer le ticket", "Partager l’anticorps", "Recommencer"],
    steps: ["Détecter", "Ticket", "Anticorps", "Protégé"],
    logs: [
      "Les trois sites tournent normalement.",
      "Site A : vibration de P-104 à 7,1 mm/s (seuil 4,5). Ticket MT-0231 envoyé à la maintenance.",
      "MT-0231 clôturé : roulement remplacé, 2,0 mm/s. Anticorps AB-017 en route vers B et C.",
      "Site B : même signature sur P-220. Ticket préventif créé avant la panne."
    ]
  },

  // Antibody created when the technician closes a ticket in the demo (synthetic).
  closeAntibodies: {
    "MT-0232": { id: "AB-018", origin: "Site B", title: "Vibration de pompe confirmée sur un 2e site", signal: "Signature AB-017 détectée sur P-220", action: "Remplacement préventif du roulement", result: "Panne évitée (simulé)", sharedTo: "Sites A et C", validatedBy: "technicien, site B" },
    "MT-0229": { id: "AB-019", origin: "Site C", title: "Sonde pH : contrôle de compatibilité chimique", signal: "Sauts de valeur > 2 pH en 1 s", action: "Sonde remplacée par un modèle compatible", result: "Mesure stable (simulé)", sharedTo: "Sites A et B", validatedBy: "instrumentiste, site C" }
  },

  // Pre-written explanations. Used when the AI API is not configured or does not answer.
  fallbackExplanations: {
    "MT-0232": "La vibration de P-220 suit la même courbe que P-104 sur le site A, 48 h avant sa panne. L’anticorps AB-017 indique un roulement usé côté accouplement. Action conseillée : planifier le remplacement du roulement à l’arrêt le plus proche.",
    "MT-0229": "La valeur de pH change de plus de 2 unités en 1 seconde. Le procédé ne peut pas varier aussi vite : la sonde est probablement abîmée par le produit (anticorps AB-015). Action conseillée : remplacer la sonde et vérifier sa compatibilité chimique.",
    "MT-0231": "La vibration de P-104 a dépassé 4,5 mm/s et a augmenté pendant 48 h. Ce profil correspond à l’usure d’un roulement. Action conseillée : remplacer le roulement côté accouplement."
  }
};
