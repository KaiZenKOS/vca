# Anonymisation des anticorps : prototype Presidio

**Statut : prototype hors ligne, pas branché à la démo.** La démo web n'utilise pas Presidio.
Testé le dimanche 6 décembre 2026, sous Windows, avec Python 3.13.5, Presidio 2.2.366, spaCy 3.8.18 et le modèle français `fr_core_news_md` 3.8.0.

Faits et sources sur Presidio : [`docs/recherche/anonymisation-presidio.md`](../docs/recherche/anonymisation-presidio.md).

## Ce que fait le script

- Il lit des anticorps en JSON (une liste, ou un objet avec la clé `anticorps`).
- Il anonymise **seulement le texte libre** : `cause`, `action`, `note`, `resultat` (réglage `champs_texte`). Les champs structurés (`id`, `titre`, `signal`, `piece`, `mesure`) passent sans changement.
- Il garde la leçon technique : 6309, SKF 6309-2Z/C3, ISO 10816-7, AB-017, « graisse noire », 2,0 mm/s.
- Il écrit le JSON anonymisé (ce qui serait partagé). Chaque anticorps reçoit une trace `anonymisation` : outil, modèle, nombre de remplacements par type, statut « à relire par un humain avant le partage ».
- Il affiche une **revue avant / après** pour l'humain qui valide le partage. La revue montre les valeurs trouvées : elle reste sur le site, elle ne va pas dans le JSON.
- Le texte ne quitte pas la machine : aucun appel réseau pendant l'analyse (contrôlé, voir « Résultats »).

## Ce qui est masqué, et comment

| Étiquette | Donnée | Méthode |
|---|---|---|
| `<PERSONNE>` | nom, prénom seul, initiale + nom | modèle spaCy français (entité PER), avec le filtre SYNESIS ci-dessous |
| `<LIEU>` | ville, lieu | modèle spaCy français (entité LOC), avec le même filtre |
| `<E-MAIL>` | adresse e-mail | `EmailRecognizer` de Presidio, plus un motif SYNESIS pour les domaines internes (`usine.local`), que Presidio rejette |
| `<TÉLÉPHONE>` | numéro de téléphone | `PhoneRecognizer` de Presidio (bibliothèque phonenumbers, région FR) |
| `<SITE>` | site, usine | liste de refus (`sites` dans `config.json`) |
| `<ÉQUIPEMENT>` | tag ISA-5.1, repère, numéro de ticket | expression régulière (`regex_equipement`), sauf `AB-`, `ISO-`, `API-`, `EN-`, `NF-`, `IEC-`, `DIN-` |
| `<MATRICULE>` | matricule | expression régulière (`regex_matricule`, par défaut « E » + 5 chiffres) et mots de contexte (« matricule », « badge ») |

**Filtre SYNESIS sur le modèle français** (`FrenchNerRecognizer` dans `anonymise.py`). Sur nos exemples, le modèle prenait des noms communs en majuscule pour des noms ou des lieux : « Débit », « Écart », « Lot », « Électrode », « ISO 10816-7 ». Le filtre garde seulement les noms propres d'une entité (étiquette PROPN de spaCy) : « laboratoire de Lille » devient « laboratoire de `<LIEU>` ». Il rejette une entité qui contient un chiffre : les repères et les numéros sont le travail des motifs. Sur les 4 anticorps : 38 remplacements sans le filtre, 31 avec, et la leçon reste lisible.

## Installation (une fois, PowerShell)

```powershell
cd anonymisation
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
```

- Téléchargement : environ 98 Mo, dont 45,8 Mo pour le modèle français.
- Place sur le disque : environ 356 Mo (dossier `.venv`, ignoré par git).
- Après l'installation, le script n'a plus besoin du réseau.

## Utilisation

Revue avant / après, puis écriture de `exemples\anticorps.anonymise.json` :

```powershell
.venv\Scripts\python anonymise.py exemples\anticorps.json
```

Un seul texte :

```powershell
.venv\Scripts\python anonymise.py --texte "Jean Dupont a changé le roulement de P-104."
```

Tests (18 tests, environ 15 s) :

```powershell
.venv\Scripts\python -m unittest -v test_anonymise
```

Autres options : `-o fichier.json` (sortie), `--sans-revue`, `--config autre.json`.

Exemple de revue (anticorps AB-020, données inventées) :

```text
-- action
   avant : Ronde ultrason faite par Paul Martin (badge E51007) sur le site de Dunkerque. Trois fuites réparées.
   après : Ronde ultrason faite par <PERSONNE> (badge <MATRICULE>) sur le site de <SITE>. Trois fuites réparées.
   trouvé : <PERSONNE> « Paul Martin » 0,85 · <MATRICULE> « E51007 » 0,85 · <SITE> « Dunkerque » 1,0
```

Trace ajoutée à l'anticorps partagé (AB-017) :

```json
"anonymisation": {
  "outil": "Presidio 2.2.366",
  "modele": "fr_core_news_md",
  "champs": ["cause", "action", "note", "resultat"],
  "remplacements": { "<ÉQUIPEMENT>": 3, "<PERSONNE>": 3, "<MATRICULE>": 1, "<SITE>": 2, "<TÉLÉPHONE>": 1, "<E-MAIL>": 1 },
  "statut": "à relire par un humain avant le partage"
}
```

## Réglages (`config.json`)

| Clé | Rôle |
|---|---|
| `modele_spacy` | modèle de langue (`fr_core_news_md`) |
| `seuil` | score minimal (0,35). Un téléphone sans mot de contexte a le score 0,4 : un seuil plus haut le perdrait |
| `filtre_noms_propres` | active le filtre SYNESIS (vrai par défaut) |
| `champs_texte` | champs anonymisés ; les autres passent sans changement |
| `ner` | étiquettes du modèle gardées : PER → personne, LOC → lieu (ORG et MISC ignorées) |
| `sites` | noms des sites, usines, ateliers du client (exemple : les sites fictifs de la démo) |
| `regions_telephone` | régions des numéros (`FR` ; ajouter `BE` pour la Belgique) |
| `regex_equipement`, `regex_matricule` | formats du client (exemples à adapter) |
| `contexte` | mots qui renforcent un résultat proche (« tél », « matricule »…) |
| `mots_autorises` | mots jamais masqués (SKF, ISO, API…) |
| `etiquettes` | texte de remplacement de chaque type |

## Résultats (dimanche 6 décembre 2026)

- **Exemples** : 4 anticorps inventés, 16 champs de texte, 31 remplacements. Sont masqués : noms complets, prénoms seuls, initiale + nom, matricules, téléphones (mobile, fixe, +33), e-mails, sites, repères, numéro de ticket, ville (Lille). La leçon technique reste.
- **Tests** : 18 tests ; 16 réussis, 2 échecs attendus (les limites ci-dessous, gardées dans le code).
- **Hors ligne** : lancement complet avec toutes les connexions réseau de Python bloquées dès le départ (`connect`, `create_connection`, `getaddrinfo`) : 0 tentative, même résultat. Le test `test_aucun_appel_reseau` refait ce contrôle pendant l'analyse. Sans réglage, la bibliothèque tldextract (utilisée par Presidio pour vérifier le domaine d'un e-mail) télécharge la liste publique des domaines au premier usage ; le script lui fait utiliser sa copie incluse.
- **Temps** : environ 20 s pour les 4 anticorps sur ce PC, surtout pour charger le modèle.

## Limites (à dire)

- **Pas de garantie** : le README de Presidio le dit. Un humain relit l'anticorps avant le partage.
- **Nom en minuscules** (« vu avec dupont ») : pas trouvé. Test `test_nom_en_minuscules` (échec attendu).
- **Mot courant en début de phrase** : « Rebuts ramenés… » devient « `<PERSONNE>` ramenés… ». Trop masqué : pas de fuite, mais la leçon perd un mot. Test `test_mot_courant_en_debut_de_phrase` (échec attendu).
- Le filtre noms propres peut aussi rejeter un vrai nom si le modèle ne le voit pas comme nom propre.
- **Pas masqués, par choix** : noms d'entreprises (ORG ignorée : trop de faux positifs, et le fabricant fait partie de la leçon), dates (« le 3 décembre »), numéros d'avis qualité.
- Les numéros de ticket (MT-0230) ont le format d'un repère : ils deviennent `<ÉQUIPEMENT>`.
- **Petit test** : 4 anticorps inventés seulement. Avant un vrai usage, il faut mesurer les oublis et les faux positifs sur de vraies notes de techniciens, chez un client pilote.
- `fr_core_news_md` est un compromis taille / qualité. Un modèle plus gros (`fr_core_news_lg`) ou un modèle transformers est possible : non testé.

## Pourquoi ce n'est pas dans la démo

- La démo est un site statique et un Worker Cloudflare en JavaScript. Presidio et spaCy sont en Python, avec un modèle de 45,8 Mo.
- Les données de la démo sont synthétiques, sans donnée personnelle.
- Dans le produit réel, ce code tourne sur chaque site (par exemple dans un conteneur Docker, pas encore fait), avant que l'agent Diffusion partage l'anticorps.

## Fichiers

- `anonymise.py` : le script (analyse Presidio, filtre, revue, écriture du JSON).
- `config.json` : les réglages.
- `test_anonymise.py` : les tests (unittest).
- `requirements.txt` : versions exactes.
- `exemples/anticorps.json` : 4 anticorps avec des données personnelles **inventées**.
- `exemples/anticorps.anonymise.json` : le résultat, produit par le script.
