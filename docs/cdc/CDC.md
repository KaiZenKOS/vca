# Cahier des charges — SYNESIS

| Champ | Valeur |
|---|---|
| Projet | SYNESIS |
| Événement | Vibe Coding Arena II (VCA 2026) |
| Thème | Company Brain |
| Équipe | 3 développeurs |
| Durée de réalisation | 1 jour |
| Version | 0.1 (brouillon) |

## 1. Contexte

Les usines produisent beaucoup de données avec leurs automates et leurs capteurs. Ces données restent dispersées. Chaque personne voit une petite partie seulement. Les décisions sont donc lentes.

Les pertes sont importantes :

- Les arrêts non planifiés coûtent environ 11 % du chiffre d'affaires des 500 plus grandes entreprises (Siemens, *True Cost of Downtime 2024*).
- Une usine typique a un TRS de 60 à 65 %. Les meilleures usines atteignent 85 % (ifm).

Des copilotes IA industriels existent déjà (Siemens, Cognite, Sight Machine, etc.). Mais chaque système apprend seul, dans une seule entreprise. Voir [`../recherche/pertes-industrielles.md`](../recherche/pertes-industrielles.md).

## 2. Problématiques imposées

| Exigence | Source |
|---|---|
| Que chacun **trouve** plus vite | Thème Company Brain |
| Que chacun **comprenne** plus vite | Thème Company Brain |
| Que chacun **agisse** plus vite | Thème Company Brain |
| Humain au centre, résilience, durabilité | Industrie 5.0 (Commission européenne) |

## 3. Objectif du projet

SYNESIS est le système immunitaire d'une entreprise. Il apprend comment l'entreprise fonctionne. Il détecte les faiblesses invisibles. Il anticipe les problèmes. Il propose des solutions sous contrôle humain. Il partage les solutions validées avec les autres usines.

**Zero Fail Goal :** un problème ne doit arriver qu'une seule fois dans tout le réseau.

## 4. Proposition de valeur unique

| Concurrents | SYNESIS |
|---|---|
| Un cerveau par usine | Un cerveau collectif pour le réseau |
| L'usine apprend seule | L'usine reçoit les leçons des autres |
| Données centralisées chez l'éditeur | Données locales, seules les leçons circulent |
| Vise les grands groupes | Accessible aux PME |

## 5. Utilisateurs

| Rôle | Besoin | Exemple de question |
|---|---|---|
| Opérateur | Comprendre un arrêt maintenant | « Pourquoi la ligne 2 ralentit ? » |
| Technicien de maintenance | Anticiper une panne | « Quelle machine va tomber en panne ? » |
| Chef de production | Trouver le goulot | « Où est le goulot aujourd'hui ? » |
| Direction | Voir les pertes en € | « Où perdons-nous de l'argent ? » |

## 6. Architecture fonctionnelle

Les modules suivent les verbes imposés. Les noms suivent la métaphore immunitaire.

| # | Module | Organe | Verbe | Fonction |
|---|---|---|---|---|
| 1 | Sense | Les sens | Trouver | Collecter les données. Chercher en langage naturel. |
| 2 | Insight | La détection | Comprendre | Détecter les anomalies. Expliquer la cause. Simuler des scénarios. |
| 3 | Act | La réponse | Agir | Proposer une action chiffrée en €. L'humain valide. |
| 4 | Antibody Engine | Les anticorps | Apprendre | Mesurer le gain. Créer l'anticorps. Le partager au réseau. |

Schémas : [`../schemas/`](../schemas/).

## 7. Exigences fonctionnelles

| ID | Exigence | Priorité |
|---|---|---|
| F1 | Le système lit les données de 4 machines simulées (température, cadence, rebuts, état). | Obligatoire |
| F2 | Le système affiche les flux de production actifs. | Obligatoire |
| F3 | Le système détecte une anomalie et donne sa cause probable. | Obligatoire |
| F4 | L'utilisateur pose une question en français. Le système répond avec ses données sources. | Obligatoire |
| F5 | Le système propose une action avec un gain estimé en €. | Obligatoire |
| F6 | L'utilisateur accepte ou refuse l'action. | Obligatoire |
| F7 | Le système crée un anticorps à partir d'une action validée. | Obligatoire |
| F8 | Une deuxième usine reçoit l'anticorps et l'applique à ses données. | Obligatoire |
| F9 | Le système adapte la réponse au rôle de l'utilisateur. | Souhaitable |
| F10 | Le système affiche un compteur de pertes en € en temps réel. | Souhaitable |
| F11 | Le système simule un scénario « et si ? » (ex. vague de chaleur). | Optionnel |

## 8. Exigences non fonctionnelles

| ID | Exigence |
|---|---|
| NF1 | SYNESIS n'écrit jamais directement dans un automate. Un humain applique l'action. |
| NF2 | Les données brutes restent dans l'usine. Seuls les anticorps quittent l'usine. |
| NF3 | Chaque suggestion montre ses données sources. |
| NF4 | Chaque anticorps a un indice de confiance. Cet indice baisse si l'anticorps ne donne pas de résultat. |
| NF5 | L'interface est lisible sur un projecteur. |

## 9. Format d'un anticorps

```json
{
  "id": "AB-0001",
  "condition": "temperature_atelier > 28 °C",
  "effet": "taux_rebut x3 sur injecteuse",
  "action": "réduire la cadence de 10 %",
  "gain_mesure": "-65 % de rebuts",
  "confiance": 0.85,
  "valide_par": "technicien qualité",
  "origine": "usine anonyme"
}
```

## 10. Périmètre de la démo (1 jour)

**Inclus :** simulateur d'usine, détection, assistant, validation humaine, partage d'un anticorps entre 2 usines.

**Exclu :** connexion à de vrais automates, apprentissage fédéré réel, sécurité de production.

## 11. Répartition de l'équipe

| Développeur | Modules |
|---|---|
| Dev 1 | Simulateur d'usine et collecte (Sense) |
| Dev 2 | Détection, assistant et interface (Insight, Act) |
| Dev 3 | Antibody Engine et réseau multi-usines |

## 12. Critères de réussite

- La démo montre les 4 étapes en moins de 5 minutes.
- Le jury voit l'usine B recevoir l'anticorps de l'usine A en direct.
- Chaque chiffre du pitch a une source.

## 13. Risques

| Risque | Réponse |
|---|---|
| Le jury dit « ça existe déjà » | Montrer le partage entre usines (section 4). |
| « Zero Fail » paraît irréaliste | Le présenter comme un objectif : un problème arrive une seule fois dans le réseau. |
| Les agents IA agissent sur les machines | NF1 : l'humain valide et applique. |
| La démo plante en direct | Préparer une vidéo de secours. |
