# Ski Pyrénées

Application web installable : météo et enneigement de 43 stations, traceur GPS, groupe entre amis, carnet, secours.

## Mise en ligne
Déposer tout le dossier sur un hébergement **HTTPS** (GitHub Pages, Netlify…). Le GPS et l'installation ne marchent pas sans HTTPS.
Sur le téléphone : ouvrir l'adresse, puis « Ajouter à l'écran d'accueil ».
À chaque mise à jour des fichiers, changer `VERSION` dans `sw.js`.

## Services utilisés
- Météo : api.open-meteo.com (gratuit pour un usage non commercial, sans clé)
- Cartes : OpenTopoMap, IGN, OpenSnowMap (usage modéré)
- Groupe : relais MQTT publics HiveMQ et EMQX, contenu chiffré (AES-GCM, clé tirée du code). Sans garantie de service ; pour un usage large, mettre son propre relais dans `relais.js`.

- Appels : WebRTC direct entre téléphones, serveurs STUN publics de Google et Cloudflare. Pour que les appels passent sur tous les réseaux mobiles, ajouter un serveur TURN dans `GLACE` (`appel.js`).

- Alerte chute : seuils `CHOC` et `CALME` dans `calculs.js`, à ajuster sur de vraies descentes.
- Mise en ligne : le site est servi depuis la branche `gh-pages`, copie de `main`.

## Fichiers
`calculs.js` neige, note, analyse GPS · `relais.js` liaison du groupe · `appel.js` appels et vocaux · `app.js` interface · `stations.js` liste des stations · `meteo-secours.json` météo figée, utilisée seulement si le service ne répond pas · `exemple.json` journée fabriquée.
