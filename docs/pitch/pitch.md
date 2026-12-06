# Pitch

## Battle : 1 min problème + solution (à chronométrer)

> 11 % du chiffre d'affaires des 500 plus grandes entreprises du monde part dans les arrêts non planifiés (Siemens, 2024).
> Imaginez : une pompe casse sur un site du Hainaut. Le technicien trouve la cause en deux jours. Trois semaines plus tard, la même pompe casse sur un site à Dunkerque. Personne ne lui a dit.
> Combien de fois votre entreprise a-t-elle payé la même panne ?
>
> SYNESIS est le système immunitaire de l'industrie. Il détecte une dérive et crée le ticket. Le technicien règle la panne, et SYNESIS en fait un anticorps. Les autres sites le reçoivent et se protègent avant la casse. Les données restent sur chaque site : seules les leçons circulent.
> Une usine apprend. Toutes sont immunisées.

## Battle : 2 min de démo

0. **Avant.** Se connecter avec un compte équipe (ou le code e-mail Clerk). Ne pas utiliser « Tester sans compte » : il lance la visite guidée, faite pour les testeurs. Vue Manager : « Réinitialiser » (il remet aussi l’histoire de la battle si un scénario aléatoire tournait). Vérifier l’icône globe en haut à droite : un point qui bat = moteur edge en ligne (au survol : « Moteur edge · ville · ms »). Sinon « Moteur local » : la démo marche quand même, sans la synchro téléphone.
1. **Réseau (0:00).** Dire : « Données synthétiques, sites fictifs, temps accéléré : 1 seconde ≈ 5 heures » (l’écran ne l’affiche plus). L’accueil est un résumé simple : 3 cartes de site (valeur, état, courbe). Le détail est dans le ticket (étape 2). « Rejouer un incident » : la vibration de P-104 monte en direct sur la carte du site A. Le dock dit « Veille A · lit VT-1041A, TT-1042 sur l’automate S7-1500 ». Environ 8 s plus tard, à 4,9 mm/s (zone C de l’ISO 10816-7), l’agent Veille A (un objet serveur sur Cloudflare) déclenche sa règle : la vue d’alerte s’ouvre (« Alarme · Site A »). Dans le dock, l’orchestrateur crée un agent Diagnostic (il glisse depuis l’orchestrateur), qui corrèle vibration et température du palier (le journal du dock dit r = 0,94). Parler pendant la montée.
2. **Maintenance (0:30).** « Ouvrir le ticket » : le détail est ici. Montrer le chemin « Capteurs → Automate → Agent » (automate S7-1500 · OPC UA) et la carte « Corrélations · Agent Diagnostic » : r ≈ 0,94 sur 48 h à l’alerte, et la déduction (usure du roulement). Puis la carte « Base de connaissance · sans IA » : pompe → palier → roulement 6309 → fiche (C = 55,3 kN) → durée L10 de 4,71 milliards de tours (ISO 281). Le roulement en est à 61 % : « palier possiblement en fin de vie précoce par rapport à la fiche technique ». Dire : « Ce calcul vient de la fiche et du compteur de l’automate, pas de l’IA. » Option « waouh » : cliquer sur l’icône globe, un juré scanne le QR code et devient le technicien sur son téléphone. Sinon, sur l’écran : « Expliquer la cause », « Prendre en charge », « Clôturer et créer l’anticorps » (mesure 2,0 mm/s, retour en zone A). Le grand écran suit en direct. Montrer la carte « Sources » : automate, adresse OPC UA, niveaux ISA-95, température du palier encore normale à l’alerte (l’usure se voit en vibration avant la chaleur).
3. **Réseau (1:00).** « Partager avec les sites B et C » : une lumière part du site A vers le site B. Le site B surveille P-220 avec la nouvelle règle, en direct.
4. **Protégé (1:10).** Environ 8 s plus tard, le site B reconnaît le même profil sur P-220 à 3,0 mm/s et crée un ticket préventif, avant le seuil de 4,5. Ouvrir le ticket : la carte « Base de connaissance » montre le retour réseau (« données anonymisées de 1 autre usine, même roulement ») : fin de vie à 2,87 milliards de tours, surveiller dès 2,44. P-220 en est à 2,72 milliards et son palier a pris +3,5 °C. La prévision donne le temps avant l’alarme et avant la zone D (droite sur les 8 dernières mesures).
5. **Manager (1:40).** « Santé du réseau » : pannes, heures d’arrêt et pièces évitées sur 30 jours (événements synthétiques : le dire). Option : « Calculer en euros » montre 17 800 € avec des coûts modifiables (500 €/h d’arrêt, hypothèse basse) ; après la clôture du ticket préventif de P-220, il passe à 22 000 €. Anticorps reçus et envoyés, la règle AB-017. « Seule la règle quitte le site. »
6. **Option hiver (si une question sur la qualité).** Réseau, « Gel du silo (site C) » : un redoux humide, les granulés du silo extérieur passent sous le point de rosée du hall, la caméra de la presse IM-03 rejette 1,5 → 6 % des pièces (compteur de l’automate en OPC UA, rebut déclaré dans l’ERP SAP). Ticket à 3,2 %. L’anticorps AB-021 alerte ensuite sur la marge au point de rosée, avant les rebuts.

## Finale : 5 min

Suivre `demo/pitch.html` : problème → solution → démo live → pourquoi maintenant → positionnement → business model → équipe → closing.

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
