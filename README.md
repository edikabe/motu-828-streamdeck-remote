# MOTU 828 · Stream Deck

Télécommande de la MOTU 828 (2024) pour le Stream Deck **15 touches**. Une seule sortie à l’écran, avec les mêmes commandes quelle que soit la disposition des vumètres.

**État : maquette interactive**, pas encore un plugin Elgato installable. Le signal est fictif, sans audio, connexion à la 828 ni écriture de réglages sur la machine.

## Essayer la maquette

Ouvrir [prototype/index.html](prototype/index.html) dans un navigateur. Aucun paquet à installer. Pour servir la page en local avec Python 3, lancer `mise run prototype` à la racine du dépôt puis ouvrir [127.0.0.1:8282](http://127.0.0.1:8282/).

1. Cliquer sur **Avec vumètre** pour ne parcourir que Monitoring et les deux casques. Les flèches changent de sortie et **− / +** règlent le volume. **MUTE** coupe la sortie, **MONO** n’est disponible que sur Monitoring.
2. Cliquer sur l’afficheur en dB pour rejoindre les réglages. Choisir la **Disposition** puis cliquer sur une miniature sous **Position des vumètres**. Les touches colorées indiquent l’emplacement des barres. Les commandes se déplacent par paires sans modifier le son.
3. Chaque disposition conserve sa position tant que la maquette reste ouverte. Les touches ← et → du clavier permettent de comparer les dispositions hors des champs de saisie. Cliquer sur **Figer** pour comparer les rendus à signal identique.
4. Tester les thèmes, la pleine échelle et le maintien des crêtes. En mode **Avant volume**, le vumètre simulé reste actif même si la sortie est coupée.

| Disposition | Vumètre stéréo | Touches libres |
| --- | --- | ---: |
| [A · Rangées](http://127.0.0.1:8282/?variant=A) | 4 touches par canal, horizontal | 0 |
| [B · Colonnes](http://127.0.0.1:8282/?variant=B) | 2 rangées, canaux séparés ou réunis au centre | 4 ou 6 |
| [C · Compact](http://127.0.0.1:8282/?variant=C) | 1 touche pour les deux canaux | 7 |
| [D · Pleine hauteur](http://127.0.0.1:8282/?variant=D) | 3 rangées, canaux séparés ou réunis au centre | 2 ou 5 |

Sur B et D, **Centre** place les deux barres indépendantes sur la troisième colonne. Les quatre autres positions occupent deux colonnes voisines : 1–2, 2–3, 3–4 ou 4–5.

Le panneau simule l’inspecteur de propriétés de Stream Deck. **Réinitialiser** rétablit les réglages de présentation et de navigation, pas les volumes. Recharger la page réinitialise la simulation ; `?variant=A`, `B`, `C` ou `D` choisit la disposition de départ.

## Pour le futur plugin

- Tester un [profil livré avec le plugin](https://docs.elgato.com/streamdeck/sdk/guides/profiles) à quatre pages, piloté par une liste dans [l’inspecteur de propriétés](https://docs.elgato.com/streamdeck/sdk/guides/ui). Chaque page correspond à une disposition, pas à une sortie. Vérifier le [changement de page](https://docs.elgato.com/streamdeck/sdk/references/websocket/plugin#switchtoprofile) et la fluidité des huit touches sur le matériel.
- Utiliser le serveur local [828 Remote](https://github.com/edikabe/motu-828-remote-app) pour les commandes et les retours d’état, sans réimplémenter CueMix. Ni démarrage, ni changement de sortie ou de disposition, ni reconnexion ne doivent écrire de réglage audio.
- Comme sur la [télécommande physique](https://github.com/edikabe/motu-828-physical-remote), les mesures manquantes de MAIN OUT et LINE OUT sont affichées comme indisponibles, jamais comme un silence. Le niveau après volume reste une estimation.

Auteur : **Edikabe** (`edikabe`).
