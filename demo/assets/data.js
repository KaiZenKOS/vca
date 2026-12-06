// SYNESIS - SYNTHETIC demo data. All sites, assets, tags, numbers and amounts are invented.
// Do not present these values as real measurements.
// The formats (ISA-5.1 tags, PLCs, OPC UA addresses, ISA-95 levels) and the orders of magnitude
// (ISO 10816-7 zones, failure values) come from real sources: see docs/recherche/materiel-simule.md.
// The server keeps its own copy of the ticket context (engine/src/index.js, api/explain.js).
(function (root) {
  "use strict";

  // Knowledge base (no AI), written before any detection: the parts of each machine and their datasheet.
  // C: basic dynamic load rating (kN), SKF catalogue. See docs/recherche/materiel-simule.md, section 8.
  const parts = {
    "6309": { ref: "SKF 6309-2Z/C3", label: "Roulement rigide à billes 6309", C: 55.3 }
  };

  // Network experience carried by antibody AB-017. Learned on P-104 and shared without raw data or site name:
  // the bearing type, its life at the end (P-104 counter at the alert: 16 238 h × 2 950 tr/min = 2,87 billion
  // revolutions), the watch count (85 % of that life) and the signature seen on P-104 when its vibration
  // rose by 1,0 mm/s: the bearing was then +1,1 °C over its base (rule: +1 °C).
  const experience = {
    "AB-017": { antibody: "AB-017", part: "6309", lifeRevs: 2.874e9, watchRevs: 2.44e9, tempRise: 1, vibRise: 1.0, plants: 1 }
  };

  // 20 points over 48 h for each signal (one point = 2.4 h).
  // "related": other measures of the same asset, on the same time window.
  // "learn": the antibody whose rule this signal can use, once the site knows it.
  const signals = {
    "P-104": {
      site: "A", kind: "vibration", label: "Pompe P-104", tag: "VT-1041A", unit: "mm/s", digits: 1, min: 1, max: 8,
      threshold: 4.5, thresholdLabel: "alarme 4,5 mm/s",
      zones: [2.5, 4.0, 6.6], // ISO 10816-7, category I, up to 200 kW: A/B, B/C, C/D
      learn: "AB-017",
      nominal: [2.1, 2.0, 2.2, 2.1, 2.0, 2.1, 2.2, 2.1, 2.0, 2.1, 2.2, 2.0, 2.1, 2.2, 2.1, 2.0, 2.1, 2.2, 2.0, 2.1],
      drift: [2.1, 2.0, 2.2, 2.1, 2.3, 2.2, 2.5, 2.7, 2.6, 3.0, 3.3, 3.2, 3.7, 4.1, 4.4, 4.9, 5.4, 5.9, 6.4, 7.1],
      related: [{
        key: "temp", tag: "TT-1042", label: "Température palier", unit: "°C", digits: 0, min: 40, max: 90,
        nominal: [64, 65, 64, 65, 64, 65, 65, 64, 65, 64, 65, 65, 64, 65, 64, 65, 65, 64, 65, 64],
        drift: [64, 65, 64, 65, 65, 64, 65, 65, 66, 65, 66, 66, 67, 68, 69, 71, 73, 76, 79, 82]
      }],
      source: {
        sensor: "VT-1041A · transmetteur de vibration 4–20 mA HART, palier côté accouplement",
        plc: "Siemens S7-1500", link: "OPC UA", short: "S7-1500 · OPC UA",
        address: "ns=3;s=\"DB_P104\".\"VT_1041A\".\"PV\"",
        levels: "N1 capteur → N2 automate → N3 historien",
        norm: "ISO 10816-7, cat. I : A/B 2,5 · B/C 4,0 · C/D 6,6 mm/s"
      },
      // Pump 2 poles at 50 Hz. hours: PLC run counter since the last bearing change (synthetic).
      component: { location: "Palier côté accouplement", part: parts["6309"], rpm: 2950, load: 3.3, hours: 16200 },
      watch: experience["AB-017"]
    },
    "P-220": {
      site: "B", kind: "vibration", label: "Pompe P-220", tag: "VT-2201A", unit: "mm/s", digits: 1, min: 1, max: 8,
      threshold: 4.5, thresholdLabel: "alarme 4,5 mm/s",
      zones: [2.5, 4.0, 6.6],
      learn: "AB-017",
      nominal: [1.9, 1.8, 1.9, 2.0, 1.9, 1.8, 1.9, 2.0, 1.9, 1.9, 1.8, 1.9, 2.0, 1.9, 1.8, 1.9, 2.0, 1.9, 1.8, 1.9],
      drift: [1.9, 1.9, 2.0, 1.9, 2.0, 2.0, 2.1, 2.1, 2.2, 2.2, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.1, 3.3, 3.4],
      related: [{
        key: "temp", tag: "TT-2202", label: "Température palier", unit: "°C", digits: 0, min: 40, max: 90,
        nominal: [61, 62, 61, 61, 62, 61, 61, 62, 61, 61, 62, 61, 61, 62, 61, 61, 62, 61, 61, 62],
        drift: [61, 61, 62, 61, 62, 62, 62, 63, 62, 63, 63, 63, 64, 64, 64, 65, 65, 66, 66, 67]
      }],
      source: {
        sensor: "VT-2201A · transmetteur de vibration 4–20 mA, palier côté accouplement",
        plc: "Schneider Modicon M580", link: "Modbus TCP (port 502)", short: "M580 · Modbus TCP",
        address: "registre de maintien 1204 (float32)",
        levels: "N1 capteur → N2 automate → N3 historien",
        norm: "ISO 10816-7, cat. I : A/B 2,5 · B/C 4,0 · C/D 6,6 mm/s"
      },
      component: { location: "Palier côté accouplement", part: parts["6309"], rpm: 2950, load: 3.3, hours: 15300 },
      watch: experience["AB-017"]
    },
    "C-12": {
      site: "C", kind: "air", label: "Compresseur C-12", tag: "FT-1202", unit: "m³/min", digits: 1, min: 9, max: 15,
      threshold: 12.9, thresholdLabel: "référence + 15 % : 12,9 m³/min",
      // Air flow. Variable-speed screw compressor, 90 kW, about 6.6 kW per m³/min.
      nominal: [11.2, 11.1, 11.4, 11.2, 11.2, 11.1, 11.2, 11.4, 11.2, 11.1, 11.2, 11.2, 11.4, 11.2, 11.1, 11.2, 11.4, 11.2, 11.1, 11.2],
      drift: [11.2, 11.1, 11.4, 11.2, 11.2, 11.4, 11.5, 11.7, 11.7, 12.0, 12.1, 12.3, 12.4, 12.6, 12.9, 13.0, 13.2, 13.2, 13.3, 13.2],
      related: [{
        key: "power", tag: "JT-1201", label: "Puissance compresseur", unit: "kW", digits: 0, min: 60, max: 95,
        nominal: [74, 73, 75, 74, 74, 73, 74, 75, 74, 73, 74, 74, 75, 74, 73, 74, 75, 74, 73, 74],
        drift: [74, 73, 75, 74, 74, 75, 76, 77, 77, 79, 80, 81, 82, 83, 85, 86, 87, 87, 88, 87]
      }, {
        key: "production", tag: "MES", label: "Cadence des lignes", unit: "%", digits: 0, min: 80, max: 110,
        nominal: [100, 99, 101, 100, 100, 99, 100, 101, 100, 99, 100, 100, 101, 100, 99, 100, 101, 100, 99, 100],
        drift: [100, 99, 101, 100, 100, 99, 100, 101, 100, 99, 100, 100, 101, 100, 99, 100, 101, 100, 99, 100]
      }],
      source: {
        sensor: "FT-1202 · débitmètre d’air en sortie de sécheur",
        plc: "Contrôleur du compresseur", link: "Modbus TCP (port 502)", short: "Contrôleur · Modbus TCP",
        address: "registres d’entrée 3010 et 3012 (float32)",
        levels: "N1 capteur → N2 contrôleur → N3 historien",
        norm: "Fuites : 20–30 % de l’air produit si le réseau est mal entretenu"
      }
    },
    "PH-07": {
      site: "C", kind: "sensor", label: "Sonde pH-07", tag: "AT-0701", unit: "pH", digits: 1, min: 6, max: 12,
      threshold: null, neutral: 7, // a cracked glass membrane reads about pH 7
      nominal: [10.5, 10.4, 10.6, 10.5, 10.5, 10.4, 10.6, 10.5, 10.4, 10.5, 10.6, 10.5, 10.4, 10.5, 10.5, 10.6, 10.5, 10.4, 10.5, 10.5],
      drift: [10.5, 10.4, 10.6, 10.5, 10.3, 10.5, 10.1, 10.4, 9.6, 10.2, 8.9, 8.1, 7.6, 7.3, 7.4, 7.2, 7.3, 7.1, 7.2, 7.1],
      related: [{
        key: "impedance", tag: "AT-0701", label: "Impédance du verre", unit: "MΩ", digits: 0, min: 0, max: 200,
        nominal: [182, 181, 182, 180, 181, 181, 180, 181, 180, 180, 179, 180, 179, 179, 178, 179, 178, 178, 177, 178],
        drift: [182, 181, 180, 178, 171, 160, 142, 118, 86, 61, 38, 19, 9, 6, 5, 5, 4, 4, 4, 4]
      }],
      source: {
        sensor: "AT-0701 · électrode pH en verre, laveur de gaz à la soude (consigne pH 10,5)",
        plc: "Siemens S7-1500", link: "OPC UA · diagnostic HART du transmetteur", short: "S7-1500 · OPC UA",
        address: "ns=3;s=\"DB_LAV07\".\"AT_0701\".\"PV\"",
        levels: "N1 capteur → N2 automate → N3 historien",
        norm: "Impédance normale du verre : 20–500 MΩ · verre fissuré : environ pH 7"
      }
    },
    "IM-03": {
      site: "C", kind: "quality", label: "Presse IM-03", tag: "IM03 rebuts", unit: "%", digits: 1, min: 0, max: 8,
      threshold: 3.0, thresholdLabel: "seuil qualité 3,0 % (avis Q3)",
      learn: "AB-021",
      // Share of parts rejected by the camera. Polypropylene caps, 4 500 parts per hour.
      nominal: [1.5, 1.4, 1.6, 1.5, 1.5, 1.6, 1.4, 1.5, 1.5, 1.6, 1.5, 1.4, 1.5, 1.6, 1.5, 1.5, 1.4, 1.6, 1.5, 1.5],
      drift: [1.5, 1.4, 1.6, 1.5, 1.5, 1.6, 1.5, 1.6, 1.7, 2.0, 2.5, 3.2, 3.9, 4.5, 5.0, 5.4, 5.7, 5.9, 6.0, 6.0],
      related: [{
        // Pellet temperature minus the dew point of the hall air (TT-0312 and humidity MT-0313).
        key: "margin", tag: "Calcul : TT-0311 − point de rosée", label: "Marge au point de rosée", unit: "K", digits: 1, min: -6, max: 6,
        nominal: [4.1, 4.0, 4.2, 4.1, 4.0, 3.9, 4.1, 4.2, 4.0, 4.1, 4.0, 3.9, 4.1, 4.0, 4.2, 4.1, 4.0, 4.1, 3.9, 4.0],
        drift: [3.9, 3.7, 3.4, 3.0, 2.5, 1.9, 1.2, 0.4, -0.5, -1.4, -2.3, -3.1, -3.8, -4.4, -4.8, -5.1, -5.3, -5.4, -5.4, -5.4]
      }, {
        key: "pellet", tag: "TT-0311", label: "Granulés en entrée de trémie", unit: "°C", digits: 1, min: 0, max: 10,
        nominal: [6.1, 6.0, 6.2, 6.1, 6.0, 6.1, 6.2, 6.0, 6.1, 6.0, 6.1, 6.2, 6.0, 6.1, 6.0, 6.1, 6.2, 6.1, 6.0, 6.1],
        drift: [6.2, 6.0, 5.7, 5.3, 4.9, 4.4, 3.9, 3.4, 3.0, 2.7, 2.4, 2.2, 2.1, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0]
      }],
      source: {
        sensor: "Caméra de contrôle en sortie de presse · granulés du silo extérieur SILO-2",
        plc: "Siemens S7-1500 (cellule IM-03)", link: "OPC UA · modèle PackML", short: "S7-1500 · PackML",
        address: "ns=4;s=IM03.Admin.ProdDefectiveCount[1].Count",
        levels: "N1 capteurs → N2 automate → N3 MES → N4 ERP (SAP CO11N, avis Q3)",
        norm: "Rebut interne moyen en injection : environ 2 %"
      }
    }
  };

  // One ticket template per asset. The ticket exists only when a detection rule fires.
  // lossPerHour: euros per hour of plant time while the ticket is open (synthetic, see the research file).
  // avoided: what a planned repair avoids, in physical terms (see store.avoided()). 0 = nothing is counted.
  const tickets = {
    "P-104": {
      id: "MT-0231", title: "Pompe P-104 : vibration en zone C",
      cause: "Usure précoce du roulement 6309 côté accouplement",
      proof: "4,9 mm/s : zone C de l’ISO 10816-7 (limite B/C 4,0). Roulement à 61 % de sa durée L10 (fiche) : fin de vie précoce. Palier TT-1042 encore à 71 °C : l’usure se voit en vibration avant la chaleur",
      action: "Remplacer le roulement au prochain arrêt, avant la zone D (6,6 mm/s)", confidence: 85, lossPerHour: 0, avoided: 0,
      measure: { label: "Vibration mesurée après intervention", unit: "mm/s", suggested: "2,0", max: 2.5 },
      antibody: {
        id: "AB-017", title: "Usure précoce du roulement 6309 de pompe centrifuge",
        signal: "Roulement 6309 au-delà de 2,44 milliards de tours (seuil du réseau) : vibration +1,0 mm/s et palier +1 °C au-dessus de leur base, encore sous l’alarme",
        action: "Remplacer le roulement côté accouplement", resultLabel: "Vibration ramenée de 7,1 à"
      }
    },
    "P-220": {
      id: "MT-0232", title: "Pompe P-220 : roulement 6309 en fin de vie précoce",
      cause: "Roulement 6309 côté accouplement en fin de vie précoce",
      proof: "Roulement à 2,72 milliards de tours, au-delà du seuil du réseau (2,44). Palier TT-2202 +3,5 °C et vibration 3,0 mm/s (+1,0 sur sa base, zone B) : profil AB-017, avant l’alarme",
      action: "Remplacer le roulement au prochain arrêt, avant l’alarme prévue par la tendance", confidence: 85, lossPerHour: 0,
      // Counted when the ticket is closed with a confirmed cause. Synthetic: a bearing that breaks in service
      // stops the line about 6 h and needs an emergency repair (6 h × 500 €/h + 1 200 € = 4 200 € with the demo costs).
      avoided: { title: "Casse de pompe évitée", detail: "Roulement changé à l’arrêt prévu, avant l’alarme", stop: 6, repair: 1 },
      measure: { label: "Vibration mesurée après intervention", unit: "mm/s", suggested: "1,9", max: 2.5 },
      antibody: {
        id: "AB-018", title: "Usure de roulement confirmée sur un 2e site",
        signal: "Profil AB-017 reconnu sur P-220 avant l’alarme",
        action: "Remplacement préventif du roulement", resultLabel: "Vibration ramenée de 3,4 à"
      }
    },
    "PH-07": {
      id: "MT-0229", title: "Sonde pH-07 : électrode fissurée probable",
      cause: "Verre de l’électrode fissuré par la soude chaude",
      proof: "Impédance du verre 19 MΩ (normale : 20–500) et mesure qui glisse de pH 10,5 vers 7. La régulation dose la soude au maximum",
      action: "Remplacer l’électrode par un verre pour milieu alcalin chaud, contrôler avec un pH labo", confidence: 80, lossPerHour: 9, avoided: 0,
      measure: { label: "Écart avec le pH labo après remplacement", unit: "pH", suggested: "0,1", max: 0.2 },
      antibody: {
        id: "AB-019", title: "Électrode pH fissurée en soude chaude",
        signal: "Impédance du verre < 20 MΩ et mesure qui glisse de plus de 2 pH vers 7",
        action: "Électrode remplacée par un verre pour milieu alcalin chaud", resultLabel: "Écart avec le pH labo ramené à"
      }
    },
    "C-12": {
      id: "MT-0230", title: "Compresseur C-12 : fuite d’air probable",
      cause: "Fuites sur le réseau d’air comprimé",
      proof: "Débit FT-1202 +15 % à production égale. Puissance spécifique stable (6,6 kW par m³/min) : la demande monte, le compresseur n’est pas usé",
      action: "Faire une ronde ultrason, réparer les fuites, contrôler le débit de nuit", confidence: 80, lossPerHour: 2, avoided: 0,
      measure: { label: "Débit mesuré après intervention", unit: "m³/min", suggested: "11,2", max: 11.8 },
      antibody: {
        id: "AB-020", title: "Fuite d’air confirmée sur C-12",
        signal: "Débit d’air +15 % au moins à production égale, puissance spécifique stable",
        action: "Fuites réparées après ronde ultrason", resultLabel: "Débit ramené à"
      }
    },
    "IM-03": {
      id: "MT-0233", title: "Presse IM-03 : rebuts en hausse",
      cause: "Condensation sur les granulés froids du silo extérieur (redoux humide)",
      proof: "Rebuts caméra 3,2 % (base 1,5 %). Granulés à 2,2 °C sous le point de rosée du hall (5,3 °C) depuis environ 7 h",
      action: "Réchauffer les granulés en trémie avant la presse, trier le lot bloqué (avis Q3)", confidence: 75, lossPerHour: 8, avoided: 0,
      measure: { label: "Taux de rebuts après intervention", unit: "%", suggested: "1,8", max: 2.5 },
      antibody: {
        id: "AB-021", title: "Gel du silo : condensation sur les granulés",
        signal: "Marge au point de rosée < +2 K pendant plus de 30 min, ligne en production : alerte avant les rebuts",
        action: "Réchauffer les granulés en trémie", resultLabel: "Rebuts ramenés à"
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
    parts: parts,
    experience: experience,
    tickets: tickets,

    baseAntibodies: [
      { id: "AB-016", origin: "C", title: "Fuite d’air comprimé", signal: "Débit d’air +18 % à production égale, puissance spécifique stable", action: "Ronde de détection ultrason, raccords remplacés", result: "Débit revenu au niveau de référence", sharedTo: ["A", "B"], validatedBy: "responsable utilités, site C" },
      { id: "AB-015", origin: "B", title: "Électrode pH abîmée par le produit", signal: "Impédance du verre < 20 MΩ et mesure qui glisse vers pH 7", action: "Remplacer l’électrode, vérifier sa compatibilité chimique", result: "Écart avec le pH labo sous 0,2 après remplacement", sharedTo: ["A", "C"], validatedBy: "instrumentiste, site B" }
    ],

    // Losses of the last 30 days before the demo starts (synthetic, basis in the research file).
    baseLosses: { air: 21300, vibration: 14900, sensor: 6400, quality: 1900 },

    // Avoided-loss ledger (store.avoided, store.worth). SYNTHETIC events and costs, not real gains.
    // Losses AVOIDED in the 30 days before the demo, one event per line, in physical terms:
    // stop = hours of line stop, repair = emergency repairs, kwh = electricity, soda = kg of caustic soda 50 %,
    // parts = parts not scrapped. days: days before the demo. kind: same keys as baseLosses.
    // Thanks to: "antibody" (a rule learned from another site) or "rule" (a base rule of the site, engine.js key).
    // The euros come only from "costs" below: with the demo costs the total is 17 800 €.
    // Basis and why each value is possible: docs/recherche/materiel-simule.md, section 6.
    avoidedBefore: [
      { id: "EV-07", days: 4, kind: "vibration", site: "B", machine: "Pompe P-231", title: "Casse de pompe évitée", detail: "Alarme à 4,5 mm/s : roulement changé à l’arrêt prévu", rule: "seuil", stop: 6, repair: 1 },
      { id: "EV-06", days: 7, kind: "quality", site: "C", machine: "Presse IM-01", title: "Rebuts évités", detail: "Cause réglée 20 h plus tôt : 4,5 % de rebut en moins sur 4 500 pièces/h", rule: "rebuts", parts: 4050 },
      { id: "EV-05", days: 11, kind: "air", site: "B", machine: "Réseau d’air comprimé", title: "Fuites d’air réparées tôt", detail: "10 kW de fuites, 20 jours avant la ronde ultrason prévue", antibody: "AB-016", kwh: 4800 },
      { id: "EV-04", days: 15, kind: "vibration", site: "C", machine: "Pompe P-305", title: "Casse de pompe évitée", detail: "Alarme à 4,5 mm/s : roulement changé à l’arrêt prévu", rule: "seuil", stop: 8, repair: 1 },
      { id: "EV-03", days: 19, kind: "sensor", site: "A", machine: "Sonde pH-02 du laveur", title: "Surdosage de soude évité", detail: "Électrode changée le jour même : 75 h de surdosage évitées à 22,8 kg/h", antibody: "AB-015", soda: 1710 },
      { id: "EV-02", days: 24, kind: "vibration", site: "A", machine: "Pompe P-108", title: "Casse de pompe évitée", detail: "Alarme à 4,5 mm/s : roulement changé à l’arrêt prévu", rule: "seuil", stop: 9, repair: 1 },
      { id: "EV-01", days: 27, kind: "air", site: "A", machine: "Réseau d’air comprimé", title: "Fuites d’air réparées tôt", detail: "15 kW de fuites, 3 semaines avant la ronde ultrason prévue", antibody: "AB-016", kwh: 7560 }
    ],

    // Money view of the ledger: one cost per physical quantity. SYNTHETIC demo values, not real costs:
    // the page says so, and each user can put the costs of his own site (max: the largest value accepted).
    costs: [
      { key: "stop", label: "Heure d’arrêt de ligne", unit: "€/h", value: 500, max: 10000000 },
      { key: "repair", label: "Surcoût d’une réparation en urgence", unit: "€/panne", value: 1200, max: 10000000 },
      { key: "kwh", label: "Prix du kWh", unit: "€/kWh", value: 0.15, max: 10 },
      { key: "soda", label: "Soude à 50 %", unit: "€/kg", value: 0.4, max: 100 },
      { key: "parts", label: "Pièce rebutée", unit: "€/pièce", value: 0.04, max: 10000 }
    ],

    // Pre-written explanations. Used when the AI is not configured or does not answer.
    fallbackExplanations: {
      "MT-0229": "L’impédance du verre de l’électrode AT-0701 est tombée à 19 MΩ, sous la plage normale de 20 à 500 MΩ, et la mesure glisse de pH 10,5 vers 7. Une membrane fissurée lit environ pH 7 : la régulation croit le laveur trop acide et dose la soude au maximum. Action conseillée : remplacer l’électrode par un verre adapté à la soude chaude, puis comparer avec un pH labo.",
      "MT-0230": "Le débit d’air FT-1202 monte de plus de 15 % alors que la production ne change pas. La puissance spécifique reste à 6,6 kW par m³/min : le compresseur n’est pas en cause, l’air part dans des fuites. Action conseillée : ronde ultrason, réparer les fuites, puis contrôler le débit de nuit.",
      "MT-0231": "La vibration de P-104 atteint 4,9 mm/s, en zone C de l’ISO 10816-7 (limite B/C 4,0 mm/s), après 48 h de hausse. La base de connaissance donne pour le roulement 6309 une durée L10 de 4,71 milliards de tours ; il en est à 2,87 milliards (61 %) : fin de vie précoce par rapport à la fiche. Le palier est encore à 71 °C : l’usure se voit en vibration avant la chaleur. Action conseillée : remplacer le roulement côté accouplement avant la zone D (6,6 mm/s).",
      "MT-0232": "Une autre usine du réseau a usé un roulement 6309 à 2,87 milliards de tours (données anonymisées, anticorps AB-017). Celui de P-220 en est à 2,72 milliards, au-delà du seuil de surveillance de 2,44. Son palier a pris +3,5 °C et la vibration +1,0 mm/s (3,0 mm/s, encore en zone B) : fin de vie précoce probable par rapport à la fiche (58 % de la L10). Action conseillée : remplacer le roulement au prochain arrêt, avant l’alarme.",
      "MT-0233": "La caméra de la presse IM-03 rejette 3,2 % des pièces au lieu de 1,5 %. Depuis environ 7 h, les granulés du silo extérieur (2,2 °C) sont sous le point de rosée du hall (5,3 °C) : l’eau condense sur les granulés et marque les pièces. Action conseillée : réchauffer les granulés en trémie et trier le lot bloqué."
    }
  };

  root.SYNESIS_DATA = data;
  if (typeof module !== "undefined" && module.exports) module.exports = data;
})(typeof window !== "undefined" ? window : globalThis);
