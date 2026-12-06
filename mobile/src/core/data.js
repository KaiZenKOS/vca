// SYNESIS - SYNTHETIC demo data. All sites, assets, numbers and thresholds are invented.
// Do not present these values as real measurements.
// The server keeps its own copy of the ticket context in api/explain.js (never trust the client).
(function (root) {
  "use strict";

  // 20 points over 48 h for each signal.
  const signals = {
    "P-104": {
      site: "A", kind: "vibration", label: "Pompe P-104", unit: "mm/s", min: 1, max: 8, threshold: 4.5,
      nominal: [2.1, 2.0, 2.2, 2.1, 2.0, 2.1, 2.2, 2.1, 2.0, 2.1, 2.2, 2.0, 2.1, 2.2, 2.1, 2.0, 2.1, 2.2, 2.0, 2.1],
      drift: [2.1, 2.0, 2.2, 2.1, 2.3, 2.2, 2.5, 2.7, 2.6, 3.0, 3.3, 3.2, 3.7, 4.1, 4.4, 4.9, 5.4, 5.9, 6.4, 7.1]
    },
    "P-220": {
      site: "B", kind: "vibration", label: "Pompe P-220", unit: "mm/s", min: 1, max: 8, threshold: 4.5,
      nominal: [1.9, 1.8, 1.9, 2.0, 1.9, 1.8, 1.9, 2.0, 1.9, 1.9, 1.8, 1.9, 2.0, 1.9, 1.8, 1.9, 2.0, 1.9, 1.8, 1.9],
      drift: [1.9, 1.9, 2.0, 1.9, 2.0, 2.0, 2.1, 2.1, 2.2, 2.2, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.1, 3.3, 3.4]
    },
    "C-12": {
      site: "C", kind: "air", label: "Compresseur C-12", unit: "kW", min: 65, max: 95, threshold: 85.1,
      nominal: [74, 73, 75, 74, 74, 73, 74, 75, 74, 73, 74, 74, 75, 74, 73, 74, 75, 74, 73, 74],
      drift: [74, 73, 75, 74, 74, 75, 76, 77, 77, 79, 80, 81, 82, 83, 85, 86, 87, 87, 88, 87],
      production: [100, 99, 101, 100, 100, 99, 100, 101, 100, 99, 100, 100, 101, 100, 99, 100, 101, 100, 99, 100]
    },
    "PH-07": {
      site: "C", kind: "sensor", label: "Capteur pH-07", unit: "pH", min: 3, max: 12, threshold: null,
      nominal: [7.0, 7.1, 7.0, 6.9, 7.0, 7.1, 7.0, 7.0, 6.9, 7.0, 7.1, 7.0, 6.9, 7.0, 7.0, 7.1, 7.0, 6.9, 7.0, 7.0],
      drift: [7.0, 7.1, 7.0, 6.9, 7.0, 7.1, 7.0, 7.0, 6.9, 7.0, 7.1, 9.8, 7.0, 4.3, 7.1, 7.0, 10.4, 6.8, 4.1, 9.6]
    }
  };

  // One ticket template per asset. The ticket exists only when a detection rule fires.
  const tickets = {
    "P-104": {
      id: "MT-0231", title: "Pompe P-104 : vibration en hausse",
      cause: "Usure du roulement côté accouplement", proof: "Hausse sur 48 h, seuil de 4,5 mm/s dépassé",
      action: "Remplacer le roulement à l’arrêt le plus proche", confidence: 85, lossPerMin: 140, avoided: 0,
      measure: { label: "Vibration mesurée après intervention", unit: "mm/s", suggested: "2,0", max: 4.5 },
      antibody: {
        id: "AB-017", title: "Vibration de pompe centrifuge",
        signal: "Hausse continue sur 48 h (+40 % et +0,8 mm/s au moins) : alerte avant le seuil de 4,5 mm/s",
        action: "Remplacer le roulement côté accouplement", resultLabel: "Vibration ramenée de 7,1 à"
      }
    },
    "P-220": {
      id: "MT-0232", title: "Pompe P-220 : même profil que P-104",
      cause: "Début d’usure du roulement côté accouplement", proof: "Profil de l’anticorps AB-017 reconnu avant le seuil",
      action: "Planifier le remplacement du roulement", confidence: 85, lossPerMin: 0, avoided: 4200,
      measure: { label: "Vibration mesurée après intervention", unit: "mm/s", suggested: "1,9", max: 3 },
      antibody: {
        id: "AB-018", title: "Vibration de pompe confirmée sur un 2e site",
        signal: "Profil AB-017 reconnu sur P-220 avant le seuil",
        action: "Remplacement préventif du roulement", resultLabel: "Vibration ramenée de 3,4 à"
      }
    },
    "PH-07": {
      id: "MT-0229", title: "Capteur pH-07 : sauts de valeur",
      cause: "Sonde abîmée par le produit chimique", proof: "Saut de plus de 2 pH entre deux mesures",
      action: "Remplacer la sonde et vérifier sa compatibilité chimique", confidence: 70, lossPerMin: 30, avoided: 0,
      measure: { label: "Saut maximal après remplacement", unit: "pH", suggested: "0,1", max: 2 },
      antibody: {
        id: "AB-019", title: "Sonde pH : contrôle de compatibilité chimique",
        signal: "Saut de plus de 2 pH entre deux mesures",
        action: "Sonde remplacée par un modèle compatible", resultLabel: "Saut maximal ramené à"
      }
    },
    "C-12": {
      id: "MT-0230", title: "Compresseur C-12 : fuite d’air probable",
      cause: "Fuite sur le réseau d’air comprimé", proof: "Consommation en hausse de plus de 15 % à production égale",
      action: "Faire une ronde ultrason et remplacer les raccords", confidence: 80, lossPerMin: 12, avoided: 0,
      measure: { label: "Consommation mesurée après intervention", unit: "kW", suggested: "74", max: 78 },
      antibody: {
        id: "AB-020", title: "Fuite d’air confirmée sur C-12",
        signal: "Consommation +15 % au moins, production stable",
        action: "Raccords remplacés après ronde ultrason", resultLabel: "Consommation ramenée à"
      }
    }
  };

  const data = {
    sites: [
      { id: "A", name: "Site A · Hainaut", short: "Site A" },
      { id: "B", name: "Site B · Escaut", short: "Site B" },
      { id: "C", name: "Site C · Dunkerque", short: "Site C" }
    ],
    signals: signals,
    tickets: tickets,

    baseAntibodies: [
      { id: "AB-016", origin: "C", title: "Fuite d’air comprimé", signal: "Consommation du compresseur +18 % à production égale", action: "Ronde de détection ultrason, raccords remplacés", result: "Consommation revenue au niveau de référence", sharedTo: ["A", "B"], validatedBy: "responsable utilités, site C" },
      { id: "AB-015", origin: "B", title: "Capteur de pH abîmé par le produit", signal: "Saut de plus de 2 pH entre deux mesures", action: "Remplacer la sonde, vérifier la compatibilité chimique", result: "Mesure stable après remplacement", sharedTo: ["A", "C"], validatedBy: "instrumentiste, site B" }
    ],

    // Losses of the last 30 days before the demo starts (synthetic).
    baseLosses: { air: 21300, vibration: 14900, sensor: 6400 },
    baseAvoided: 17800,

    // Pre-written explanations. Used when the AI API is not configured or does not answer.
    fallbackExplanations: {
      "MT-0229": "La valeur de pH change de plus de 2 unités entre deux mesures. Le procédé ne peut pas varier aussi vite : la sonde est probablement abîmée par le produit. Action conseillée : remplacer la sonde et vérifier sa compatibilité chimique.",
      "MT-0230": "Le compresseur C-12 consomme plus de 15 % en plus alors que la production ne change pas. Ce profil correspond à une fuite sur le réseau d’air. Action conseillée : faire une ronde ultrason et remplacer les raccords.",
      "MT-0231": "La vibration de P-104 monte depuis 48 h et dépasse 4,5 mm/s. Ce profil correspond à l’usure d’un roulement. Action conseillée : remplacer le roulement côté accouplement.",
      "MT-0232": "La vibration de P-220 monte comme celle de P-104 sur le site A, mais reste sous le seuil. L’anticorps AB-017 indique un début d’usure du roulement. Action conseillée : planifier son remplacement."
    }
  };

  root.SYNESIS_DATA = data;
  if (typeof module !== "undefined" && module.exports) module.exports = data;
})(typeof window !== "undefined" ? window : globalThis);
