# SYNESIS — application mobile (React Native, Expo)

Frontend seul. Pas de serveur. **Données synthétiques.**
La démo officielle reste le site web (`../demo`).

## Contenu

- **Réseau** : état nominal, alerte, anticorps, site B protégé.
- **Maintenance** : tickets, prise en charge, clôture avec une mesure, rejet.
- **Manager** : pertes, sites, anticorps, recherche, partage, réinitialisation.

## Limites

- Pas d'IA : « Expliquer la cause » affiche un texte écrit à l'avance, et l'écran le dit.
- L'état reste en mémoire sur le téléphone : il repart de zéro si l'application se ferme.
- Testé dans la version web, avec Microsoft Edge. Le bundle Android compile.
  **Pas testé sur un vrai téléphone.**

## Lancer sur un téléphone

1. Installer l'application **Expo Go** sur le téléphone.
2. Mettre le téléphone et l'ordinateur sur le même réseau Wi-Fi.
3. Sur l'ordinateur :

```powershell
cd mobile
npm install
npx expo start
```

4. Scanner le QR code (Android : dans Expo Go. iPhone : avec l'appareil photo).

Expo Go doit accepter le **SDK 58**. Android : probable (confiance 70 %).
iPhone : à vérifier.

Si le téléphone ne trouve pas l'ordinateur (Wi-Fi public) : utiliser le partage de
connexion du téléphone, ou `npx expo start --tunnel`.

## Lancer dans le navigateur

```powershell
npx expo start --web
```

## Données et règles

`src/core/` est une copie de `../demo/assets/` (`data.js`, `engine.js`, `scenarios.js`, `store.js`).
Cette copie n'est pas dans git : le code existe une seule fois. `npm install` et `npm start` lancent `sync.js`, qui fait la copie.
Après une modification de la démo web, pour copier sans relancer :

```powershell
npm run sync
```
