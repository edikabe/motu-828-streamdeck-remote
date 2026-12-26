# Historique

## [0.3.0](https://github.com/edikabe/motu-828-streamdeck-remote/releases/tag/v0.3.0) — 2026-12-26

Première version distribuée sur le dépôt privé. L’installateur inclut le profil 15 touches et les trois formats des essais locaux. Les réglages existants restent compatibles (schéma 1) : sans adresse enregistrée, le plugin conserve `ws://127.0.0.1:8280`.

- URL et port de 828 Remote configurables dans l’inspecteur. Cible commune aux appareils, mémorisée séparément de la disposition et modifiée uniquement via **Appliquer**. Reconnexion des quatre flux sans rejeu des commandes ni reprise des appuis prolongés.
- Correction du faux avertissement de 12 touches manquantes : après une déconnexion USB, Stream Deck peut conserver des actions visibles sans répéter `willAppear`. Le plugin les récupère maintenant auprès du SDK et attend que les touches finissent d’apparaître avant de signaler les absences.

## 0.2.0 — Essai local

- Trois formats dans le panneau avec aperçu 5 × 3 : **Original**, **Écran dédié** et **Grands vumètres**. Les deux derniers réservent le coin inférieur droit pour une action Stream Deck dans chacune des 17 positions.
- Conservation des réglages existants en format Original. Aucun changement de profil automatique. Avertissement si la touche MOTU doit être replacée au retour aux 15 touches.
- En A · Grands vumètres, les deux flèches affichent la sortie et son volume. Les commandes audio sont bloquées si l’une manque.

## 0.1.0 — Essai local

- Première implémentation du plugin Stream Deck 15 touches et du profil MOTU 828.
- Quatre dispositions, 17 positions, trois thèmes, sélection des sorties, pas de volume, maintien borné et réglages de vumètres.
- Synchronisation locale avec 828 Remote, MUTE par sortie, MONO sur Monitoring, reconnexion sans rejeu et blocage des commandes inconnues.
