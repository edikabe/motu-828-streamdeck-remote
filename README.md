# MOTU 828 Studio · Stream Deck

Télécommande pour la **MOTU 828 (2024)** et le **Stream Deck 15 touches** classique (5 × 3). Une seule sortie à la fois, sans encodeur. Par défaut, le plugin communique avec [828 Remote](https://github.com/edikabe/motu-828-remote-app) sur le même ordinateur. C’est le serveur Rust qui dialogue avec CueMix 5, pas le plugin.

**[Télécharger la dernière version publiée](https://github.com/edikabe/motu-828-streamdeck-remote/releases/latest/download/net.edikabe.motu828.streamDeckPlugin)** · [Notes de version](https://github.com/edikabe/motu-828-streamdeck-remote/releases/latest)

Les formats 15 touches et 14 + 1 ont été essayés sur un Stream Deck MK.2 sous macOS. Le Mini à six touches n’est pas pris en charge.

## Passer de la 0.3.0 à la 1.0.0

**Nouvel identifiant : `net.edikabe.motu828`.** Stream Deck traite Studio comme une extension distincte de `com.edikabe.motu828`. Le paquet ne convertit pas les profils existants et ne lit pas les réglages de l’ancien plugin.

1. Garder l’ancienne extension et son profil **MOTU 828**. Noter la sortie, l’adresse du serveur et les préférences utiles.
2. Installer Studio comme indiqué ci-dessous. Sélectionner **MOTU 828 Studio** et régler la nouvelle instance. Les réglages initiaux sont Monitoring, serveur local, palette MOTU Original, style Original et répétition désactivée.
3. Vérifier la sortie, le niveau et les modes avant toute commande. Replacer les éventuelles actions personnelles sur le nouveau profil seulement. Ne pas mélanger les deux générations de touches sur une même grille.
4. Pour revenir en arrière, sélectionner le profil **MOTU 828**. Ne pas supprimer l’ancien plugin tant que ses actions sont utilisées.

## Installation locale

1. Avec l’application Stream Deck **7.1 ou ultérieure**, ouvrir `net.edikabe.motu828.streamDeckPlugin` téléchargé depuis la [release GitHub](https://github.com/edikabe/motu-828-streamdeck-remote/releases/latest) et accepter l’installation. Pour produire le paquet depuis les sources, voir [Compilation](#compilation).
2. **Première installation de Studio :** accepter le profil **MOTU 828 Studio** inclus, puis le choisir sur le Stream Deck 15 touches. Le plugin ne force pas de bascule à l’installation. Si le profil Studio existe déjà, ne pas le réimporter. Si le profil n’est pas proposé, importer `dist/MOTU 828 Studio.streamDeckProfile` après compilation ou suivre l’étape 3.
3. En cas de problème d’import, créer un **nouveau profil vide** et placer l’action **MOTU 828 Studio → Télécommande 828** sur les 15 touches. Ne pas l’ajouter par-dessus un profil personnel. Chaque touche déduit son rôle de sa position physique.
4. Dans l’éditeur, sélectionner une touche MOTU pour ouvrir ses réglages. La sortie et la disposition sont propres à chaque appareil. L’adresse de 828 Remote est commune à tous les appareils. Ces réglages sont mémorisés dans Stream Deck, pas sur la carte.
5. Lancer CueMix 5 puis, dans le dépôt `motu-828-remote-app` configuré pour la carte, lancer `cargo run -- serve` uniquement si le serveur ne tourne pas déjà (par exemple via `launchd`). Voir le [guide du serveur](https://github.com/edikabe/motu-828-remote-app/blob/main/docs/fr/server.md). Ne pas exposer le port 8280 sur le réseau.

## Choisir le serveur 828 Remote

Dans l’éditeur Stream Deck, cliquer sur une touche **Télécommande 828** puis ouvrir **Serveur 828 Remote** en haut de l’inspecteur. L’adresse affichée dans le titre est celle utilisée par le plugin.

1. Saisir l’**URL du serveur** (par défaut `ws://127.0.0.1`) et le **port** (par défaut `8280`, entre 1 et 65535). Un hôte seul ou une adresse complète telle que `http://localhost:8280/ws` sont acceptés. Si l’URL contient un port, le champ **Port** se remplit automatiquement. `http` et `https` deviennent `ws` et `wss`. Un préfixe de chemin est conservé. Ne pas saisir d’identifiants ni de paramètres de requête.
2. Cliquer sur **Appliquer**. La saisie seule ne change rien. Le serveur est commun à tous les appareils de cette installation, indépendamment des dispositions. Le plugin interrompt les maintiens, abandonne les anciennes commandes et attend les nouveaux états avant de réactiver les commandes. Vérifier la sortie et son volume avant de piloter la carte.
3. Pour revenir au serveur local, choisir **Valeurs par défaut**, puis **Appliquer**. Le bouton **Réinitialiser** de la disposition ne modifie pas la connexion.

Il s’agit de l’adresse de **828 Remote**, pas de celle de CueMix ni de l’interface audio. Ce réglage ne déplace pas le serveur. Le serveur Rust actuel écoute uniquement sur `127.0.0.1:8280` et contrôle l’en-tête `Host`. Une autre adresse nécessite un service compatible déjà disponible à cette adresse. L’API n’est pas authentifiée : ne pas exposer le serveur à Internet. Ne se connecter qu’à une destination de confiance.

## Premier essai

**Retirer les casques et commencer à faible niveau.** Avant de lancer le serveur, vérifier que l’afficheur indique **HORS LIGNE**. Après connexion, comparer la sortie et le volume à CueMix. Une valeur inconnue (`—`) bloque le réglage. Vérifier aussi les deux canaux avant de monter le volume ou de quitter MUTE.

- **◀ / ▶** changent la sortie à contrôler, sans changer le routage ni écrire de volume. Le bouton **Avec vumètre** de l’inspecteur ne garde que Monitoring et les deux casques.
- Appuyer une fois sur **−**. Vérifier dans CueMix que seule la sortie voulue a baissé de 1 dB. Modifier ensuite son niveau dans CueMix et vérifier que l’afficheur suit.
- **− / +** : pas de 1, 2 ou 3 dB. La répétition est désactivée par défaut. Si elle est activée, le maintien est limité à +6 dB ou −30 dB par appui, pas initial compris. Une seule commande peut être en vol ; un geste refusé n’est jamais rejoué.
- **MUTE** vise la sortie courante. **MONO** ne vise que Monitoring, jamais Main Out 1–2. Un voyant éteint indique une fonction indisponible ou inconnue. Les états publiés après une écriture sont des estimations, pas des confirmations matérielles.
- Couper le serveur : les commandes audio se bloquent et les vumètres s’éteignent. La reconnexion est automatique, sans reprise des appuis interrompus.

## Mute sur l’écran sortie / dB · depuis la 1.1.0

Sélectionner une touche MOTU dans Stream Deck et cocher **Mute sur l’écran sortie / dB** sous les positions des vumètres. L’option est active par défaut sur un nouvel appareil. Un appareil déjà configuré conserve ses touches séparées jusqu’à l’activation explicite de l’option. Le profil reste le même.

- **Appuyer sur la valeur en dB** envoie immédiatement la commande Mute à la sortie affichée. Dès que 828 Remote publie le nouvel état, un haut-parleur barré apparaît environ 500 ms. La sortie et le niveau reviennent ensuite sur le fond Mute avec la mention **MUTE**.
- **Appuyer à nouveau** rétablit le son. Le haut-parleur avec des ondes apparaît brièvement, puis le fond et l’affichage en dB redeviennent normaux. Le volume réglé ne change pas. **MUTE ?** indique un état inconnu : pas de nouvelle bascule tant que l’état manque.
- L’ancienne touche Mute est libre dans cette disposition. **Exception : A · Grands vumètres**, où il n’y avait pas d’écran distinct. La touche Mute devient alors l’écran cliquable et les flèches ne servent qu’à changer de sortie.
- Pour revenir aux touches séparées, décocher l’option. Si la touche libre a été remplacée par une autre action, y remettre **Télécommande 828** avant de revenir aux touches séparées ou de changer de disposition.

## Disposition et réglages

Sélectionner une touche MOTU dans l’éditeur. Les trois boutons **Format** conservent la disposition A/B/C/D, la position choisie pour chacune, le thème et la sortie active. L’aperçu 5 × 3 présente les rôles des touches et non des mesures audio. Les flèches restent côte à côte, tout comme les boutons de volume. Un changement de format arrête les appuis prolongés sans envoyer de commande audio.

| Format | A · Rangées | B · Colonnes et C · Compact | D · Pleine hauteur, à droite |
| --- | --- | --- | --- |
| **Original** · 15 touches | 4 touches par canal | Afficheur en bas au centre | Deux colonnes entières |
| **Écran dédié** · 14 + 1 | 3 touches par canal, afficheur séparé | Afficheur remonté, volume en bas | L/R ensemble sur la 4ᵉ colonne |
| **Grands vumètres** · 14 + 1 | 4 touches par canal, écran sur Mute ou affichage réparti sur ◀ / ▶ | Volume remonté, afficheur en bas | Seule la base des deux canaux est partagée |

### Réserver une touche de navigation

1. Choisir **Écran dédié** ou **Grands vumètres**. La touche inférieure droite devient violette et indique **LIBRE** tant qu’elle contient encore l’action MOTU. Elle n’envoie plus de commande. L’aperçu la repère par **Page**.
2. Dans Stream Deck, remplacer cette touche par **Page suivante**, une action de changement de profil ou toute autre action. C’est l’action native qui gère la navigation : le plugin ne crée pas de page et ne modifie pas les profils. Le coin reste réservé dans les 17 positions des deux formats 14 + 1.
3. Pour revenir aux 15 touches, choisir **Original** et, si nécessaire, replacer l’action **Télécommande 828** en bas à droite. Le panneau signale la touche manquante sans écraser l’action personnelle. Pas besoin de réimporter le profil.

Comme les autres réglages, le format s’applique à toutes les touches MOTU du même appareil. Le profil fourni et les préférences des versions antérieures restent en **Original** par défaut (schéma 1, champ `format` facultatif). Les commandes audio sont bloquées si l’écran manque. En A · Grands vumètres avec les touches séparées, les deux flèches forment l’écran et doivent être présentes.

### Les 17 positions du format Original

Choisir une disposition puis cliquer sur une miniature **Position des vumètres**. La configuration initiale est **D · Pleine hauteur**, à droite.

Le tableau indique les touches libres en mode séparé. Avec **Mute sur l’écran sortie / dB**, ajouter une touche libre à chaque position du format Original.

| Disposition | Vumètres | Positions | Touches sans fonction MOTU |
| --- | --- | ---: | ---: |
| A · Rangées | 4 touches horizontales par canal | 2 | 0 |
| B · Colonnes | 2 touches en hauteur | 5 | 4 ou 6 |
| C · Compact | 1 touche stéréo | 5 | 7 |
| D · Pleine hauteur | 3 touches en hauteur | 5 | 2 ou 5 |

Sur B et D, le centre exact place les deux barres indépendantes sur une même colonne. Les autres positions utilisent deux colonnes.

### Style graphique et palette

Sur une touche **Télécommande 828** de Studio, choisir **Style graphique** et **Palette** sous l’aperçu. Ces réglages indépendants s’appliquent à l’appareil, sans modifier la sortie, la disposition ou le son. Le coin réservé reste violet. Le panneau présente les rôles des touches ; le dessin et les mesures s’affichent sur le Stream Deck.

**14 palettes** : MOTU Original, Studio ambre, Monochrome, Minuit, Synthwave, Phosphore, Porcelaine, Lagune, Sakura, Cassette, Ultraviolet, Volcan, Rallye et Sauge.

| Styles | Représentation |
| --- | --- |
| Original · Matrice LED · À aiguilles · Minimal | Segments, points lumineux, cadrans ou barres continues |
| Orbites · Cascade · Chevrons · Ruban | Arcs, historique, flèches empilées ou graduation mobile |
| Fluide · Voxels · Flipper · Sillage | Colonnes animées, relief, chiffres à sept segments ou niveaux en miroir |
| Suisse · Régie · Prisme · Trame | Typographie, LED fixes avec crêtes, biseaux ou lignes fines |

Le niveau des vumètres est estimé, pas une mesure en dBFS étalonnée. Le plafond visuel peut écrêter l’affichage. Les historiques d’Orbites, Cascade et Sillage utilisent au plus quatre secondes de niveaux en mémoire, jamais de son enregistré. Un changement de sortie ou une perte du signal efface cet historique. Le mouvement visuel de Fluide est décoratif.

**Vumètres.** Les mesures proviennent de Monitoring et des deux casques uniquement. `VU N/D` signifie absence de mesure sur les sorties MAIN/LINE, pas silence. Les barres expirent après 750 ms sans trame. Le mode **Avant volume** suit le signal avant atténuation. **Après volume** applique la courbe provisoire de la [télécommande physique](https://github.com/edikabe/motu-828-physical-remote), le volume affiché et le MUTE estimé. Seul Phones #2 a servi à l’étalonnage. La pleine échelle (−40 à 0 dB) et le maintien des crêtes sont purement visuels.

## Compilation

Node.js 24 ou ultérieur et npm. Depuis la racine du dépôt :

```sh
npm ci
npm run package
```

Pour réinstaller une même version SemVer en essai local, incrémenter `streamDeckBuild` dans `package.json` et le quatrième nombre de `Version` dans le manifeste. Stream Deck ignore les paquets de version identique.

`npm run check` vérifie les types, compile les deux programmes, lance les tests et valide le plugin via le CLI Elgato. `npm run package` exécute ces contrôles puis produit l’installateur et le profil dans `dist/`. Avec Mise : `mise run install`, puis `mise run package`. Aucune de ces tâches n’installe le plugin dans l’application Stream Deck.

## Repères techniques

- `src/model.ts` : carte commune des 3 × 17 placements et validation de la configuration. `src/render.ts`, `src/meters.ts`, `src/svg.ts` et `src/themes.ts` : commandes, vumètres et palettes. `ui/` : inspecteur de propriétés local, sans CDN.
- `src/plugin.ts` : SDK Elgato, persistance par appareil et actualisation des images modifiées. Les vumètres sont échantillonnés à 12,5 images/s au maximum. `src/deck.ts` gère les gestes et l’échelle.
- `src/remote.ts` : une liaison partagée, par défaut sur `ws://127.0.0.1:8280`, avec quatre flux (`/ws`, `/ws/watch`, `/ws/modes`, `/ws/meters`). Le plugin n’envoie que des variations relatives et des consignes booléennes explicites. Le schéma 1 accepte les champs facultatifs `server`, `style` et `muteReadout` (en leur absence : serveur local, style Original et Mute séparé). Cela ne transfère pas les données entre identifiants. Une adresse enregistrée invalide force le mode hors ligne. Ni adresse distante ni numéro de série dans le profil.
- `scripts/profile.mjs` génère un profil indépendant des profils utilisateur. Les tests démarrent de faux serveurs sur des ports éphémères pour vérifier les échanges sans accéder à la vraie carte.
- Les [maquettes de vumètres](https://github.com/edikabe/motu-828-streamdeck-remote/tree/prototype/vumetres/prototype) et le [comparatif des trois formats](https://github.com/edikabe/motu-828-streamdeck-remote/tree/prototype/touche-page/prototype/touche-page) restent sur leurs branches respectives.
- [Comparatif interactif des 16 styles](https://github.com/edikabe/motu-828-streamdeck-remote/blob/prototype/themes/prototype/themes/index.html) : télécharger et ouvrir le HTML autonome. Le signal est simulé.

Auteur : **Edikabe** (`edikabe`). Projet indépendant, sans affiliation à MOTU ou Elgato.
