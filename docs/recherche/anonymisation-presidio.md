# Anonymisation des anticorps : Presidio

Décision d'équipe (dimanche 6 décembre 2026) : dans le produit réel, SYNESIS anonymise le texte des anticorps avec **Presidio** avant de les partager.

**Presidio n'est pas dans la démo.** Voir § 5. Ne jamais dire « la démo anonymise avec Presidio ». Un prototype hors ligne existe dans le dépôt : § 6 et `anonymisation/`.

La confiance est notre estimation de la fiabilité de l'information (0 à 100 %). Sous 50 % : « à vérifier ».

## 1. Le besoin

- Un anticorps contient des **champs structurés** : signal, seuils, type de pièce, durée de vie en tours, signature (par exemple +1,0 mm/s et +1 °C). SYNESIS choisit ces champs. Ils ne contiennent ni nom de site, ni mesure brute, ni nom de personne.
- Dans le produit réel, la cause, l'action et la note du technicien sont du **texte libre**. Ce texte peut contenir un nom, un téléphone, un e-mail, un lieu, un nom de site, un tag d'équipement ou un matricule.
- Ce texte doit être nettoyé **sur le site**, avant que l'agent Diffusion envoie l'anticorps aux autres sites.

## 2. Presidio : les faits

| Fait | Valeur | Source | Confiance |
|---|---|---|---|
| Fonction | Trouve et masque les données personnelles (PII) dans du texte et des images. Le projet se décrit comme « context aware, pluggable and customizable » | README officiel | 95 % |
| Licence | MIT (open source) | fichier LICENSE | 95 % |
| Gouvernance | Créé chez Microsoft, maintenant porté par une organisation communautaire, « Data Privacy Stack » (github.com/data-privacy-stack/presidio). Images Docker sur `ghcr.io/data-privacy-stack/presidio-*` ; les anciennes images MCR ne sont plus mises à jour | `docs/project_transition.md` | 90 % |
| Modules | analyzer (détection), anonymizer (masquage), image redactor (images), structured (tableaux) | README | 90 % |
| Détection | Modèle de langue (NER), expressions régulières, règles, somme de contrôle, mots de contexte. On peut ajouter ses propres reconnaisseurs | README | 90 % |
| Entités intégrées utiles ici | `PERSON`, `EMAIL_ADDRESS`, `PHONE_NUMBER`, `LOCATION` | `docs/supported_entities.md` | 95 % |
| Identifiants français | Aucun reconnaisseur propre à la France dans la liste officielle (il y en a pour d'autres pays) | `docs/supported_entities.md` | 85 % |
| Opérateurs | `replace`, `redact`, `hash` (SHA-256 ou SHA-512), `mask`, `encrypt` (réversible avec `decrypt` et la clé), `custom`, `keep` | `docs/anonymizer/index.md` | 95 % |
| Hachage | Sel aléatoire par défaut (depuis la version 2.2.361). Pour garder le même code pour la même valeur, il faut fournir un sel d'au moins 128 bits et le garder secret | `docs/anonymizer/index.md` | 90 % |
| Exécution | Python, PySpark, Docker, Kubernetes | README | 90 % |
| Langue | Configuration par défaut : anglais. Pour une autre langue : un moteur NLP (spaCy, Stanza ou transformers) avec un modèle de cette langue, et des reconnaisseurs et des mots de contexte adaptés | `docs/analyzer/languages.md` | 90 % |
| Limite | « no guarantee that Presidio will find all sensitive information » : il faut d'autres protections | README | 95 % |

## 3. Usage prévu dans SYNESIS

1. Le technicien clôture le ticket. Il valide la cause, l'action et le résultat mesuré.
2. L'agent Anticorps écrit la règle (champs structurés) et le texte.
3. **Sur le site**, Presidio analyse le texte et remplace les entités trouvées. Il tourne dans un conteneur Docker, sans accès à internet : le texte brut ne sort pas du site.
4. Un humain relit l'anticorps anonymisé et valide le partage.
5. L'agent Diffusion envoie l'anticorps aux autres sites.

**Entités :**

- Intégrées : `PERSON`, `EMAIL_ADDRESS`, `PHONE_NUMBER`, `LOCATION`.
- À écrire pour SYNESIS (reconnaisseurs propres) :
  - `SITE` : liste fermée des noms de sites et d'ateliers du client (liste de refus) ;
  - `ASSET_TAG` : tags ISA-5.1 et repères d'équipement (expression régulière, par exemple `P-104`, `VT-1041A`) ;
  - `EMPLOYEE_ID` : format du matricule du client (expression régulière et mots de contexte : « matricule », « badge ») ;
  - mots de contexte français pour les entités intégrées (« tél. », « portable », « courriel »).

**Opérateurs :**

- Par défaut `replace` : l'entité devient son type (`<PERSONNE>`, `<SITE>`).
- `hash` seulement si les sites receveurs doivent relier deux anticorps du même équipement. Alors : un sel secret, propre au client, gardé dans un coffre. Sans sel, une liste courte (des noms de sites) se retrouve par essai.

**Exemple (texte inventé) :**

- Avant : « Jean Dupont (06 00 00 00 00) a changé le roulement de P-104 à l'usine Nord. Graisse sale. »
- Après : « `<PERSONNE>` (`<TÉLÉPHONE>`) a changé le roulement de `<ÉQUIPEMENT>` à `<SITE>`. Graisse sale. »

La leçon technique (« graisse sale ») reste. L'identité part.

## 4. Limites à dire

- **Pas de garantie** (README) : Presidio peut manquer une entité. D'où la relecture humaine avant le partage. Les champs structurés de la règle ne passent pas par du texte libre.
- **Français** : il faut un modèle spaCy français et des reconnaisseurs adaptés. Le prototype (§ 6) le fait sur des notes inventées. Reste à tester sur de vraies notes de techniciens (chez un client pilote).
- **Faux positifs** : un tag ou un numéro de lot peut être pris pour un téléphone ou un identifiant. Il faut mesurer le taux d'erreur sur des exemples réels.
- **Ré-identification** : un texte technique peut suffire à reconnaître un site (un équipement rare, un incident connu). La relecture humaine reste nécessaire.
- **Exploitation** : un service Python de plus à installer et à mettre à jour sur chaque site.

## 5. Statut dans la démo

- **Pas de Presidio dans la démo.** Raisons :
  - Presidio est en Python ; le moteur de la démo est un Worker Cloudflare en JavaScript ;
  - les données de la démo sont synthétiques : aucun nom, aucun téléphone, aucune donnée personnelle ;
  - les textes des anticorps de la démo sont écrits à l'avance.
- Ce que la démo montre déjà : l'anticorps part **sans mesure brute et sans nom de site**. La carte « Base de connaissance » de P-220 dit « données anonymisées de 1 autre usine ».
- À dire au jury : « Dans le produit réel, le texte libre de l'anticorps passe par Presidio, sur le site, avant le partage. Un humain relit. »

## 6. Prototype hors ligne (`anonymisation/`)

Fait le dimanche 6 décembre 2026, 05:20. **Pas branché à la démo.** Détails, installation et commandes : `anonymisation/README.md`.

- Script Python : Presidio 2.2.366, spaCy 3.8.18, modèle français `fr_core_news_md` 3.8.0 (45,8 Mo ; environ 98 Mo à télécharger en tout).
- Reconnaisseurs : modèle spaCy (PER, LOC) ; e-mail et téléphone de Presidio (région FR) ; SYNESIS : `SITE` (liste des sites), `ASSET_TAG` → `<ÉQUIPEMENT>` (tags ISA-5.1, sauf `AB-`, `ISO-`…), `EMPLOYEE_ID` → `<MATRICULE>`, e-mail interne (`usine.local`, que Presidio rejette).
- Opérateur : `replace` avec des étiquettes françaises (`<PERSONNE>`, `<TÉLÉPHONE>`…). Les champs structurés passent sans changement. Chaque anticorps garde une trace : outil, modèle, nombre de remplacements, statut « à relire par un humain avant le partage ».
- **Constat 1** : le modèle français prenait des noms communs en majuscule pour des noms ou des lieux (« Débit », « Écart », « Lot », « ISO 10816-7 »). Filtre ajouté : garder seulement les noms propres (étiquette PROPN de spaCy) et rejeter une entité qui contient un chiffre. 38 remplacements sans le filtre, 31 avec.
- **Constat 2** : tldextract (utilisé par Presidio pour vérifier le domaine d'un e-mail) télécharge la liste publique des domaines au premier usage. Le script lui fait utiliser sa copie incluse : contrôle avec toutes les connexions réseau bloquées, 0 tentative, même résultat.
- Résultats sur 4 anticorps inventés (16 champs de texte) : noms, prénoms seuls, initiale + nom, matricules, téléphones, e-mails, sites, repères et ville masqués ; la leçon technique reste (6309, ISO 10816-7, AB-017, mesures).
- Tests : 18 ; 16 réussis, 2 échecs attendus (limites gardées dans le code) : un nom en minuscules (« vu avec dupont ») n'est pas trouvé ; « Rebuts » en début de phrase est masqué à tort.
- Pas masqués, par choix : noms d'entreprises, dates. Échantillon trop petit pour donner un taux d'erreur : à mesurer sur de vraies notes chez un client pilote.

## Liens

- Dépôt et README : https://github.com/data-privacy-stack/presidio
- Transition du projet : https://github.com/data-privacy-stack/presidio/blob/main/docs/project_transition.md
- Langues : https://github.com/data-privacy-stack/presidio/blob/main/docs/analyzer/languages.md
- Entités prises en charge : https://github.com/data-privacy-stack/presidio/blob/main/docs/supported_entities.md
- Opérateurs de l'anonymizer : https://github.com/data-privacy-stack/presidio/blob/main/docs/anonymizer/index.md
- Licence MIT : https://github.com/data-privacy-stack/presidio/blob/main/LICENSE
