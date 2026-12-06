# Pitch

## Deux decks

| Deck | Adresse | Quand | Slides |
|---|---|---|---|
| Battle | `/pitch` | Dimanche 13h00, 1 min + 2 min de démo | 10 : la finale sans l'équipe, le business model ni la slide démo |
| Finale | `/finale` | Dimanche 15h30, 5 min (démo comprise) + 5 min de questions | 13 : les 8 parties, avec deux cas d'usage (panne et optimisation) |

Navigation : flèche →, espace ou clic = slide suivante. Touche F = plein écran. `/finale#7` ouvre une slide précise.
Avant chaque passage : Manager → « Réinitialiser la démo ».

<<<<<<< Updated upstream
0. **Avant.** Se connecter avec un compte équipe (ou le code e-mail Clerk). Ne pas utiliser « Tester sans compte » : il lance la visite guidée, faite pour les testeurs. Vue Manager : « Réinitialiser » (il remet aussi l’histoire de la battle si un scénario aléatoire tournait). Vérifier l’icône globe en haut à droite : un point qui bat = moteur edge en ligne (au survol : « Moteur edge · ville · ms »). Sinon « Moteur local » : la démo marche quand même, sans la synchro téléphone.
1. **Réseau (0:00).** Dire : « Données synthétiques, sites fictifs, temps accéléré : 1 seconde ≈ 5 heures » (l’écran ne l’affiche plus). L’accueil est un résumé simple : 3 cartes de site (valeur, état, courbe). Le détail est dans le ticket (étape 2). « Rejouer un incident » : la vibration de P-104 monte en direct sur la carte du site A. Le dock dit « Veille A · lit VT-1041A, TT-1042 sur l’automate S7-1500 ». Environ 8 s plus tard, à 4,9 mm/s (zone C de l’ISO 10816-7), l’agent Veille A (un objet serveur sur Cloudflare) déclenche sa règle : la vue d’alerte s’ouvre (« Alarme · Site A »). Dans le dock, l’orchestrateur crée un agent Diagnostic (il glisse depuis l’orchestrateur), qui corrèle vibration et température du palier (le journal du dock dit r = 0,94). Parler pendant la montée.
2. **Maintenance (0:30).** « Ouvrir le ticket » : le détail est ici. Montrer le chemin « Capteurs → Automate → Agent » (automate S7-1500 · OPC UA) et la carte « Corrélations · Agent Diagnostic » : r ≈ 0,94 sur 48 h à l’alerte, et la déduction (usure du roulement). Puis la carte « Base de connaissance · sans IA » : pompe → palier → roulement 6309 → fiche (C = 55,3 kN) → durée L10 de 4,71 milliards de tours (ISO 281). Le roulement en est à 61 % : « palier possiblement en fin de vie précoce par rapport à la fiche technique ». Dire : « Ce calcul vient de la fiche et du compteur de l’automate, pas de l’IA. » Option « waouh » : cliquer sur l’icône globe, un juré scanne le QR code et devient le technicien sur son téléphone. Sinon, sur l’écran : « Expliquer la cause », « Prendre en charge », « Clôturer et créer l’anticorps » (mesure 2,0 mm/s, retour en zone A). Le grand écran suit en direct. Montrer la carte « Sources » : automate, adresse OPC UA, niveaux ISA-95, température du palier encore normale à l’alerte (l’usure se voit en vibration avant la chaleur).
3. **Réseau (1:00).** « Partager avec les sites B et C » : une lumière part du site A vers le site B. Le site B surveille P-220 avec la nouvelle règle, en direct.
4. **Protégé (1:10).** Environ 8 s plus tard, le site B reconnaît le même profil sur P-220 à 3,0 mm/s et crée un ticket préventif, avant le seuil de 4,5. Ouvrir le ticket : la carte « Base de connaissance » montre le retour réseau (« données anonymisées de 1 autre usine, même roulement ») : fin de vie à 2,87 milliards de tours, surveiller dès 2,44. P-220 en est à 2,72 milliards et son palier a pris +3,5 °C. La prévision donne le temps avant l’alarme et avant la zone D (droite sur les 8 dernières mesures).
5. **Manager (1:40).** « Santé du réseau » : pannes, heures d’arrêt et pièces évitées sur 30 jours (événements synthétiques : le dire). Option : « Calculer en euros » montre 17 800 € avec des coûts modifiables (500 €/h d’arrêt, hypothèse basse) ; après la clôture du ticket préventif de P-220, il passe à 22 000 €. Anticorps reçus et envoyés, la règle AB-017. « Seule la règle quitte le site. »
6. **Option hiver (si une question sur la qualité).** Réseau, « Gel du silo (site C) » : un redoux humide, les granulés du silo extérieur passent sous le point de rosée du hall, la caméra de la presse IM-03 rejette 1,5 → 6 % des pièces (compteur de l’automate en OPC UA, rebut déclaré dans l’ERP SAP). Ticket à 3,2 %. L’anticorps AB-021 alerte ensuite sur la marge au point de rosée, avant les rebuts.
=======
## Battle : 3 min au total
>>>>>>> Stashed changes

Ouvrir `/pitch` sur le poste du jury **avant** de parler (slide 1 : couverture). Une personne parle, une personne clique.

### 1 min : problème + solution (environ 140 mots, une slide toutes les 6 à 10 s)

| Temps | Slide | Texte |
|---|---|---|
| 0:00 | 2 · 11 % | « 11 % du chiffre d'affaires des 500 plus grandes entreprises part dans les arrêts non planifiés. Siemens, 2024. » |
| 0:08 | 3 · courbe | « Un cas : à Feluy, la vibration d'une pompe monte pendant 48 heures. Personne ne regarde. Elle casse. » |
| 0:16 | 4 · sans / avec | « Trois semaines plus tard, à Anvers, la même pompe casse. Combien de fois avez-vous payé la même panne ? Avec SYNESIS, l'alerte arrive 13 heures avant, et Anvers est prévenu. » |
| 0:30 | 5 · anticorps | « La solution du technicien devient un anticorps : une règle lisible, validée par un humain. » |
| 0:38 | 6 · six cas | « Pas seulement les pannes : air comprimé, capteurs, échangeurs… » |
| 0:44 | 7 · optimisation | « … et les bons réglages, comme la température d'un four. » |
| 0:50 | 8 · marché | « Un marché de 10 à 14 milliards de dollars, en croissance de 20 % par an. » |
| 0:54 | 9 · positionnement | « Les autres partagent un modèle opaque. Nous partageons des règles lisibles. » |
| 0:58 | 9 → onglet démo | « Je vous montre. » → passer à l'onglet de la démo, ouvert avant le passage |

À la fin de la démo : revenir à l'onglet du deck, slide 10 (closing), phrase finale.

### 2 min : démo

| Temps | Écran | Clic | Texte |
|---|---|---|---|
| 1:00 | Réseau | « Simuler une dérive » | « Trois sites fictifs, données synthétiques. Sur le site A, la vibration de la pompe P-104 passe à 7,1 mm/s. Le seuil est 4,5. SYNESIS crée le ticket. » |
| 1:20 | Réseau | « Clôturer le ticket » | « Le technicien remplace le roulement : 2,0 mm/s. SYNESIS crée l'anticorps AB-017 et l'envoie aux autres sites. » |
| 1:35 | Réseau | « Partager l'anticorps » | « Le site B reconnaît la même signature sur sa pompe P-220. Il crée un ticket préventif, avant la panne. » |
| 1:50 | Maintenance | « Expliquer la cause » sur MT-0232 | « Le technicien du site B voit le ticket. L'IA explique la cause en langage simple. C'est un modèle européen. Le navigateur envoie seulement un numéro de ticket. » |
| 2:15 | Maintenance | « Prendre en charge » puis « Clôturer et créer l'anticorps » | « Il intervient et clôture. Une deuxième usine confirme la leçon. » |
| 2:30 | Manager | clic sur l'anticorps AB-017 | « Le manager voit chaque anticorps : le signal, l'action, le résultat, les sites qui l'ont reçu. Tout est lisible. L'IA ne pilote jamais une machine : un humain décide. » |
| 2:50 | Manager | — | « Une panne ne devrait arriver qu'une fois. SYNESIS. » |

### Plan B

- L'IA ne répond pas : la page affiche une réponse préenregistrée et le dit. Dire : « Réponse préenregistrée, la clé API est en cours de test. » Continuer.
- Retard sur le chrono : sauter l'étape 2:15 (Prendre en charge / Clôturer).

## Finale : 5 min (démo comprise)

Ouvrir `/finale` dans un onglet. La slide 8 ouvre la démo dans un **nouvel onglet** : après la démo, fermer cet onglet et revenir au deck.

| Temps | Slide | Texte (à dire, pas à lire) |
|---|---|---|
| 0:00 | 1 · couverture | « Bonjour. Nous sommes SYNESIS, le système immunitaire de l'industrie. » |
| 0:05 | 2 · 11 % | « 11 % du chiffre d'affaires des 500 plus grandes entreprises part dans les arrêts non planifiés. Siemens, 2024. Celui qui le vit chaque jour : le responsable maintenance d'un groupe multi-sites. » |
| 0:20 | 3 · courbe P-104 | « Prenons un cas concret. Feluy, la pompe centrifuge P-104. Sa vibration monte pendant 48 heures. À 4,5 mm/s, elle sort de la zone normale de la norme ISO 10816-3. Personne ne regarde. À 7,1, la pompe casse. » |
| 0:45 | 4 · sans / avec | « Sans SYNESIS : deux jours de diagnostic, un rapport dans un dossier. Trois semaines plus tard, Anvers casse pour la même cause. Avec SYNESIS : l'alerte arrive 13 heures avant. Le technicien remplace le roulement. Sa solution devient un anticorps. Anvers voit la même signature et planifie l'arrêt avant la casse. » |
| 1:15 | 5 · anticorps | « Un anticorps, c'est une règle lisible : le signal, l'action, le résultat mesuré, qui l'a validé, où il est parti. Ce n'est pas une boîte noire. » |
| 1:35 | 6 · six cas | « Et ce n'est pas que les pannes. Toute bonne solution devient un anticorps : fuite d'air, capteur abîmé, échangeur encrassé, température de four, purgeur de vapeur. Trois sont déjà dans la démo. » |
| 1:50 | 7 · optimisation | « Deuxième cas : à Anvers, le responsable procédé baisse la consigne d'un four de 185 à 181 °C. Les lots restent conformes et le four brûle moins de gaz. SYNESIS le propose aux fours identiques de Feluy. C'est notre réponse au défi Company Brain : chacun trouve, comprend et agit plus vite. » |
| 2:10 | 8 · démo | clic « Lancer la démo » → version courte : Réseau (3 clics), Maintenance (« Expliquer la cause »), Manager (AB-017). Revenir à l'onglet du deck. |
| 3:40 | 9 · marché | « La maintenance prédictive pèse 10 à 14 milliards de dollars en 2025. Elle grandit de plus de 20 % par an, et les PME grandissent le plus vite. » |
| 3:55 | 10 · positionnement | « Les copilotes donnent un cerveau à une usine. Le prédictif multi-sites partage un modèle opaque. Nous partageons des règles validées par un humain, entre les sites. » |
| 4:15 | 11 · business model | « Un abonnement par site connecté. Prix envisagé : 990 € par mois. Nous commençons par un pilote sur deux sites reliés, comme Feluy et Anvers. Puis tout le groupe. Puis entre entreprises. Plus de sites, plus d'anticorps, plus de valeur. » |
| 4:40 | 12 · équipe | « Kevin, Augustin et Augustin. Trois développeurs, un produit qui tourne en 24 heures. » |
| 4:50 | 13 · closing | « Une panne ne devrait arriver qu'une fois. SYNESIS : une usine apprend, toutes sont immunisées. Testez la démo. » |

Règle : si la démo prend du retard, couper le texte des slides 8 et 9 à une phrase chacune. Le jury coupe à 5:00.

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
