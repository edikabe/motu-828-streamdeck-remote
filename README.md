# MOTU 828 · Stream Deck

Télécommande de la MOTU 828 (2024) pour le Stream Deck **15 touches**. Une seule sortie à l’écran, avec les mêmes commandes quelle que soit la disposition des vumètres.

**État : maquette interactive**, pas encore un plugin Elgato installable. Le signal est fictif, sans audio, connexion à la 828 ni écriture de réglages sur la machine.

## Essayer la maquette

Ouvrir [prototype/index.html](prototype/index.html) dans un navigateur. Aucun paquet à installer. Pour servir la page en local avec Python 3, lancer `mise run prototype` à la racine du dépôt puis ouvrir [127.0.0.1:8282](http://127.0.0.1:8282/).

1. Cliquer sur **Avec vumètre** pour ne parcourir que Monitoring et les deux casques. Choisir la sortie avec les flèches du Stream Deck simulé. **− / +** règlent le volume, **MUTE** coupe la sortie, **MONO** n’est disponible que sur Monitoring.
2. Cliquer sur l’afficheur central pour rejoindre les réglages. Changer **Disposition** sans perdre la sortie, son volume ni son état MUTE. Les touches ← et → du clavier permettent aussi de comparer les dispositions hors des champs de saisie.
3. Cliquer sur **Figer** pour comparer les rendus à signal identique. Tester les thèmes, la pleine échelle et le maintien des crêtes. En mode **Avant volume**, le vumètre simulé reste actif même si la sortie est coupée.

| Disposition | Vumètre stéréo | Touches libres |
| --- | --- | ---: |
| [A · Rangées](http://127.0.0.1:8282/?variant=A) | 4 touches par canal, horizontal | 0 |
| [B · Colonnes](http://127.0.0.1:8282/?variant=B) | 2 touches par canal, vertical | 4 |
| [C · Compact](http://127.0.0.1:8282/?variant=C) | 1 touche pour les deux canaux | 7 |

Le panneau simule l’inspecteur de propriétés de Stream Deck. **Réinitialiser** rétablit les réglages de présentation et de navigation, pas les volumes. Recharger la page réinitialise la simulation ; `?variant=A`, `B` ou `C` choisit la disposition de départ.

## Pour le futur plugin

- Tester un [profil livré avec le plugin](https://docs.elgato.com/streamdeck/sdk/guides/profiles) à trois pages, piloté par une liste dans [l’inspecteur de propriétés](https://docs.elgato.com/streamdeck/sdk/guides/ui). Chaque page correspond à une disposition, pas à une sortie. Vérifier le [changement de page](https://docs.elgato.com/streamdeck/sdk/references/websocket/plugin#switchtoprofile) et la fluidité des huit touches sur le matériel.
- Utiliser le serveur local [828 Remote](https://github.com/edikabe/motu-828-remote-app) pour les commandes et les retours d’état, sans réimplémenter CueMix. Ni démarrage, ni changement de sortie ou de disposition, ni reconnexion ne doivent écrire de réglage audio.
- Comme sur la [télécommande physique](https://github.com/edikabe/motu-828-physical-remote), les mesures manquantes de MAIN OUT et LINE OUT sont affichées comme indisponibles, jamais comme un silence. Le niveau après volume reste une estimation.

Auteur : **Edikabe** (`edikabe`).
