# Cahier des charges — SYNESIS

**Le système immunitaire de l'industrie.** Devise : « Une usine apprend. Toutes sont immunisées. »

| Champ | Valeur |
|---|---|
| Événement | Vibe Coding Arena II (VCA 2026), Arena 4 « Intelligence collective », Company Brain |
| Équipe | 3 développeurs, 1 jour |
| Stack | Interface web |
| Format | Battles (3 jurés) : 1 min problème + solution, 2 min de démo. Finale : 5 min de présentation et démo, 5 min de questions. |
| Rendu | Dimanche 15h00 : lien sur la page d'équipe. Inscription aux battles par le capitaine, dimanche 10h–12h. |

## 1. Défi imposé

« Synchronise l'intelligence d'une organisation : que chacun trouve, comprenne et agisse plus vite. »

Contexte du brief : le savoir est éparpillé et les tâches répétitives s'accumulent. Pistes du brief utilisées : agents qui exécutent un workflow de bout en bout, IA frugale et souveraine.

## 2. Critères du jury (5 points chacun)

Idée et pertinence, MVP, démonstration, pitch, design et UX. Bonus : **Ship Clean** = coder vite avec l'IA sans livrer de failles (atelier Diag n'Grow × CybeDefend, samedi 17h).

**Side quest :** utiliser les solutions des partenaires (RTK, CybeDefend…). Le jury le voit en démo, et cela compte pour le repêchage.

## 2b. Règle éliminatoire

**Pas de PC sur scène.** La présentation et la démo tournent sur une **URL publique** ouverte sur le poste de l'organisation (Vercel, Netlify…). Pas de lien qui fonctionne = équipe éliminée. Sans son : prévoir des sous-titres.

Conséquences :
- La démo fonctionne entièrement dans le navigateur, avec des données simulées.
- Le modèle local (Ollama) ne peut pas tourner sur le poste du jury. L'IA passe par une API (Infomaniak ou Mistral) appelée par une fonction serveur, sans clé dans le code client.
- Prévoir un mode de secours : réponses de l'IA préenregistrées si l'API ne répond pas.
- La présentation (slides) est une page du même site.

## 3. Concept

SYNESIS détecte les problèmes sur les machines, crée un ticket de maintenance et mesure le résultat. Ensuite, il transforme la solution validée en **anticorps** et l'envoie aux autres sites. Les données restent sur site. Seules les leçons circulent.

**Zero Fail Goal :** un problème arrive une seule fois dans tout le réseau.

## 4. Décor de la démo

Sites pétrochimiques **fictifs**, avec des **données simulées**. L'écran affiche « données simulées ».

## 5. Détections

| Problème | Signal | Confiance du mécanisme |
|---|---|---|
| Fuite d'air comprimé | Consommation du compresseur en hausse sans hausse de production | 80 % |
| Vibration anormale | Vibration d'une pompe ou d'un moteur au-dessus de la référence | 85 % |
| Capteur abîmé par un produit chimique | Sauts de valeur physiquement impossibles | 70 % (à valider) |

## 6. Workflow

Détection → notification → ticket de maintenance → intervention → clôture → mesure du résultat → anticorps envoyé aux autres sites.

L'IA n'écrit jamais dans un automate. Un humain valide et intervient.

## 7. Vues

| Vue | Contenu |
|---|---|
| Manager | Pertes en €, état des sites, anticorps reçus et envoyés |
| Maintenance | Tickets priorisés, cause probable, action proposée, bouton « Clôturer » |

## 8. IA

Souveraine et frugale : Infomaniak AI Tools (Suisse, API compatible OpenAI, Mistral Small disponible) ou API Mistral. Le modèle local (Ollama) reste un argument pour la version produit, pas pour la démo. RTK (partenaire de l'arène : harness engineering et consommation de tokens) pour réduire les tokens pendant le développement : à montrer pour la side quest.

## 9. Exigences du MVP

| ID | Exigence | Priorité |
|---|---|---|
| F1 | Simuler 2 sites et leurs capteurs | Obligatoire |
| F2 | Détecter les 3 problèmes de la section 5 | Obligatoire |
| F3 | Créer un ticket avec la cause et l'action proposée | Obligatoire |
| F4 | Clôturer un ticket et créer un anticorps | Obligatoire |
| F5 | Le site B reçoit l'anticorps et se protège | Obligatoire |
| F6 | Vue manager et vue maintenance | Obligatoire |
| F7 | Recherche dans les anticorps (« Trouver ») | Fait |
| F8 | L'IA explique la cause d'un ticket, avec texte de secours étiqueté | Fait |
| F9 | Clôturer un ticket crée un anticorps visible dans la vue Manager | Fait |

## 10. Démo en poule (2 min)

1. Les deux sites tournent. Le compteur de pertes monte.
2. Le site A : la vibration de la pompe monte, une alerte apparaît.
3. Un ticket est créé et le technicien clôture l'intervention.
4. L'anticorps part vers le site B.
5. Le site B détecte la même dérive et crée un ticket avant la panne.

## 11. À vérifier

- Positionnement : le partage multi-sites existe déjà (iFactory). Notre angle : règles lisibles validées par un humain, pas un modèle opaque.
- Le seuil de détection d'un capteur abîmé.
