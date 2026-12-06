# Sécurité de SYNESIS (démo VCA 2026)

État au dimanche 6 décembre 2026. Ce document dit ce qui protège la démo, ce qui ne la protège pas, et comment nous l’avons vérifié. L’architecture est dans [`architecture.md`](architecture.md).

**Règle de base : la démo n’a que des données synthétiques.** Aucune donnée d’un client, aucune donnée personnelle sauf l’e-mail des comptes de test.

## 1. Ce que nous protégeons

| Bien | Risque | Protection |
|---|---|---|
| Secrets (clé de session, clés IA, clé secrète Clerk) | Fuite dans le code ou dans le navigateur | Variables d’environnement et secrets Cloudflare seulement. `engine/.dev.vars` est dans `.gitignore`. Rien dans `demo/` |
| Sessions | Vol ou falsification du cookie | Jeton signé HMAC-SHA-256, cookie `HttpOnly`, `SameSite=Lax`, `Secure` et préfixe `__Host-` en HTTPS |
| Comptes équipe | Mot de passe deviné | Hash PBKDF2-SHA-256 (100 000 itérations, sel aléatoire), comparaison en temps constant, 10 essais par minute et par IP |
| Réseau de démo d’un visiteur | Un autre visiteur change sa démo | Chaque invité et chaque compte Clerk a son propre réseau (son propre Durable Object). Le Worker refuse tout autre réseau (403) |
| La démo de la battle | Une personne de la salle scanne le QR code et réinitialise | Le téléphone du QR code est « technicien » : il travaille sur les tickets, il ne peut pas réinitialiser ni changer de scénario |
| Pages de l’app | Script injecté (XSS) | CSP stricte sans script en ligne, texte inséré avec `textContent` |
| Le moteur | Trop d’écrans, trop de requêtes | 40 écrans au plus par réseau, 30 sessions invité ou Clerk par minute et par IP |
| Crédits IA | Appels en boucle sur `/api/explain` | Réponse gardée en mémoire par ticket et par variante, 30 appels par minute et par IP, corps de 2 Ko au plus |

## 2. Les mesures dans le code

### Sessions et connexion (`engine/src/auth.js`)

- **Clé de session obligatoire.** Sans `SESSION_SECRET` (32 caractères au moins), le Worker refuse toutes les connexions : il ne marche jamais sans protection.
- **Jetons à usage séparé.** Le jeton de session et le jeton du QR code ont un type (`typ`). L’un n’est jamais accepté à la place de l’autre. Le lien du QR code expire après 15 minutes.
- **Durées courtes.** Invité : 2 h. Code e-mail (Clerk) : 12 h. Compte équipe : 12 h. Téléphone par QR code : 8 h.
- **Jeton Clerk vérifié sur le serveur.** Algorithme RS256 seulement, clé publique de l’instance (JWKS, cache de 10 min), émetteur, expiration, `nbf`, `azp` et statut de session. Puis le Worker le remplace par son propre cookie.
- **Même origine.** Chaque `POST /auth/*` doit venir d’une page du site (en-tête `Origin` ou `Sec-Fetch-Site`). Sinon : 403. Cela bloque la CSRF.
- **Redirection sûre.** Le paramètre `next` accepte seulement un chemin local (`/…`). Refusés : `//hôte`, `/\hôte`, les schémas, les espaces, les caractères de contrôle et `/auth/`.
- **Pas d’indice sur les comptes.** Avec un e-mail inconnu, le Worker calcule quand même un hash : le temps de réponse ne dit pas si le compte existe.

### En-têtes HTTP (`secure()` dans `engine/src/index.js`, `demo/vercel.json`)

| En-tête | Valeur |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'` … `frame-ancestors 'none'; object-src 'none'`. La page de connexion ajoute seulement les hôtes de Clerk |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | caméra, micro et position interdits |
| `Strict-Transport-Security` | 2 ans, en HTTPS |
| `Cache-Control` | `private, no-store` sur les pages personnelles et l’API |

### Moteur temps réel

- Le WebSocket demande une session valide et refuse une `Origin` d’un autre hôte.
- Chaque action est contrôlée : nom d’action connu, équipement connu, texte coupé à une taille maximale. Une action inconnue est ignorée.
- Le moteur garde les 100 derniers identifiants d’action : une action renvoyée n’est jamais appliquée deux fois.
- L’explication IA est coupée à 1 200 caractères et affichée comme texte, jamais comme HTML.

## 3. Les limites connues (nous les disons au jury)

1. **Hébergeur statique (Vercel) : contrôle dans le navigateur seulement.** `gate.js` cache l’app jusqu’à la connexion, mais une personne qui ouvre les outils de développement peut lire les fichiers. C’est acceptable parce que les données sont synthétiques et qu’aucun secret n’est dans `demo/`. Pour un vrai contrôle d’accès : le Worker.
2. **La clé publique Clerk n’est plus dans le code** (depuis le 6 décembre, 11:40). Sur Vercel, la page de connexion la lit avec `GET /api/config`, qui lit la variable d’environnement `CLERK_PUBLISHABLE_KEY` et ne renvoie qu’une clé `pk_test_` ou `pk_live_`. Elle reste publique par nature (chaque navigateur qui montre la boîte Clerk la reçoit), et elle est encore dans l’ancien historique git. La clé secrète Clerk n’est jamais dans le dépôt.
3. **Instance Clerk de développement.** Pour une vraie mise en production : une instance de production, un domaine vérifié et des quotas.
4. **`style-src 'unsafe-inline'`.** Nécessaire pour les styles calculés (positions, couleurs des graphiques). Aucun script en ligne n’est permis.
5. **Limites de débit par IP.** Plusieurs personnes d’un même événement partagent une IP : la limite invité est donc large (30 par minute).
6. **Pas de journal d’audit par utilisateur.** Les journaux sont ceux de Cloudflare (`observability`).
7. **Pas de révocation des sessions.** « Se déconnecter » efface le cookie. Un jeton copié avant reste valable jusqu’à sa fin (12 h au plus). Un lien QR peut servir plusieurs fois pendant ses 15 minutes : **ne laissez pas le QR code au projecteur**.
8. **Le limiteur de débit laisse passer en cas de panne** du service Cloudflare : une panne ne doit pas bloquer la démo.
9. **Un compte équipe peut ouvrir n’importe quel réseau** avec `?net=`. C’est voulu : l’ordinateur du présentateur et son téléphone partagent un réseau. Seule l’équipe a ces comptes.

## 4. Comment nous avons vérifié

| Vérification | Résultat |
|---|---|
| Revue de code ciblée (auth, moteur, pages, en-têtes) | 2 problèmes moyens et 4 faibles. Les 2 moyens sont corrigés : voir partie 5 |
| Recherche de secrets dans le code et dans l’historique git | Rien trouvé : voir partie 5 |
| `npm audit` | `engine/` et `mobile/` : 0 vulnérabilité (dimanche 11:52). Détails : partie 5 |
| Tests `curl` sur le Worker local (6 décembre, 10:33) | Page sans session → 303 vers `/login?next=…`. Faux cookie → 303 vers `/login`. `POST /auth/guest` d’une autre origine ou sans `Origin` → 403. WebSocket sans session → 401. `/api/explain` sans session → 401. En-têtes de `/login` : CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `no-store` présents |
| Filtre de redirection `safeNext` (serveur, même code dans `login.js`) | `//evil.example`, `/\evil.example`, `/<tab>/evil.example`, `https://…`, `javascript:…`, `/auth/logout` → `/`. Un chemin local comme `/maintenance?x=1#t` passe |
| Contrôle des 10 707 nombres des variantes de scénario | `node engine/test/scenarios.test.mjs` : tout passe |

**Fait le 6 décembre (11:08 à 11:11) sur https://synesis-mu.vercel.app :** les vrais en-têtes de Vercel. Sur `/` : CSP stricte, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS. Sur `/login` : la CSP avec les hôtes de Clerk et `no-store`.

**Pas encore fait :** les en-têtes sur Cloudflare (pas encore déployé), un scan par un outil externe. Le partenaire CybeDefend peut faire un scan du dépôt : c’est une bonne preuve pour le bonus « Ship Clean ».

## 5. Résultats de la revue du 6 décembre

Revue faite par un agent séparé (lecture du code, tests sur le Worker local, `npm audit`, recherche de secrets dans les 18 commits). Chaque point a été vérifié de nouveau avant la correction.

| # | Gravité | Problème | État |
|---|---|---|---|
| F1 | Moyenne | Une session (même invité) pouvait ouvrir le réseau de démo d’une autre personne avec `?net=` : le WebSocket, le lien QR (`/auth/join`) et `/api/explain` ne comparaient pas le réseau demandé avec celui de la session. Un rival pouvait réinitialiser la démo pendant la battle. Un téléphone du QR code pouvait aussi réinitialiser | **Corrigé.** Un invité, un compte Clerk et un téléphone du QR code ouvrent seulement leur réseau (sinon 403). Un compte équipe choisit son réseau. Un technicien (téléphone du QR code) ne peut plus faire « Réinitialiser » ni changer de scénario |
| F2 | Moyenne | Coût IA : chaque appel de `/api/explain` faisait un appel au fournisseur IA, sans limite | **Corrigé.** Réponse gardée en mémoire par ticket et par variante (Worker et fonction Vercel). Sur le Worker : 30 appels par minute et par IP |
| F3 | Faible | `/api/explain` lisait un corps de requête sans taille maximale | **Corrigé.** 2 Ko au plus |
| F4 | Faible | Pas de révocation des sessions : un jeton copié reste valable jusqu’à sa fin (12 h au plus) | **Limite acceptée** (voir partie 3) |
| F5 | Faible | Les réponses JSON n’avaient pas `nosniff` ni CSP | **Corrigé.** `nosniff`, `default-src 'none'`, `Referrer-Policy` |
| F6 | Faible | En HTTPS, le Worker lisait aussi le cookie sans le préfixe `__Host-`. Le limiteur de débit laisse passer si le service Cloudflare a une erreur | **Cookie corrigé** (en HTTPS, seulement `__Host-synesis`). Limiteur : **limite acceptée** (une panne du limiteur ne doit pas bloquer la démo) |

**Contrôles après correction (6 décembre, 10:38 à 10:41, Worker local) :**

- Invité vers un autre réseau : WebSocket 403, lien QR 403, `/api/explain` 403. Vers son réseau : WebSocket 101, lien QR 200.
- Téléphone du QR code : « Réinitialiser » et « scénario » sont refusés, l’état ne change pas. Le manager peut encore réinitialiser.
- `/api/explain` avec un corps de 5 Ko : 400.
- Scénario complet sur 2 écrans (alerte, prise en charge, clôture, partage, ticket préventif du site B, QR code, réinitialisation) : passe. Seule erreur : 503 de `/api/explain`, normal sans clé IA en local.

**Ce qui est bon (rien à changer) :** jetons HMAC vérifiés en temps constant, type de jeton contrôlé, PBKDF2 100 000 itérations, attente de 400 ms après un échec, fonctionnement fermé sans `SESSION_SECRET`, jeton Clerk RS256 avec `iss`, `exp`, `nbf`, `azp`, contrôle `Origin` sur `POST /auth/*` et sur le WebSocket, entrées du WebSocket limitées (2 000 caractères, listes d’actions et d’équipements), prompt IA fait seulement à partir d’une liste du serveur, pas de `innerHTML`, `eval` ni `document.write` dans `demo/assets`.

**`npm audit` :** `engine/` : 0 vulnérabilité. `mobile/` : 0 depuis dimanche 11:40 (avant : 3 moyennes dans l’outil de build Expo, `minimatch` via `@expo/fingerprint` ; corrigé par un `overrides` vers 11.0.10).

**Secrets :** aucune clé secrète, aucun jeton, aucun hash réel dans les 18 commits. Seulement les exemples de `.dev.vars.example` et la clé publique Clerk. `engine/.dev.vars` n’est dans aucun commit et `.gitignore` l’exclut.

**Vérifié après le déploiement sur Vercel (6 décembre, 11:07) :** Vercel servait la page de connexion à `/login/` (avec une barre finale) sans aucune CSP. **Corrigé à 11:08 :** `"trailingSlash": false` dans `vercel.json`. Maintenant, `/login/` redirige (308) vers `/login`, qui a la CSP avec les hôtes de Clerk.

Sur `/login`, Clerk essaie aussi de joindre `*.protect.clerk.com` sur d’autres ports (8443, 18443, 2082, 992). La CSP bloque ces sondes, et la console montre des erreurs. La boîte Clerk s’affiche quand même. La connexion par code e-mail sur ce domaine reste à vérifier par un humain.

## 6. Avant de déployer

- [ ] `SESSION_SECRET` (64 caractères aléatoires) dans les secrets Cloudflare, jamais dans `wrangler.jsonc`
- [ ] `ACCOUNTS` avec des mots de passe forts, faits avec `node engine/scripts/account.mjs`
- [ ] `CLERK_PUBLISHABLE_KEY` et le domaine du site ajouté dans le tableau de bord Clerk
- [ ] Clés IA (`AI_API_KEY` …) dans les secrets, jamais dans le code
- [ ] Après le déploiement : contrôler les en-têtes avec `curl -I https://<domaine>/` et une page sans session
