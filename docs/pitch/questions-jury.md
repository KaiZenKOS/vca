# Questions probables du jury (finale : 5 min de questions)

Règle : réponse courte (2 à 3 phrases), honnête, sans chiffre inventé. Si on ne sait pas, on le dit et on donne la piste.

## Idée et marché

**« Ça existe déjà, non ? »**
Oui, en partie. Des éditeurs vendent de la maintenance prédictive multi-sites (ex. iFactory) et l'apprentissage fédéré entre usines est un sujet de recherche. Eux partagent un modèle opaque. Nous partageons des règles lisibles, validées par un technicien, avec le résultat mesuré : on peut auditer chaque anticorps.

**« Qui paie ? »**
Le responsable maintenance ou fiabilité d'un groupe multi-sites. Modèle envisagé : abonnement par site connecté. *(Prix : à définir par l'équipe, ne pas inventer.)*

**« Pourquoi les PME ? »**
Les études de marché donnent aux PME la croissance la plus rapide en maintenance prédictive. Elles n'ont pas d'équipe data : des règles prêtes à l'emploi leur conviennent mieux qu'un modèle à entraîner.

**« Quelle taille de marché ? »**
Maintenance prédictive : entre 10 et 14 milliards de dollars en 2025 selon les cabinets, en croissance de plus de 20 % par an. Les estimations divergent : on donne la fourchette, pas un chiffre précis.

## Produit et technique

**« Les données sont réelles ? »**
Non. Sites fictifs et données synthétiques, c'est affiché sur chaque écran. Les mécanismes sont réels : vibration de pompe (zones ISO 10816-3), fuite d'air comprimé, capteur abîmé par un produit chimique.

**« Comment l'anticorps passe d'une usine à l'autre sans les données ? »**
L'anticorps contient la règle (signal, cause, action, résultat), pas les mesures brutes. Le site receveur applique la règle à ses propres données, en local. Dans la démo, le transfert est simulé.

**« Et si l'anticorps est faux ? »**
Il est validé par un humain avant le partage. Sur le site receveur, il crée un ticket, pas une action automatique. Évolution prévue : un indice de confiance qui baisse si l'action ne donne pas de résultat.

**« L'IA pilote les machines ? »**
Non. SYNESIS n'écrit jamais dans un automate. L'IA explique et propose ; le technicien décide et agit. C'est le principe de l'Industrie 5.0.

**« Quelle IA ? »**
Un modèle open source servi par Infomaniak, hébergé en Suisse, via une API compatible OpenAI. La clé reste côté serveur. Le navigateur n'envoie qu'un numéro de ticket, donc pas d'injection de prompt possible. Si l'API tombe, la démo affiche une réponse préenregistrée et le dit.

**« Pourquoi Vercel si vous parlez de souveraineté ? »**
La démo ne contient que des données synthétiques. Le produit réel s'installe sur site ou chez un hébergeur européen.

**« Comment vous vous connectez aux machines ? »**
Vision : protocoles industriels standards (OPC UA, MQTT) en lecture seule, dans un réseau segmenté. Pas implémenté dans le MVP.

## Ship Clean / sécurité

**« Qu'avez-vous fait pour la sécurité ? »**
Aucun secret dans le code. En-têtes de sécurité (CSP stricte sans script inline, HSTS, nosniff). Entrée de l'API validée par liste blanche, délai maximal de 8 s, erreurs sans détail technique. Aucune dépendance npm.

## Design

**« Pourquoi ces couleurs ? »**
Inspiré des écrans de supervision industrielle (norme ISA-101) : un fond neutre, et la couleur seulement quand il faut agir. Rouge = alarme, bleu = anticorps, vert = normal.
