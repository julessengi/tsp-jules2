# TSP-JULES2 — Studio local de décision

Une plateforme personnelle pour observer des prix saisis manuellement, rejouer deux observations historiques, calculer un budget de risque et tenir un journal de trading. L'interface est en français. Aucun courtier, flux de marché ou ordre réel n'est connecté.

## Démarrage

Prérequis : Node.js 22 ou plus récent. Aucun `npm install` n'est nécessaire.

```powershell
cd C:\Users\centr\Documents\TSP-JULES2
npm test
npm start
```

Ouvrir **http://127.0.0.1:3000** sur le même ordinateur. Pour arrêter, utiliser Ctrl+C. La première ouverture initialise `.local/tsp-data.json`. Ce dossier est exclu de Git. Une sauvegarde JSON est disponible dans Paramètres.

## Parcours de première utilisation

1. Dans Paramètres, saisir le capital de référence et les limites personnelles.
2. Dans Observations, ajouter deux prix du même instrument avec des heures distinctes.
3. Dans Relecture, sélectionner l'instrument, le sens et une quantité hypothétique.
4. Dans Contrôle du risque, saisir le prix d'entrée et le stop pour obtenir un budget et une taille théorique.
5. Dans Journal, documenter les opérations passées et leurs frais.

Une journée avec des opérations consignées compte pour une session. Le réglage par défaut est de quatre sessions par semaine, un risque de 1 % par position et une perte quotidienne maximale de 3 %. Les relectures sont suspendues si une limite est atteinte ou si la suspension manuelle est activée. Les valeurs sont configurables.

## Limites explicites

Le résultat d'une relecture est `(prix final - prix initial) × quantité` avec inversion pour une direction courte. Il ne tient pas compte du spread, du glissement, de la taille de contrat ou des frais. Le calculateur suppose une valeur de 1 par point et par unité. Ces résultats ne sont ni des prédictions ni des recommandations financières. Le journal prend les données fournies par l'utilisateur et ne vérifie pas un compte de courtage.

La V1 est **locale et mono-utilisateur**. Elle n'est pas prévue pour un serveur Internet, des comptes partagés ou l'exécution automatique. Le serveur refuse une adresse d'écoute non locale. Consultez `docs/SECURITY.md` et `docs/ROADMAP.md` avant toute extension.

## Structure

- `src/domain.js` : validations, calculs et règles de suspension.
- `src/store.js` : données JSON locales avec écritures atomiques.
- `src/server.js` : serveur HTTP local et API.
- `public/` : interface accessible sur ordinateur et mobile.
- `test/` : tests métier et intégration API.
- `docs/reference-original/` : documentation fondatrice du projet initial, conservée séparément du code.

## Vérifier

```powershell
npm run check
npm test
```

Le mode Docker est optionnel : `docker compose up --build`. Les données sont alors conservées dans un volume Docker distinct de `.local`. Ne supprimez pas ce volume sans sauvegarde.
