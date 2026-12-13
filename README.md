# Séance

Appli perso de muscu + eau, installable sur iPhone (web app).

- Ouvrir le site GitHub Pages dans **Safari** → Partager → **Sur l'écran d'accueil**.
- Ouvrir l'appli depuis l'icône → Semaine → Réglages → **activer les notifications**.
- Les notifications sont envoyées par GitHub Actions (`.github/workflows/notifs.yml`, toutes les 10 min), avec les clés `VAPID_PUBLIC` et `VAPID_PRIVATE` dans les secrets du dépôt, vers les abonnements listés dans `subs.json`.
