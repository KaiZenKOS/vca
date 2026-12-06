# Pitch

## Deux decks

| Deck | Adresse | Quand | Slides |
|---|---|---|---|
| Battle | `/pitch` | Dimanche 13h00, 1 min + 2 min de démo | 10 : la finale sans l'équipe, le business model ni la slide démo |
| Finale | `/finale` | Dimanche 15h30, 5 min de pitch (la démo est montrée à part) + 5 min de questions | 12 numérotées + 8 slides d'annexe sans numéro pour les questions (`/finale#13`) |

Navigation : flèche →, espace ou clic = slide suivante. Touche F = plein écran. `/finale#7` ouvre une slide précise.
Avant chaque passage : voir l'étape 0 de la démo (compte équipe, « Réinitialiser » dans Manager).

## Battle : 3 min au total

Ouvrir `/pitch` sur le poste du jury **avant** de parler (slide 1 : couverture). Une personne parle, une personne clique.

### 1 min : problème + solution (environ 140 mots, une slide toutes les 6 à 10 s)

| Temps | Slide | Texte |
|---|---|---|
| 0:00 | 2 · 11 % | « 11 % du chiffre d'affaires des 500 plus grandes entreprises part dans les arrêts non planifiés. Siemens, 2024. » |
| 0:08 | 3 · courbe | « Un cas : à Feluy, la vibration d'une pompe monte pendant 48 heures. Personne ne regarde. Elle casse. » |
| 0:16 | 4 · sans / avec | « Trois semaines plus tard, à Anvers, la même pompe casse. Combien de fois avez-vous payé la même panne ? Avec SYNESIS, l'alerte arrive 11 heures avant, et Anvers est prévenu. » |
| 0:30 | 5 · anticorps | « La solution du technicien devient un anticorps : une règle lisible, validée par un humain. » |
| 0:38 | 6 · six cas | « Pas seulement les pannes : air comprimé, capteurs, échangeurs… » |
| 0:44 | 7 · optimisation | « … et les bons réglages, comme la température d'un four. » |
| 0:50 | 8 · marché | « Un marché de 10 à 14 milliards de dollars, en croissance de 20 % par an. » |
| 0:54 | 9 · positionnement | « Les autres partagent un modèle opaque. Nous partageons des règles lisibles. » |
| 0:58 | 9 → onglet démo | « Je vous montre. » → passer à l'onglet de la démo, ouvert avant le passage |

À la fin de la démo : revenir à l'onglet du deck, slide 10 (closing), phrase finale.

### 2 min : démo (version de l'équipe, démo mise à jour)

0. **Avant.** Se connecter avec un compte équipe (ou le code e-mail Clerk). Ne pas utiliser « Tester sans compte » : il lance la visite guidée, faite pour les testeurs. Vue Manager : « Réinitialiser » (il remet aussi l’histoire de la battle si un scénario aléatoire tournait). Vérifier l’icône globe en haut à droite : un point qui bat = moteur edge en ligne (au survol : « Moteur edge · ville · ms »). Sinon « Moteur local » : la démo marche quand même, sans la synchro téléphone.
1. **Réseau (0:00).** Dire : « Données synthétiques, sites fictifs, temps accéléré : 1 seconde ≈ 5 heures » (l’écran ne l’affiche plus). L’accueil est un résumé simple : 3 cartes de site (valeur, état, courbe). Le détail est dans le ticket (étape 2). « Rejouer un incident » : la vibration de P-104 monte en direct sur la carte du site A. Le dock dit « Veille A · lit VT-1041A, TT-1042 sur l’automate S7-1500 ». Environ 8 s plus tard, à 4,9 mm/s (zone C de l’ISO 10816-7), l’agent Veille A (un objet serveur sur Cloudflare) déclenche sa règle : la vue d’alerte s’ouvre (« Alarme · Site A »). Dans le dock, l’orchestrateur crée un agent Diagnostic (il glisse depuis l’orchestrateur), qui corrèle vibration et température du palier (le journal du dock dit r = 0,94). Parler pendant la montée.
2. **Maintenance (0:30).** « Ouvrir le ticket » : le détail est ici. Montrer le chemin « Capteurs → Automate → Agent » (automate S7-1500 · OPC UA) et la carte « Corrélations · Agent Diagnostic » : r ≈ 0,94 sur 48 h à l’alerte, et la déduction (usure du roulement). Puis la carte « Base de connaissance · sans IA » : pompe → palier → roulement 6309 → fiche (C = 55,3 kN) → durée L10 de 4,71 milliards de tours (ISO 281). Le roulement en est à 61 % : « palier possiblement en fin de vie précoce par rapport à la fiche technique ». Dire : « Ce calcul vient de la fiche et du compteur de l’automate, pas de l’IA. » Option « waouh » : cliquer sur l’icône globe, un juré scanne le QR code et devient le technicien sur son téléphone. Sinon, sur l’écran : « Expliquer la cause », « Prendre en charge », « Clôturer et créer l’anticorps » (mesure 2,0 mm/s, retour en zone A). Le grand écran suit en direct. Montrer la carte « Sources » : automate, adresse OPC UA, niveaux ISA-95, température du palier encore normale à l’alerte (l’usure se voit en vibration avant la chaleur).
3. **Réseau (1:00).** « Partager avec les sites B et C » : une lumière part du site A vers le site B. Le site B surveille P-220 avec la nouvelle règle, en direct.
4. **Protégé (1:10).** Environ 8 s plus tard, le site B reconnaît le même profil sur P-220 à 3,0 mm/s et crée un ticket préventif, avant le seuil de 4,5. Ouvrir le ticket : la carte « Base de connaissance » montre le retour réseau (« données anonymisées de 1 autre usine, même roulement ») : fin de vie à 2,87 milliards de tours, surveiller dès 2,44. P-220 en est à 2,72 milliards et son palier a pris +3,5 °C. La prévision donne le temps avant l’alarme et avant la zone D (droite sur les 8 dernières mesures).
5. **Manager (1:40).** « Santé du réseau » : pannes, heures d’arrêt et pièces évitées sur 30 jours (événements synthétiques : le dire). Option : « Calculer en euros » montre 17 800 € avec des coûts modifiables (500 €/h d’arrêt, hypothèse basse) ; après la clôture du ticket préventif de P-220, il passe à 22 000 €. Anticorps reçus et envoyés, la règle AB-017. « Seule la règle quitte le site. »
6. **Option hiver (si une question sur la qualité).** Réseau, « Gel du silo (site C) » : un redoux humide, les granulés du silo extérieur passent sous le point de rosée du hall, la caméra de la presse IM-03 rejette 1,5 → 6 % des pièces (compteur de l’automate en OPC UA, rebut déclaré dans l’ERP SAP). Ticket à 3,2 %. L’anticorps AB-021 alerte ensuite sur la marge au point de rosée, avant les rebuts.

### Plan B

- L'IA ne répond pas : la page affiche une réponse préenregistrée et le dit. Dire : « Réponse préenregistrée, la clé API est en cours de test. » Continuer.
- Retard sur le chrono : sauter l’option « waouh » (QR code) et le détail de la base de connaissance.

## Finale : 5 min de pitch (sans démo)

Ouvrir `/finale` dans un onglet. La démo n'est pas dans ce deck : elle est montrée à part.

| Temps | Slide | Texte (à dire, pas à lire) |
|---|---|---|
| 0:00 | 1 · couverture | « Bonjour. Nous sommes SYNESIS, le système immunitaire de l'industrie. » |
| 0:10 | 2 · 11 % | « 11 % du chiffre d'affaires des 500 plus grandes entreprises part dans les arrêts non planifiés. Siemens, 2024. Celui qui le vit chaque jour : le responsable maintenance d'un groupe multi-sites. » |
| 0:30 | 3 · courbe P-104 | « Prenons un cas concret. Feluy, la pompe centrifuge P-104. Sa vibration monte pendant 48 heures. À 4,9 mm/s, elle entre en zone C de la norme ISO 10816-7. Personne ne regarde. À 7,1, la pompe casse. » |
| 1:00 | 4 · sans / avec | « Sans SYNESIS : deux jours de diagnostic, un rapport dans un dossier. Trois semaines plus tard, Anvers casse pour la même cause. Avec SYNESIS : l'alerte arrive 11 heures avant. Le technicien remplace le roulement. Sa solution devient un anticorps. Anvers voit le même profil à 3,0 mm/s et planifie l'arrêt avant la casse. » |
| 1:40 | 5 · anticorps | « Un anticorps, c'est une règle lisible : le signal, l'action, le résultat mesuré, qui l'a validé, où il est parti. Ce n'est pas une boîte noire. » |
| 2:05 | 6 · six cas | « Et ce n'est pas que les pannes : fuite d'air, capteur abîmé, gel du silo… Quatre de ces cas tournent déjà dans la démo. » |
| 2:25 | 7 · optimisation | « Deuxième cas : à Anvers, le responsable procédé baisse la consigne d'un four de 185 à 181 °C. Les lots restent conformes et le four brûle moins de gaz. SYNESIS le propose aux fours identiques de Feluy. C'est notre réponse au défi Company Brain : chacun trouve, comprend et agit plus vite. » |
| 2:55 | 8 · marché | « La maintenance prédictive pèse 10 à 14 milliards de dollars en 2025. Elle grandit de plus de 20 % par an, et les PME grandissent le plus vite. » |
| 3:15 | 9 · positionnement | « Les copilotes donnent un cerveau à une usine. Le prédictif multi-sites partage un modèle opaque. Nous partageons des règles validées par un humain, entre les sites. » |
| 3:40 | 10 · business model | « Un abonnement par site connecté. Prix envisagé : 990 € par mois. Nous commençons par un pilote sur deux sites reliés, comme Feluy et Anvers. Puis tout le groupe. Puis entre entreprises. Plus de sites, plus d'anticorps, plus de valeur. » |
| 4:15 | 11 · équipe | « Kevin, Augustin et Augustin. Trois développeurs, un produit qui tourne en 24 heures. » |
| 4:35 | 12 · closing | « Une panne ne devrait arriver qu'une fois. SYNESIS : une usine apprend, toutes sont immunisées. » |

### Questions du jury : annexe sans numéro

Après le closing, flèche → : la slide « Vos questions ». Cliquer sur la question posée ouvre la réponse. « ← Toutes les questions » revient à la liste. Accès direct : `/finale#13`.

| Question | Slide |
|---|---|
| Modèle économique (Business Model Canvas) | `#14` |
| Ça existe déjà ? | `#15` |
| Comment se brancher aux machines ? | `#16` |
| Et si un anticorps est faux ? | `#17` |
| Sécurité et souveraineté | `#18` |
| Combien ça rapporte au client ? (3 casses par an paient un site) | `#19` |
| Et la suite ? (feuille de route) | `#20` |

Règle : si vous êtes en retard, une phrase par slide pour 8 et 9. Le jury coupe à 5:00.

## Phrase clé

« Les copilotes IA donnent un cerveau à une usine. SYNESIS donne un système immunitaire à tout un réseau d'usines. »

## Règles

- Dire « données synthétiques » et « sites fictifs » au début de la démo : les écrans ne l’affichent plus (décision d’équipe). La diapositive « La démo » le garde.
- Accueil (page Réseau) : un résumé simple. Le détail (automate, température, roulement, corrélations, base de connaissance) est dans le ticket, page Maintenance (décision d’équipe, dimanche 07:30).
- Corrélations : « r est calculé en direct sur les 20 dernières mesures. La phrase de déduction vient de la règle. L’IA (bouton « Expliquer la cause ») reçoit ces corrélations et explique. » Ne pas dire que l’IA calcule r. Une corrélation n’est pas une cause : la règle et le technicien valident.
- Base de connaissance : « La durée de vie vient de la fiche du roulement (ISO 281) et du compteur de l’automate. Le retour réseau vient d’une autre usine, sans données brutes ni nom de site. Ce n’est pas de l’IA. » Le seuil de surveillance (85 % de la fin de vie vue sur le réseau) est un choix de conception : le dire si on le demande. Sources : `docs/recherche/materiel-simule.md` § 8.
- Anonymisation : « Dans le produit réel, le texte libre d’un anticorps (cause, action, note du technicien) passe par Presidio, un outil open source, sur le site, avant le partage. Un humain relit. » Presidio n’est **pas** dans la démo (données synthétiques, sans donnée personnelle) : ne jamais dire le contraire. Si on le demande : « Un prototype hors ligne est dans notre dépôt (`anonymisation/`). Sur des notes inventées, il masque noms, téléphones, e-mails, matricules et sites, et garde la leçon technique. » Voir `docs/recherche/anonymisation-presidio.md` § 6.
- Ne pas annoncer de gains inventés. Dire : « Le marché perd 11 % de son chiffre d'affaires. Notre démo montre comment nous attaquons cette perte. »
- Hébergement : « La démo tourne sur Cloudflare avec des données synthétiques. Le produit réel s'installe sur site ou chez un hébergeur européen. »
- Matériel : « Les valeurs sont synthétiques, mais les seuils et les formats sont réels : ISO 10816-7, OPC UA, Modbus, ISA-95. » Sources : `docs/recherche/materiel-simule.md`.

## Pitch 2 : le cerveau collectif (`/pitch2`, 13 slides)

Pour un passage où le jury connaît déjà le cas de la pompe. Le focus : le partage des leçons **entre entreprises**.

| Slide | Texte (à dire, pas à lire) |
|---|---|
| 1 · couverture | « SYNESIS, le cerveau collectif de l'industrie. » |
| 2 · rappel | « Vous l'avez vu : dans un groupe, Feluy apprend, Anvers est protégé. » |
| 3 · question | « Et si ça marchait entre entreprises ? La même pompe tourne chez vos voisins. La même panne aussi. » |
| 4 · seuls | « Aujourd'hui, chaque entreprise réapprend seule : quatre entreprises, quatre fois la même panne, quatre diagnostics. » |
| 5 · blocages | « Pourquoi personne ne partage ? Parce que les données, c'est le savoir-faire : secret industriel, concurrence, et pas de langage commun. » |
| 6 · principe | « Un cerveau partage des signaux, pas ses cellules. Chaque usine est un neurone : elle garde ses données. Le signal, c'est l'anticorps. » |
| 7 · reste / voyage | « Les mesures, les noms, les recettes restent dans l'usine. Seuls voyagent l'équipement, la signature, l'action et le résultat. » |
| 8 · exemple | « Le nom part, la leçon reste. Et la confiance monte quand d'autres usines confirment. » |
| 9 · règles | « Chaque entreprise choisit ce qu'elle partage, reçoit des tickets et jamais des ordres, et tout se retire. » |
| 10 · effet réseau | « Avec 8 entreprises, 28 liens. Chaque nouvelle usine reçoit tout ce que le réseau sait déjà. » |
| 11 · pourquoi maintenant | « Le Data Act s'applique depuis septembre 2025, et l'Europe construit ses espaces de données industriels. » |
| 12 · modèle | « 990 € par site et par mois. Et plus vous partagez, moins vous payez. » |
| 13 · closing | « Une panne. Toute l'industrie apprend. » |
