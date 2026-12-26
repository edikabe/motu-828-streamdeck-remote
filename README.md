# MOTU 828 · Stream Deck

Télécommande de la MOTU 828 (2024) pour le Stream Deck **15 touches**. Une seule sortie à l’écran, avec les mêmes commandes quelle que soit la disposition des vumètres.

**État : maquette interactive**, pas encore un plugin Elgato installable. Le signal est fictif, sans audio, connexion à la 828 ni écriture de réglages sur la machine.

La maquette de la télécommande et de son panneau de configuration se trouve sur la branche locale `prototype/vumetres`. Sur cette branche, ouvrir `prototype/index.html` dans un navigateur.

## Pour le futur plugin

- Tester un [profil livré avec le plugin](https://docs.elgato.com/streamdeck/sdk/guides/profiles) à trois pages, piloté par une liste dans [l’inspecteur de propriétés](https://docs.elgato.com/streamdeck/sdk/guides/ui). Chaque page correspond à une disposition, pas à une sortie. Vérifier le [changement de page](https://docs.elgato.com/streamdeck/sdk/references/websocket/plugin#switchtoprofile) et la fluidité des huit touches sur le matériel.
- Utiliser le serveur local [828 Remote](https://github.com/edikabe/motu-828-remote-app) pour les commandes et les retours d’état, sans réimplémenter CueMix. Ni démarrage, ni changement de sortie ou de disposition, ni reconnexion ne doivent écrire de réglage audio.
- Comme sur la [télécommande physique](https://github.com/edikabe/motu-828-physical-remote), les mesures manquantes de MAIN OUT et LINE OUT sont affichées comme indisponibles, jamais comme un silence. Le niveau après volume reste une estimation.

Auteur : **Edikabe** (`edikabe`).
