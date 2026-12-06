# Matériel simulé : valeurs et sources

Toutes les mesures de la démo sont **synthétiques**. Les sites, les machines, les tags et les montants sont fictifs.
Mais les **formats** (tags, automates, adresses OPC UA, niveaux ISA-95) et les **ordres de grandeur** (seuils, valeurs de panne) viennent de sources réelles, listées ici.

La confiance est notre estimation de la fiabilité de l'information (0 à 100 %). Sous 50 % : « à vérifier ».

## 1. Chaîne de mesure (pour tous les cas)

| Niveau ISA-95 | Dans la démo | Source | Confiance |
|---|---|---|---|
| N1 capteur | Transmetteur 4–20 mA HART ou sans fil | Siemens, *ISA-95 framework layers* | 85 % |
| N2 automate / SCADA | Siemens S7-1500 (OPC UA), Schneider M580 (Modbus TCP, port 502) | Siemens SIOS 109737901 ; Modbus TCP port 502 (norme Modbus) | 90 % |
| N3 MES / historien | Historien du site, moyenne 10 min | Siemens ISA-95 | 80 % |
| N4 ERP | SAP : déclaration CO11N, rebut, avis qualité Q3 | SAP Learning, SAP Help | 80 % |

- Format d'une adresse OPC UA sur S7-1500 : `ns=3;s="DB_P104"."VT_1041A"."PV"` (bloc de données, puis variable). Source : Siemens SIOS 109737901 et OPC 10000-6 §5.1.12 (NodeId en chaîne). Confiance 85 %.
- Lettres des tags (ISA-5.1) : A analyse, F débit, J puissance, P pression, T température, V vibration ; T = transmetteur en 2e lettre. Confiance 85 %.
- SYNESIS **lit** l'automate (OPC UA, Modbus TCP). Il n'écrit jamais dedans.

## 2. Pompes P-104 (site A) et P-220 (site B) : roulement usé

| Fait | Valeur | Source | Confiance |
|---|---|---|---|
| Norme qui s'applique aux pompes | ISO 10816-7 (et non plus ISO 10816-3) | Europump, *Guidelines on pump vibration*, 2013 | 90 % |
| Zones ISO 10816-7, catégorie I, ≤ 200 kW | A/B 2,5 · B/C 4,0 · C/D 6,6 mm/s (vitesse efficace) | Europump 2013 | 90 % |
| Alarme / arrêt conseillés | alarme ≤ 1,25 × B/C (≈ 5,0) ; arrêt ≈ 1,25 × C/D (≈ 8,3) | Europump 2013 | 85 % |
| Pompe en bon état | ≤ 3,0 mm/s (API 610, cité par Europump) | Europump 2013 | 85 % |
| Changement significatif (critère II) | 25 % de la limite B/C, soit 1,0 mm/s ici | ISO 10816 (via fabrico.io) | 65 % |
| Température de palier normale | 38–82 °C, souvent 60–71 °C | SKF Evolution, *What's normal* | 75 % |
| La température monte tard | Stades d'usure : vibration d'abord, chaleur à la fin | Reliabilityweb, *Bearing failure stages* | 75 % |
| Capteur sans fil | 1 mesure toutes les 1 à 60 min | Emerson AMS 9420, manuel | 90 % |

**Dans la démo :**

- P-104 : `VT-1041A` (vibration palier côté accouplement), `TT-1042` (température palier). Automate S7-1500, OPC UA.
- Base 2,0–2,2 mm/s (zone A). Dérive jusqu'à 7,1 mm/s (zone D) en 48 h.
- Règle de base : alarme à 4,5 mm/s (zone C, sous 1,25 × 4,0). Elle se déclenche à 4,9 mm/s. Le palier est encore à 71 °C : normal, comme dans la réalité (la chaleur arrive tard).
- Anticorps AB-017 : la vibration dépasse sa propre base de 1,0 mm/s (critère II), encore sous l'alarme. P-220 (`VT-2201A`, Schneider M580, Modbus TCP) est détectée à 3,0 mm/s, en zone B.
- Après remplacement du roulement, la mesure doit revenir en zone A (≤ 2,5 mm/s).

## 3. Compresseur C-12 (site C) : fuite d'air

| Fait | Valeur | Source | Confiance |
|---|---|---|---|
| Fuites dans un réseau mal entretenu | 20–30 % de la production du compresseur ; < 10 % si bien entretenu | Compressed Air Challenge, fiche 7 (2026) | 95 % |
| Coût d'une fuite | 1/4″ : 16 764 $/an ; 1/8″ : 4 190 $/an | Compressed Air Challenge, fiche 7 | 95 % |
| Puissance spécifique d'un compresseur à vis | ≈ 6,8 kW par m³/min (fiche CAGI) | BOGE, fiche CAGI | 95 % |
| Signature d'une fuite | Le débit monte à production égale ; la puissance spécifique reste stable ; la consommation ne baisse pas la nuit | Compressed Air Challenge, fiche 7 | 85 % |

**Dans la démo :**

- `FT-1202` débit (m³/min), `JT-1201` puissance (kW). Compresseur à vis à vitesse variable 90 kW, lu en Modbus TCP par son contrôleur.
- Base 11,2 m³/min pour 74 kW (6,6 kW par m³/min). Dérive : 13,2 m³/min pour 87 kW.
- Règle : débit +15 % ou plus, production stable (±5 %), puissance spécifique stable (±5 %). Si la puissance spécifique monte, c'est le compresseur qui s'use, pas une fuite.
- Perte : 13 kW de plus × 0,15 €/kWh ≈ **2 € par heure**. Prix de l'électricité : hypothèse, **à vérifier** (confiance 50 %).
- L'ancienne valeur « 12 € par minute » était fausse (720 €/h, soit environ 4,8 MW d'électricité). Corrigée.

## 4. Sonde pH-07 (site C) : électrode fissurée

| Fait | Valeur | Source | Confiance |
|---|---|---|---|
| Une membrane fissurée lit environ pH 7 | Le potentiel tombe vers 0 mV | Yokogawa, FAQ *Errors resulting from cracked membranes* | 85 % |
| Impédance normale du verre | 20–500 MΩ ; elle baisse avec l'âge ; très basse si fissure | Yokogawa, *Sensor diagnostics* | 80 % |
| Remplacer l'électrode | pente sous ~80–85 %, offset ≥ ±30 mV | Yokogawa ; Emerson, *pH best practices* (McMillan 2024) | 75 % |
| Durée de vie | 2–3 ans en bonnes conditions ; plus courte en soude chaude | Emerson 2024 ; Hamilton (à vérifier) | 60 % / 45 % |

**Dans la démo :**

- `AT-0701` pH d'un laveur de gaz à la soude (consigne pH 10,5). Diagnostic du transmetteur : impédance du verre.
- Dérive : l'impédance tombe de 180 à 4 MΩ ; la mesure glisse de 10,5 vers 7,1.
- Règle : impédance < 20 MΩ **et** mesure qui glisse de plus de 2 pH vers 7. Elle se déclenche à 19 MΩ et pH 8,1.
- Conséquence : la régulation voit un pH trop bas et dose la soude au maximum. Perte : hypothèse 15 L/h de soude 50 % en trop × 1,52 kg/L × 0,40 €/kg ≈ **9 € par heure** (prix de la soude **à vérifier**, confiance 45 %).
- Après remplacement : écart avec un pH labo ≤ 0,2.

## 5. Nouveau scénario d'hiver : « Gel du silo » (site C, presse IM-03)

| Fait | Valeur | Source | Confiance |
|---|---|---|---|
| Hiver dans le Nord | Lille-Lesquin, janvier : moyenne 4,1 °C, minimum moyen 1,7 °C, 10,2 jours de gel | Météo-France, fiche 59343001 | 95 % |
| Point de rosée du hall | 18 °C et 50 % HR → 7,4 °C ; 18 °C et 35 % HR → 2,3 °C | Formule de Magnus (calcul) | 95 % |
| Granulés froids + air humide = condensation | Granulés sortis d'un silo froid | UL Prospector ; Matsui | 90 % |
| Le PP aussi peut marquer | Eau de surface → traces (« splay ») même sur une résine non hygroscopique | Plastics Technology, *Water droplets in the feed throat* | 60 % |
| Rebut interne moyen en injection | ≈ 2 % | CanPlastics, *Measuring up* (2001) | 70 % |
| Compteur de rebuts de l'automate | `ProdDefectiveCount` (PackML, OPC 30050) ; compteurs de rejet (OPC 40200) | OPC Foundation | 90 % |
| Rebut dans l'ERP | CO11N (quantité bonne, rebut) ; avis qualité Q3 ; mise au rebut 551/553/555 | SAP Learning ; SAP Help | 80 % |

**Histoire (48 h, données synthétiques) :**

1. Nuit froide : les granulés de PP du silo extérieur descendent de 6 à 2 °C (`TT-0311`).
2. Redoux humide : l'air du hall passe de 35 à 50 % HR à 18 °C. Le point de rosée monte de 2,3 à 7,4 °C.
3. La marge (température granulés − point de rosée) passe de +3,9 K à −5,4 K. L'eau condense sur les granulés.
4. 2 à 4 h plus tard, la caméra de la presse rejette plus de pièces : 1,5 % → 6,0 %. L'automate compte (`IM03.Admin.ProdDefectiveCount[1].Count`, OPC UA).
5. Règle de base : rebut > 3 % → ticket (et avis Q3 dans l'ERP). Elle se déclenche à 3,2 %.
6. Le technicien réchauffe les granulés en trémie. Rebut ramené à 1,8 %. SYNESIS crée l'anticorps **AB-021**.
7. AB-021 : marge < +2 K pendant plus de 30 min, ligne en production → alerte **avant** les rebuts (5 mesures, soit 12 h, plus tôt dans la démo, quand les rebuts sont encore à 1,5 %). Un autre site avec un silo extérieur reçoit la règle avant son premier redoux.

**Limites à dire :**

- Un hall chauffé en hiver a un air sec. Le vrai risque est le jour de redoux : silo encore froid, air qui devient humide.
- Perte : 4,5 % de rebut en plus × 4 500 pièces/h × 0,04 €/pièce (matière + temps machine, hypothèse) ≈ **8 € par heure**. Le vrai coût est surtout le lot bloqué et le tri.

## 6. Pertes dans la démo

- Les montants sont **synthétiques** mais physiquement possibles. Calculs ci-dessus.
- Temps accéléré : 20 mesures = 48 h, soit 1 s ≈ 4,8 h. Une perte s'ajoute pendant au plus 48 h (la fenêtre affichée).
- Pompes : pas de perte qui court (la pompe tourne encore). Le gain vient de la casse évitée sur P-220 (4 200 €, synthétique).
- Base des 30 derniers jours (synthétique) : air 21 300 € (≈ 200 kW de fuites sur 3 sites), vibration 14 900 € (une casse de pompe), capteurs 6 400 €, rebuts 1 900 € (1,5 % × 108 000 pièces/j × 30 j × 0,04 €).

## 7. Corrélations de l'agent Diagnostic

L'agent Diagnostic compare le signal du ticket avec les autres mesures de la même machine, sur la même fenêtre (20 mesures, 48 h). Il calcule le coefficient de corrélation de Pearson **r** (de −1 à 1) avec `engine.correlate`. La phrase « Déduction » (`engine.deduce`) est écrite par règle à partir de ces nombres : ce n'est **pas** un texte d'IA. Le serveur ajoute les valeurs de r au contexte de l'IA (`correlationContext`) : l'explication IA (« Expliquer la cause ») s'appuie dessus.

| Cas | Mesures comparées | r à l'alerte (calculé) | Lecture | Source de la lecture | Confiance |
|---|---|---|---|---|---|
| P-104 | vibration `VT-1041A` / température palier `TT-1042` | 0,94 | Les deux montent sur le même palier : usure mécanique ; la chaleur arrive après la vibration | Reliabilityweb, *Bearing failure stages* | 75 % |
| P-220 | `VT-2201A` / `TT-2202` | 0,95 | Même profil, plus tôt (anticorps AB-017) | idem | 75 % |
| C-12 | débit `FT-1202` / puissance `JT-1201` ; cadence MES | 1,00 ; 0,22 | Plus d'air et plus de puissance sans plus de production : fuite | Compressed Air Challenge, fiche 7 | 85 % |
| PH-07 | pH `AT-0701` / impédance du verre | 0,88 | Une vraie baisse du pH ne change pas l'impédance du verre ; une impédance qui s'effondre = verre fissuré | Yokogawa, *Sensor diagnostics* | 80 % |
| IM-03 | rebuts / marge au point de rosée ; granulés `TT-0311` | −0,82 ; −0,74 | Les rebuts montent quand les granulés froids passent sous le point de rosée : condensation | UL Prospector ; Matsui | 90 % |

- Avec l'anticorps AB-021, l'alerte IM-03 arrive avant les rebuts : r est encore faible (−0,13). La déduction le dit : « les rebuts ne suivent pas encore… la marge tombe à … K ».
- Seuil |r| ≥ 0,6 pour écrire une déduction : **choix de conception** de la démo, pas une norme.
- Limites à dire : une corrélation ne prouve pas une cause. Ici, la règle et la connaissance métier donnent la cause ; r est une preuve de plus. Sur un vrai site, il faut plus de mesures et l'analyse du décalage dans le temps.
- r change avec chaque mesure : P-104 passe de 0,94 à l'alerte à 0,97 en fin de fenêtre ; P-220 de 0,95 à 0,97.

## 8. Base de connaissance (sans IA) : roulement 6309

La base de connaissance est écrite **avant** toute détection (`parts` et `experience` dans `demo/assets/data.js`). Les calculs sont des fonctions pures de `demo/assets/engine.js` : `bearingLife`, `bearingWatch`, `forecast`, `knowledge`, `knowledgeText`. Aucun de ces nombres ne vient de l'IA. L'IA reçoit le texte de `knowledgeText` et explique avec ces nombres.

Chaîne : pompe → palier côté accouplement → roulement 6309 → fiche (C) → durée L10 (ISO 281) → compteur d'heures de l'automate → part de la durée de vie déjà utilisée.

| Fait | Valeur | Source | Confiance |
|---|---|---|---|
| Charge dynamique de base du 6309 | C = 55,3 kN (une autre fiche SKF donne 58,5 kN ; la valeur dépend de la variante) | Fiche SKF (6309 MA/C3, SKF Explorer) et fiches distributeur, via RS Components | 80 % |
| Durée de base d'un roulement à billes | L10 = (C/P)³ millions de tours ; L10h = 16 667 / n × (C/P)³ (n en tr/min) | ISO 281 ; NSK ; Koyo | 95 % |
| Sens de L10 | Durée atteinte ou dépassée par 90 % d'un lot de roulements identiques | ISO 281:2007 ; NSK | 95 % |
| Durée modifiée | Lnm = a1 × aISO × L10 (fiabilité, lubrification, propreté). La démo utilise la L10 de base seulement | NSK | 90 % |
| Exigence pompes API 610 | L10 ≥ 25 000 h aux conditions nominales (≥ 16 000 h aux charges maximales) | Articles professionnels qui citent la norme (sources secondaires) | 75 % |
| Exigence pompes ANSI (ASME B73.1) | 17 500 h sur la plage de fonctionnement permise | Tableau comparatif mal extrait (source secondaire) | 55 % |

**Choix de la démo (synthétiques) :**

| Donnée | Valeur | Raison |
|---|---|---|
| Vitesse | 2 950 tr/min (pompe 2 pôles, 50 Hz), soit 177 000 tours/h | ordre de grandeur courant |
| Charge équivalente P | 3,3 kN | choisie pour que la L10 (≈ 26 600 h) soit proche de l'exigence API 610 |
| Compteur de P-104 | 16 200 h au début de la fenêtre | synthétique |
| Compteur de P-220 | 15 300 h au début de la fenêtre | synthétique |
| Retour réseau AB-017 : fin de vie | 2,874 milliards de tours (compteur de P-104 à l'alerte) | calculé |
| Seuil de surveillance | 85 % de cette fin de vie, soit 2,44 milliards de tours | **choix de conception**, pas une norme |
| Signature de température | palier +1 °C au-dessus de sa base | P-104 avait +1,07 °C quand sa vibration a pris +1,0 mm/s |

**Calculs (vérifiés avec le code, dimanche 6 décembre 04:40) :**

- L10 = (55,3 / 3,3)³ × 10⁶ ≈ **4,71 milliards de tours**, soit **≈ 26 600 h** à 2 950 tr/min.
- **P-104** à l'alerte (4,9 mm/s, règle de base) : compteur 16 238 h, soit 2,87 milliards de tours = **61 % de la L10**. Fin de vie précoce par rapport à la fiche. Le palier est encore à 71 °C.
- **P-220** à l'alerte préventive (3,0 mm/s, anticorps AB-017) : compteur 15 341 h, soit 2,72 milliards de tours = **58 % de la L10**, au-delà du seuil du réseau (2,44). Palier +3,5 °C, vibration +1,0 mm/s sur sa base.
- Règle AB-017 complète (`bearingWatch`) : vibration +1,0 mm/s sur sa propre base (critère II) **et** roulement au-delà de 2,44 milliards de tours **et** palier +1 °C sur sa base.
- Tendance (`forecast`) : pente des moindres carrés sur les 8 dernières mesures (1 mesure = 2,4 h d'usine), prolongée en ligne droite jusqu'à trois niveaux : alarme 4,5 mm/s, zone D 6,6 mm/s, arrêt conseillé 8,3 mm/s (1,25 × C/D, Europump). À l'alerte : P-104 → zone D ≈ 13 h, arrêt ≈ 26 h ; P-220 → alarme ≈ 33 h, zone D ≈ 80 h. La carte change avec chaque nouvelle mesure.
- Après remplacement : la carte affiche « Roulement neuf · compteur à 0 ».

**Limites à dire :**

- La L10 est une durée statistique : 10 % des roulements cassent avant. Une seule fin de vie à 61 % ne prouve pas un défaut de série. Dans la démo, le retour réseau vient d'**une seule** usine (`plants: 1`). Sur un vrai réseau, il faut plusieurs retours avant de baisser un seuil.
- La durée réelle dépend aussi de la lubrification, de la propreté, de l'alignement et de la température (durée modifiée Lnm). La charge P réelle se calcule pour chaque pompe.
- Une droite est simple. L'usure d'un roulement accélère souvent en fin de vie (Reliabilityweb, stades d'usure) : le temps réel avant l'alarme peut être plus court que la prévision (confiance 70 %).
- Le compteur d'heures vient de l'automate (synthétique ici). Il doit repartir à 0 à chaque changement de roulement.

## Liens

- Europump, *Guidelines on pump vibration* (2013) : https://www.europump.net/files/Publications/Guides/Guidelines%200n%20Pump%20Vibration%20First%20edition%20Final%20July%202013.pdf
- ISO 10816-7 / ISO 20816 : https://www.iso.org/standard/92744.html
- Critère II (25 %) : https://www.fabrico.io/blog/iso-10816-3-vibration-severity/
- SKF, température des roulements : https://evolution.skf.com/us/whats-normalthe-role-of-temperature-in-bearing-applications-3/
- Stades d'usure des roulements : https://reliabilityweb.com/articles/entry/vibration_analysis_reporting_-_bearing_failure_stages_responses
- Emerson AMS 9420 : https://emerson.com/documents/automation/manuals-guides-ams-9420-wireless-vibration-transmitter-reference-manual-ams-en-39472.pdf
- Compressed Air Challenge, fiche 7 (2026) : https://www.compressedairchallenge.org/data/sites/1/media/library/factsheets2026/fact-sheet-7-compressed-air-system-leaks_updated2026.pdf
- BOGE, fiche CAGI : https://support.boge.com/www/support/cagi.nsf/0/BE5D1C1A3C26F0CAC1257C0D00380C11/
- Yokogawa, membrane fissurée : https://www.yokogawa.com/us/library/resources/faqs/errors-resulting-from-cracked-membranes/
- Yokogawa, diagnostics : https://www.yokogawa.com/us/library/documents-downloads/technical-information/sensor-diagnostics/
- Emerson, *pH best practices* (2024) : https://emersonautomationexperts.com/wp-content/uploads/2024/10/MKOPSC-Symposium-2024-IAS-McMillan-pH-Best-Practices-Paper.pdf
- Siemens, OPC UA sur S7-1500 : https://support.industry.siemens.com/cs/ww/en/view/109737901
- OPC UA, NodeId : https://reference.opcfoundation.org/specs/OPC-10000-6/5.1.12
- PackML (OPC 30050) : https://reference.opcfoundation.org/specs/OPC-30050/6.3.4
- OPC 40200 : https://reference.opcfoundation.org/specs/OPC-40200/7.19
- Siemens, couches ISA-95 : https://www.siemens.com/en-us/technology/isa-95-framework-layers/
- Météo-France, Lille-Lesquin : https://donneespubliques.meteofrance.fr/FichesClim/FICHECLIM_59343001.pdf
- UL Prospector, séchage : https://ulprospector.ul.com/1551/pe-technology-drying-resin
- Plastics Technology : https://www.ptonline.com/news/water-droplets-in-the-feed-throat
- CanPlastics : https://www.canplastics.com/features/measuring-up/
- Covestro (PC < 0,02 %) : https://solutions.covestro.com/-/media/covestro/solution-center/brochures/pdf/cov-206_processing-information-for-automotive-lens.pdf
- SAP, avis qualité en production : https://learning.sap.com/learning-journeys/configuring-sap-s-4hana-quality-management/processing-quality-notifications-in-production
- SAP, sortie non planifiée : https://learning.sap.com/courses/inventory-management-in-sap-cloud-erp/posting-unplanned-goods-issue-1
- SAP Help, rebut : https://help.sap.com/doc/bd8bbf53f106b44ce10000000a174cb4/2.6/en-US/4300b753128eb44ce10000000a174cb4.html
- Fiche SKF 6309 MA/C3 (via RS Components) : https://docs.rs-online.com/92eb/A700000016223032.pdf
- Fiches distributeur 6309 (RS Components) : https://uk.rs-online.com/web/p/ball-bearings/2851181
- ISO 281:2007 : https://www.iso.org/standard/38102.html
- NSK, charges dynamiques et durée de vie : https://www.nsk.com/tools-resources/abc-bearings/dynamic-load-ratings-and-fatigue-life/
- Koyo, calcul de durée : https://koyo.jtekt.co.jp/en/support/bearing-knowledge/5-2000.html
- API 610, durée des roulements (secondaire) : https://www.pumpindustry.com.au/specifying-heavy-duty-pumps-for-critical-industries/
- Durée des roulements de pompe (secondaire) : https://www.pumpsandsystems.com/extending-life-pump-bearings
