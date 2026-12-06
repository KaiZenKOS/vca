# Architecture technique de SYNESIS (démo VCA 2026)

État au dimanche 6 décembre 2026, 10:41. Ce document décrit le code du dépôt. Les données de la démo sont **synthétiques**. La sécurité est dans [`securite.md`](securite.md).

## 1. Vue d’ensemble

La démo a deux parties :

- **`demo/`** : un site statique en JavaScript simple. Pas de framework, pas de build, pas de dépendance. Il marche seul dans un navigateur.
- **`engine/`** : un Worker Cloudflare. Il sert `demo/`, vérifie la session avant chaque page de l’app et fait tourner les agents serveur (Durable Objects).

```mermaid
flowchart LR
    subgraph N[Navigateur]
        P[Pages : Réseau, Maintenance, Manager]
        L[Connexion et accueil]
    end
    subgraph W[Worker Cloudflare]
        G[Contrôle de session<br/>et en-têtes de sécurité]
        A[API /auth/*]
        X[/api/explain]
        S[Fichiers de demo/]
    end
    subgraph D[Durable Objects]
        O[Orchestrator<br/>un par réseau]
        SA[SiteAgent<br/>un par site]
        DA[DiagnosticAgent<br/>un par ticket]
    end
    C[(Clerk<br/>code e-mail)]
    AI[(IA : fournisseur<br/>compatible OpenAI<br/>ou Workers AI)]
    P -- WebSocket /engine/ws --> G --> O
    L -- POST /auth/* --> A
    L -- SDK Clerk --> C
    A -- JWKS --> C
    O --> SA
    O --> DA
    DA --> AI
    X --> DA
    G --> S
```

Le même code de règles tourne dans le navigateur et dans le Worker : `demo/assets/data.js`, `engine.js`, `store.js` et `scenarios.js`. Le Worker les importe tels quels.

## 2. Les pages

| Page | Rôle | Scripts principaux |
|---|---|---|
| `landing.html` | Accueil public : le problème, les 4 étapes, les agents, les données. Boutons « Tester la démo » et « Se connecter » | `landing.js` (animations canvas) |
| `login.html` | Connexion : code e-mail (Clerk), « Tester sans compte », accès équipe | `login.js`, `gate.js`, `config.js`, `api/config.js` (Vercel) |
| `index.html` | Réseau : nominal → alerte → anticorps → site B protégé | `reseau.js` |
| `maintenance.html` | Tickets : preuves, cause, prise en charge, clôture avec mesure | `maintenance.js` |
| `manager.html` | Santé du réseau, pertes évitées, sites, anticorps | `manager.js` |
| `pitch.html` | Diapositives du pitch | `pitch.js` |

Scripts communs à toutes les pages de l’app, dans cet ordre : `gate.js` (dans `<head>`), `data.js`, `engine.js`, `scenarios.js`, `store.js`, `ui.js`, `qr.js`, `link.js`, le script de la page, `agents.js`, `notify.js`, `tour.js`.

| Script | Rôle |
|---|---|
| `data.js` | Toutes les données synthétiques : signaux, tags ISA-5.1, automates, tickets, anticorps |
| `engine.js` | Les règles de détection (fonctions pures), corrélations (r de Pearson), base de connaissance (ISO 281) |
| `scenarios.js` | Variantes vérifiées tirées au hasard (générateur avec graine) |
| `store.js` | L’état partagé : dérives, tickets, anticorps, pertes, historique |
| `link.js` | Le lien WebSocket avec le moteur, la file d’envoi, l’icône moteur, le QR code, le menu du compte |
| `agents.js` | Le dock des agents, construit seulement à partir de `store.history()` |
| `notify.js` | Cloche, messages dans les autres onglets, historique, alertes du navigateur |
| `tour.js` | La visite guidée (code maison) |
| `gate.js` | Le contrôle d’accès dans le navigateur, pour un hébergeur statique |

## 3. Le moteur serveur

- **Un `Orchestrator` par réseau de démo.** L’identifiant du réseau vient de la session (invité, Clerk, téléphone du QR code), sinon de `?net=` ou du navigateur (compte équipe). Le Worker refuse un autre réseau que celui de la session (403). L’Orchestrator garde l’état, applique les actions humaines et diffuse l’état à tous les écrans. Il garde le rôle de chaque écran : un technicien ne peut pas faire `reset` ni `scenario`.
- **Un `SiteAgent` par site.** Il a sa liste de règles. Il calcule quand une règle se déclenche et pose une alarme. Il envoie seulement l’alerte : les mesures brutes restent dans le site.
- **Un `DiagnosticAgent` par ticket.** Il écrit l’explication. Avec un fournisseur compatible OpenAI (si ses secrets existent), sinon Workers AI. La réponse est gardée en mémoire par ticket et par variante. Sans IA, la page montre le texte écrit pour la règle.

### Protocole WebSocket (`/engine/ws`)

| Sens | Message | Contenu |
|---|---|---|
| Moteur → page | `hello` | L’état complet, l’heure du moteur, le centre de données, les instances, les 100 derniers identifiants d’action |
| Moteur → page | `state` | L’état complet après un changement. `ack` = l’identifiant de l’action appliquée |
| Page → moteur | `action` | `{id, action, args}`. Actions permises : `inject`, `take`, `reject`, `close`, `share`, `reset`, `scenario` |
| Page ↔ moteur | `ping` / `pong` | Mesure du délai. Le runtime répond sans réveiller l’objet |

**Pas d’action perdue.** Chaque action a un identifiant et attend dans une file d’envoi (sessionStorage) jusqu’à son accusé de réception. Sans `pong` en 4 s ou sans accusé en 5 s, la page se reconnecte et renvoie la file. Le moteur garde les 100 derniers identifiants : il n’applique jamais une action deux fois. La page applique de nouveau les actions en attente sur chaque état reçu, donc l’écran ne revient jamais en arrière.

## 4. Comptes et sessions

```mermaid
flowchart TD
    V[Visiteur] -->|« Tester sans compte »| G[POST /auth/guest<br/>session 2 h, réseau privé]
    V -->|code e-mail| C[Clerk] -->|jeton de session| K[POST /auth/clerk<br/>vérification RS256 avec le JWKS<br/>session 12 h]
    V -->|e-mail + mot de passe| T[POST /auth/login<br/>hash PBKDF2<br/>session 12 h]
    Q[Téléphone] -->|QR code| J[/join<br/>lien valable 15 min<br/>session technicien 8 h]
    G & K & T & J --> S[Cookie de session signé HMAC<br/>HttpOnly, SameSite=Lax, Secure en HTTPS]
    S --> APP[Pages de l’app et WebSocket]
```

Routes publiques : `/` sans session (accueil), `/landing`, `/login`, `/pitch`, `/404`, `/assets/*`, `/favicon.svg`. Toute autre page sans session redirige vers `/login?next=…`. Le WebSocket et `/api/explain` demandent une session.

API : `GET /auth/config`, `GET /auth/me`, `POST /auth/guest`, `POST /auth/clerk`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/join`, `GET /join`.

## 5. Deux façons d’héberger

| | Worker Cloudflare (`engine/`) | Hébergeur statique (Vercel, Netlify) |
|---|---|---|
| Contrôle d’accès | Sur le serveur, avant chaque page | Dans le navigateur seulement (`gate.js`) |
| Code e-mail (Clerk) | Oui, jeton vérifié par le serveur | Oui, passe gardé dans le navigateur |
| « Tester sans compte » | Oui, réseau privé de 2 h | Oui, passe de 2 h dans le navigateur |
| Comptes équipe | Oui | Non (ils demandent le serveur) |
| Agents serveur, synchro entre écrans, QR code | Oui | Non : les règles tournent dans le navigateur |
| Explication IA | Workers AI ou fournisseur compatible OpenAI | `demo/api/explain.js` sur Vercel (si les variables `AI_*` existent) |

Sans moteur, la page passe en « Moteur local » : les règles tournent dans le navigateur, avec le même comportement.

## 6. En développement

### Lancer en local

```bash
# Moteur complet (comptes, agents serveur, synchro)
cd engine
npm install
cp .dev.vars.example .dev.vars        # puis remplir : voir les commentaires du fichier
node scripts/account.mjs --secret     # SESSION_SECRET
node scripts/account.mjs --email ana@example.com --name "Ana Martin" --company "Groupe Exemple" --role manager
npx wrangler dev --config wrangler.local.jsonc --port 8787 --ip 127.0.0.1
```

```bash
# Hébergeur statique, sans moteur
cd demo
python -m http.server 8765 --bind 127.0.0.1
```

`engine/.dev.vars` n’est jamais commité (`.gitignore`). En local, il contient 2 comptes équipe de test.

### Vérifier

| Vérification | Commande |
|---|---|
| Syntaxe de chaque script | `node --check demo/assets/<fichier>.js` |
| Chaque nombre de chaque variante (10 707 contrôles) | `node engine/test/scenarios.test.mjs` |
| Build du Worker | `cd engine && npx wrangler deploy --dry-run` |
| Scénario complet sur 2 écrans | Edge sans fenêtre piloté par CDP. Le script n’est pas dans le dépôt (dossier temporaire de l’agent) |

### Règles de code

- Pas de script en ligne : la CSP les interdit. Chaque script est dans `demo/assets/*.js`.
- Une police (Geist 400 et 500), une grille de 4 px. Couleur = sens : rouge = alarme, violet = anticorps, neutre = normal.
- Respecter `prefers-reduced-motion` : pas d’animation qui tourne.
- `mobile/src/core/` est une copie de `demo/assets/` faite par `mobile/sync.js` (`npm install`, `npm start` ou `npm run sync` dans `mobile/`). Elle n'est pas dans git : le code existe une seule fois.
- Aucun secret dans `demo/` ni dans le code. La clé publique Clerk vient d’une variable d’environnement (`/auth/config` sur le Worker, `/api/config` sur Vercel).

## 7. Déployer

Voir `CLAUDE.md` (partie « Deploy ») et `engine/README.md` (partie « Comptes et connexion »). Un humain se connecte à Cloudflare ou à Vercel, met les secrets et déploie.
