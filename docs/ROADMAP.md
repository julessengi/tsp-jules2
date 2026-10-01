# Périmètre livré et suites

## Livré en V1 locale

Observation manuelle datée ; relecture rétrospective traçable ; budget de risque et suspension ; journal avec résultat et frais ; tableau de bord ; export JSON ; tests métier et API. Aucun ordre réel n'est envoyé.

## À construire avant un usage partagé

1. Comptes personnels, authentification, autorisations, sauvegardes restaurables et chiffrement TLS.
2. Base transactionnelle avec migrations, suppression/export individuels et gestion de la conservation.
3. Import de données de marché validées avec provenance, horodatage et contrôles de qualité.
4. Valeur de point par instrument, frais, spread, glissement et conventions de devise dans les calculs.
5. Tests sur les contrats d'instruments et sur des jeux historiques indépendants.
6. Connecteurs de démonstration uniquement après revue des règles de risque, de la fiabilité et des droits d'accès.
7. Mesures de performance, surveillance et procédure de reprise.

Les RFC d'origine décrivent une ambition de long terme. Elles sont conservées dans `docs/reference-original/` comme références, pas comme preuve qu'une fonction est livrée.
