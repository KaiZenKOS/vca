# Pertes industrielles et concurrence

La confiance est notre estimation de la fiabilité de l'information (0 à 100 %).

## Pertes

| Perte | Chiffre | Confiance | Source |
|---|---|---|---|
| Arrêts non planifiés | ~1 400 Md$/an, 11 % du CA des 500 plus grandes entreprises (8 % en 2019) | 85 % | Siemens, *True Cost of Downtime 2024* (181 entretiens ; Siemens vend de la maintenance) |
| Arrêt d'une ligne automobile | jusqu'à 2,3 M$/heure | 80 % | Siemens 2024 |
| Écart de TRS | typique 60–65 %, classe mondiale 85 % | 80 % | ifm, page OEE |
| TRS par secteur | discrète 65–75 %, auto 70–80 %, agroalimentaire 55–70 %, pharma 40–60 %, pétrole et gaz 65–80 % | 65 % | Tractian (blog d'éditeur) |
| Non-qualité | moyenne ~15 % du CA (5 à 35 %) | 70 % | IISE, *Measuring the cost of quality* |
| Visibilité sur la qualité | 31 % comprennent complètement l'impact des coûts de qualité | 70 % | ASQ 2025, cité par Reliable Media |
| Air comprimé | ~10 % de l'électricité d'un site ; fuites jusqu'à 20–30 % de la production du compresseur (systèmes mal entretenus) | 80 % | U.S. DOE |
| Perte de savoir | pas de chiffre fiable | 60 % | — |

## Gains de la maintenance prédictive

Siemens rapporte -50 % d'arrêts non planifiés et -40 % de coûts de maintenance chez les utilisateurs de maintenance prédictive (Siemens 2024, cité par Automation.com).

## Concurrence

- ARC Advisory classe comme « Factory Copilots » : Siemens, Schneider Electric, Rockwell Automation, Cognite, Sight Machine, Augmentir, etc.
- Siemens a présenté un agent qui passe « de l'assistance à l'exécution autonome » (Hannover Messe).
- Siemens permet déjà de codifier le savoir tacite (cas TotalEnergies).

**Limite commune :** chaque cerveau apprend dans une seule entreprise.

## Infrastructure européenne

- **Manufacturing-X** : écosystème de données industrielles avec souveraineté des données (BMWK, Fraunhofer).
- **Catena-X** : espace de données fédéré pour l'automobile.
- Un hackathon Manufacturing-X a démontré l'apprentissage fédéré : les données restent chez chaque participant.

**Mise à jour du 5 déc., 20h10 :** le partage entre usines existe déjà. iFactory vend de la maintenance prédictive multi-sites (« quand le moteur de l'usine A casse avec une signature de vibration, les autres usines apprennent à la surveiller »). L'apprentissage fédéré entre usines est un sujet de recherche et de vente actif.

**Notre angle (confiance : 60 %) :** ces systèmes partagent un modèle (poids opaques ou base centrale). SYNESIS partage des règles lisibles, validées par un humain, avec le résultat mesuré. À ne pas présenter comme « personne ne le fait ».

## Normes vérifiées

- ISA-101 (IHM haute performance) : fond gris, couleur réservée aux alarmes et aux états anormaux. Sources : blog ISA, ABB, control.com. Confiance : 90 %.
- ISO 10816-3 : zones de sévérité vibratoire en mm/s RMS ; 4,5 mm/s est une limite de zone B/C pour un groupe de machines. Confiance : 80 %.

## Liens

- https://ifactoryapp.com/blog/how-real-time-data-improves-plant-decisions
- https://blog.isa.org/the-high-performance-hmi
- https://developer.infomaniak.com/docs/api/post/1/ai/{product_id}/openai/chat/completions

- https://assets.new.siemens.com/siemens/assets/api/uuid:1b43afb5-2d07-47f7-9eb7-893fe7d0bc59/TCOD-2024_original.pdf
- https://www.ifm.com/fr/en/shared/landingpages/oee
- https://tractian.com/en/blog/world-class-oee
- https://iise.org/details.aspx?id=22118
- https://iac.tamu.edu/resources.html
- https://www.arcweb.com/node/163924
- https://www.siemens.com/industrial-copilot
- https://www.bundeswirtschaftsministerium.de/Redaktion/EN/Dossier/Manufacturing-x/about-manufacturing-x.html
- https://blogs.zeiss.com/digital-innovation/en/recap-thingkathon-x-dataspace-adoption/
