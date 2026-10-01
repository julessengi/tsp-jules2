# Sécurité de la V1 locale

- Le serveur écoute sur `127.0.0.1` par défaut. L'accès est réservé à l'ordinateur hôte.
- Chaque démarrage crée un jeton aléatoire de 256 bits inséré dans la page locale. L'API exige ce jeton dans l'en-tête `x-tsp-token`. Les requêtes modifiant les données rejettent une origine étrangère.
- Les réponses interdisent la mise en cache et ajoutent une politique de contenu restrictive.
- Les saisies sont validées côté serveur ; l'interface échappe les champs de texte avant affichage.
- La base JSON est enregistrée sous `.local/`, hors du dépôt public. Le système écrit une version temporaire puis la renomme pour limiter les fichiers partiels.
- Il n'y a ni compte utilisateur, ni HTTPS, ni sauvegarde automatique, ni chiffrement des données au repos. Un administrateur de l'ordinateur peut accéder aux données.
- Ne saisissez ni identifiants de courtier, ni clé API de trading, ni données sensibles d'autres personnes. Une sauvegarde exportée doit rester privée.
- Un accès Internet ou multi-utilisateur demanderait une authentification individuelle, une base transactionnelle, des sauvegardes vérifiées, TLS, des autorisations et un audit de sécurité.

Docker publie le port uniquement sur l'adresse locale de l'hôte, tandis que le processus écoute sur le réseau interne du conteneur. Cette exception est limitée à `compose.yaml`. Ne publiez pas le port vers Internet.
