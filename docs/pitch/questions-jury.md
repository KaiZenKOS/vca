# Questions probables du jury (finale : 5 min de questions)

Règle : réponse courte (2 à 3 phrases), honnête, sans chiffre inventé. Si on ne sait pas, on le dit et on donne la piste.

## Idée et marché

**« Ça existe déjà, non ? »**
Oui, en partie. Des éditeurs vendent de la maintenance prédictive multi-sites (ex. iFactory) et l'apprentissage fédéré entre usines est un sujet de recherche. Eux partagent un modèle opaque. Nous partageons des règles lisibles, validées par un technicien, avec le résultat mesuré : on peut auditer chaque anticorps.

**« Qui paie ? »**
Le responsable maintenance ou fiabilité d'un groupe multi-sites, par exemple un groupe comme TotalEnergies (Feluy et Anvers). Prix envisagé : 990 € par site et par mois. Repère : des offres de surveillance à distance se vendent de 695 à 1 295 € par site et par mois (grille publique sur G2). C'est une hypothèse, pas un prix validé avec un client.

**« Pourquoi les PME ? »**
Les études de marché donnent aux PME la croissance la plus rapide en maintenance prédictive. Elles n'ont pas d'équipe data : des règles prêtes à l'emploi leur conviennent mieux qu'un modèle à entraîner.

**« Quelle taille de marché ? »**
Maintenance prédictive : entre 10 et 14 milliards de dollars en 2025 selon les cabinets, en croissance de plus de 20 % par an. Les estimations divergent : on donne la fourchette, pas un chiffre précis.

**« Vous travaillez avec TotalEnergies ? »**
Non. C'est une cible. Le scénario Feluy / Anvers est imaginé pour illustrer le problème. Nous n'avons aucun contact ni aucune donnée de TotalEnergies.

## Produit et technique

**« Les données sont réelles ? »**
Non. Sites fictifs et données synthétiques : nous le disons au début de la démo et la diapositive « La démo » l'affiche. Les mécanismes, les seuils et les formats sont réels : zones de vibration ISO 10816-7 pour les pompes, fuite d'air comprimé, verre de pH fissuré, rebuts au point de rosée, adresses OPC UA et Modbus. Sources : `docs/recherche/materiel-simule.md`.

**« Comment l'anticorps passe d'une usine à l'autre sans les données ? »**
L'anticorps contient la règle (signal, cause, action, résultat), pas les mesures brutes. Dans la démo, un moteur serveur sur Cloudflare (un agent par site) envoie la règle aux autres sites. Chaque agent de site l'applique à ses propres mesures, synthétiques ici.

**« Et les données personnelles, dans les notes des techniciens ? »**
Dans le produit réel, le texte libre d'un anticorps (cause, action, note) passe par Presidio avant le partage : un outil open source (licence MIT) qui trouve et masque les noms, téléphones, e-mails et lieux, plus nos propres motifs (noms de sites, tags, matricules). Il tourne sur le site : le texte brut ne sort pas. Presidio ne garantit pas de tout trouver, donc un humain relit avant le partage. Ce n'est pas dans la démo (données synthétiques, sans donnée personnelle), mais un prototype hors ligne est dans notre dépôt (`anonymisation/`), testé sur des notes inventées.

**« Pourquoi Presidio ? »**
Open source, utilisable hors ligne sur le site, et extensible avec nos propres règles. Créé chez Microsoft, il est maintenant porté par un projet communautaire (« Data Privacy Stack »). Limite connue : il est configuré pour l'anglais par défaut ; le français demande un modèle de langue et des règles adaptées. Sur notre prototype, le modèle français prenait des mots comme « Débit » pour des noms : nous avons ajouté un filtre. Il reste à mesurer les erreurs sur de vraies notes, chez un client pilote.

**« La prévision de fin de vie, c'est de l'IA ? »**
Non. La base de connaissance est écrite avant : pompe → roulement 6309 → fiche du fabricant (C = 55,3 kN) → durée L10 selon l'ISO 281. Le compteur d'heures de l'automate donne le nombre de tours ; la tendance est une droite sur les 8 dernières mesures. L'IA explique ensuite avec ces nombres, elle ne les calcule pas.

**« 61 % de la L10, c'est grave ? »**
La L10 est la durée que 90 % des roulements atteignent ou dépassent : 10 % cassent avant. Une fin de vie à 61 % est donc précoce mais possible. SYNESIS ne dit pas pourquoi ; il le constate, alerte et partage la leçon.

**« Une seule usine suffit pour changer un seuil ? »**
Dans la démo, le retour réseau vient d'une seule usine, et l'écran le dit (« 1 autre usine »). Le seuil de surveillance (85 % de la fin de vie vue) est un choix de conception, pas une norme. Sur un vrai réseau, il faut plusieurs retours avant de baisser un seuil, et l'alerte reste un ticket préventif, pas un arrêt.

**« Et si l'anticorps est faux ? »**
Il est validé par un humain avant le partage. Sur le site receveur, il crée un ticket, pas une action automatique. Évolution prévue : un indice de confiance qui baisse si l'action ne donne pas de résultat.

**« L'IA pilote les machines ? »**
Non. SYNESIS n'écrit jamais dans un automate. L'IA explique et propose ; le technicien décide et agit. C'est le principe de l'Industrie 5.0.

**« Quelle IA ? »**
Sur Cloudflare : Mistral Small 3.1 (modèle de Mistral AI) via Workers AI, ou un fournisseur compatible OpenAI s'il est configuré (Infomaniak en Suisse, Mistral en Europe). La clé reste côté serveur. Le navigateur n'envoie qu'un numéro de ticket : le serveur écrit lui-même la demande à l'IA, donc pas d'injection de prompt par le navigateur. Si l'IA ne répond pas, l'écran affiche le texte écrit pour la règle, avec le label « explication de la règle », jamais « IA ».

**« Pourquoi Cloudflare si vous parlez de souveraineté ? »**
La démo ne contient que des données synthétiques. Le produit réel s'installe sur site ou chez un hébergeur européen.

**« Comment vous vous connectez aux machines ? »**
Vision : protocoles industriels standards (OPC UA, Modbus TCP, MQTT) en lecture seule, dans un réseau segmenté. La démo montre les vrais formats (adresse OPC UA, registre Modbus, niveaux ISA-95), mais les mesures sont simulées : pas de connexion réelle dans le MVP.

## Ship Clean / sécurité

**« Qu'avez-vous fait pour la sécurité ? »**
Aucun secret dans le code : les clés sont dans les variables d'environnement du serveur. En-têtes de sécurité (CSP stricte sans script inline, HSTS, nosniff). Entrée de l'API validée par liste blanche, délai maximal de 8 s (9 s pour Workers AI), erreurs sans détail technique. Le site n'a aucune dépendance npm ; le moteur utilise seulement Wrangler, l'outil de Cloudflare, en développement.

**« Qui peut entrer dans l’app ? »**
Chaque page de l’app et le lien temps réel demandent une session. Le Worker Cloudflare vérifie la session avant de servir la page. Trois accès : un code par e-mail (Clerk, sans mot de passe ; le serveur vérifie la signature du jeton Clerk), un compte équipe (mot de passe haché en PBKDF2 dans un secret Cloudflare), et « Tester sans compte » (2 h, un réseau privé tiré au hasard). Les essais de connexion sont limités par adresse IP. Aucun secret dans le code ni dans le navigateur.

**« Les pertes évitées, ce sont de vrais chiffres ? »**
Non. Les événements sont synthétiques, et nous le disons. Nous montrons d’abord des quantités physiques (heures d’arrêt, pièces, kWh, soude). Le calcul en euros est une option, avec des coûts que l’industriel remplace par les siens. La formule de chaque ligne est à l’écran.

**« Les scénarios aléatoires sont-ils inventés ? »**
Les valeurs sont synthétiques, mais chaque variante est calculée et vérifiée : zones ISO 10816-7, durée L10 du roulement (ISO 281), températures, corrélations. Un script vérifie chaque nombre de chaque texte (plus de 10 000 contrôles). La variante avec un moteur 4 pôles est à confirmer (confiance 70 %).

## Design

**« Pourquoi ces couleurs ? »**
Inspiré des écrans de supervision industrielle (norme ISA-101) : un fond neutre, et la couleur seulement quand il faut agir. Rouge = alarme, violet = anticorps, neutre = normal.
