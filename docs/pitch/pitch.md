# Pitch

## Battle : 1 min problème + solution (à chronométrer)

> 11 % du chiffre d'affaires des 500 plus grandes entreprises du monde part dans les arrêts non planifiés (Siemens, 2024).
> Imaginez : une pompe casse sur un site du Hainaut. Le technicien trouve la cause en deux jours. Trois semaines plus tard, la même pompe casse sur un site à Dunkerque. Personne ne lui a dit.
> Combien de fois votre entreprise a-t-elle payé la même panne ?
>
> SYNESIS est le système immunitaire de l'industrie. Il détecte une dérive et crée le ticket. Le technicien règle la panne, et SYNESIS en fait un anticorps. Les autres sites le reçoivent et se protègent avant la casse. Les données restent sur chaque site : seules les leçons circulent.
> Une usine apprend. Toutes sont immunisées.

## Battle : 2 min de démo

0. **Avant.** Vue Manager : « Réinitialiser la démo ». Vérifier le badge « Moteur edge » en haut (sinon « Moteur local » : la démo marche quand même, sans la synchro téléphone).
1. **Réseau (0:00).** Trois sites tournent. « Simuler une dérive » : la vibration de P-104 monte en direct (temps accéléré, 1 s ≈ 5 h). À 4,5 mm/s, environ 8 s plus tard, l’agent Veille A (un objet serveur sur Cloudflare) déclenche sa règle : le site A passe en alarme, l’orchestrateur crée un agent Diagnostic (on voit son identifiant d’instance dans le dock). Parler pendant la montée.
2. **Maintenance (0:30).** Option « waouh » : cliquer sur le badge « Moteur edge », un juré scanne le QR code et devient le technicien sur son téléphone. Sinon, sur l’écran : « Ouvrir le ticket », « Expliquer la cause », « Prendre en charge », « Clôturer et créer l’anticorps » (mesure 2,0 mm/s). Le grand écran suit en direct.
3. **Réseau (1:00).** « Partager avec les sites B et C » : une lumière part du site A vers le site B. Le site B surveille P-220 avec la nouvelle règle, en direct.
4. **Protégé (1:10).** Environ 8 s plus tard, le site B reconnaît le même profil sur P-220 à 3,0 mm/s et crée un ticket préventif, avant le seuil de 4,5.
5. **Manager (1:40).** Pertes, anticorps reçus et envoyés, la règle AB-017. « Seule la règle quitte le site. »

## Finale : 5 min

Suivre `demo/pitch.html` : problème → solution → démo live → pourquoi maintenant → positionnement → business model → équipe → closing.

## Phrase clé

« Les copilotes IA donnent un cerveau à une usine. SYNESIS donne un système immunitaire à tout un réseau d'usines. »

## Règles

- Dire « données synthétiques » et « sites fictifs ».
- Ne pas annoncer de gains inventés. Dire : « Le marché perd 11 % de son chiffre d'affaires. Notre démo montre comment nous attaquons cette perte. »
- Hébergement : « La démo tourne sur Vercel avec des données synthétiques. Le produit réel s'installe sur site ou chez un hébergeur européen. »
