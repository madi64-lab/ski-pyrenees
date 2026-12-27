// id, nom, secteur, pays, latitude, longitude, altitude bas, altitude haut
// Altitudes arrondies : les sources diffèrent de quelques dizaines de mètres selon ce qu'elles mesurent.
const STATIONS = [
  ['lpsm', 'La Pierre Saint-Martin', 'Béarn', 'FR', 42.970, -0.750, 1500, 2150],
  ['gourette', 'Gourette', 'Béarn', 'FR', 42.950, -0.335, 1350, 2450],
  ['artouste', 'Artouste', 'Béarn', 'FR', 42.875, -0.405, 1400, 2100],
  ['cauterets', 'Cauterets, cirque du Lys', 'Bigorre', 'FR', 42.890, -0.155, 1730, 2415],
  ['luz', 'Luz-Ardiden', 'Bigorre', 'FR', 42.880, -0.060, 1680, 2500],
  ['gavarnie', 'Gavarnie-Gèdre', 'Bigorre', 'FR', 42.730, -0.050, 1850, 2400],
  ['hautacam', 'Hautacam', 'Bigorre', 'FR', 42.973, 0.010, 1500, 1800],
  ['tourmalet', 'Grand Tourmalet, La Mongie', 'Bigorre', 'FR', 42.905, 0.165, 1400, 2500],
  ['piau', 'Piau-Engaly', 'Aure', 'FR', 42.780, 0.150, 1850, 2600],
  ['saintlary', 'Saint-Lary', 'Aure', 'FR', 42.820, 0.275, 1700, 2515],
  ['vallouron', 'Val Louron', 'Louron', 'FR', 42.795, 0.385, 1450, 2100],
  ['peyragudes', 'Peyragudes', 'Louron', 'FR', 42.785, 0.435, 1600, 2400],
  ['luchon', 'Luchon-Superbagnères', 'Luchonnais', 'FR', 42.765, 0.575, 1440, 2260],
  ['mourtis', 'Le Mourtis', 'Comminges', 'FR', 42.910, 0.755, 1400, 1800],
  ['guzet', 'Guzet', 'Ariège', 'FR', 42.780, 1.300, 1100, 2050],
  ['olmes', 'Les Monts d’Olmes', 'Ariège', 'FR', 42.850, 1.745, 1410, 1950],
  ['ax', 'Ax 3 Domaines', 'Ariège', 'FR', 42.690, 1.800, 1400, 2300],
  ['ascou', 'Ascou-Pailhères', 'Ariège', 'FR', 42.729, 1.970, 1500, 2060],
  ['mijanes', 'Mijanès-Donezan', 'Ariège', 'FR', 42.728, 2.025, 1530, 2000],
  ['camurac', 'Camurac', 'Pays de Sault', 'FR', 42.780, 1.915, 1400, 1800],
  ['porte', 'Porté-Puymorens', 'Cerdagne', 'FR', 42.555, 1.810, 1640, 2470],
  ['fontromeu', 'Font-Romeu Pyrénées 2000', 'Cerdagne', 'FR', 42.525, 2.010, 1700, 2213],
  ['cambre', 'Cambre d’Aze', 'Cerdagne', 'FR', 42.475, 2.105, 1640, 2424],
  ['angles', 'Les Angles', 'Capcir', 'FR', 42.560, 2.050, 1600, 2375],
  ['formigueres', 'Formiguères', 'Capcir', 'FR', 42.620, 2.050, 1750, 2320],
  ['arcalis', 'Ordino Arcalís', 'Andorre', 'AD', 42.635, 1.485, 1940, 2623],
  ['palarinsal', 'Pal Arinsal', 'Andorre', 'AD', 42.565, 1.455, 1550, 2492],
  ['grandvalira', 'Grandvalira', 'Andorre', 'AD', 42.555, 1.690, 1710, 2620],
  ['candanchu', 'Candanchú', 'Aragon', 'ES', 42.785, -0.535, 1530, 2400],
  ['astun', 'Astún', 'Aragon', 'ES', 42.810, -0.506, 1700, 2300],
  ['formigal', 'Formigal', 'Aragon', 'ES', 42.785, -0.400, 1500, 2250],
  ['panticosa', 'Panticosa', 'Aragon', 'ES', 42.710, -0.265, 1500, 2220],
  ['cerler', 'Cerler', 'Aragon', 'ES', 42.570, 0.555, 1500, 2630],
  ['baqueira', 'Baqueira Beret', 'Val d’Aran', 'ES', 42.700, 0.960, 1500, 2610],
  ['boitaull', 'Boí Taüll', 'Catalogne', 'ES', 42.480, 0.865, 2020, 2751],
  ['espot', 'Espot', 'Catalogne', 'ES', 42.560, 1.095, 1500, 2500],
  ['portaine', 'Port Ainé', 'Catalogne', 'ES', 42.430, 1.215, 1650, 2440],
  ['tavascan', 'Tavascan', 'Catalogne', 'ES', 42.690, 1.235, 1750, 2250],
  ['comte', 'Port del Comte', 'Catalogne', 'ES', 42.175, 1.560, 1690, 2400],
  ['nuria', 'Vall de Núria', 'Catalogne', 'ES', 42.397, 2.153, 1964, 2252],
  ['vallter', 'Vallter', 'Catalogne', 'ES', 42.427, 2.265, 1960, 2535],
  ['masella', 'Masella', 'Catalogne', 'ES', 42.345, 1.900, 1600, 2535],
  ['molina', 'La Molina', 'Catalogne', 'ES', 42.335, 1.945, 1700, 2537],
].map(([id, nom, zone, pays, lat, lon, bas, haut]) => ({ id, nom, zone, pays, lat, lon, bas, haut }));
// Autres noms sous lesquels on cherche une station (villages, secteurs, anciens noms)
const ALIAS = { lpsm: 'Arette PSM', artouste: 'Fabrèges Laruns', gourette: 'Eaux-Bonnes', tourmalet: 'Barèges Super-Barèges Pic du Midi', saintlary: 'Pla d’Adet Espiaube', peyragudes: 'Agudes Peyresourde', luchon: 'Bagnères-de-Luchon', guzet: 'Aulus Ustou', ax: 'Bonascre Saquet Ax-les-Thermes', ascou: 'Pailhères Ascou-Pailhères', mijanes: 'Mijanes Donezan Ariège', fontromeu: 'Bolquère P2000', cambre: 'Eyne Saint-Pierre-dels-Forcats', grandvalira: 'Pas de la Case Soldeu El Tarter Canillo Encamp Grau Roig', palarinsal: 'La Massana Vallnord', formigal: 'Sallent', cerler: 'Benasque', baqueira: 'Vielha Bonaigua', vallter: 'Vallter 2000 Setcases', nuria: 'Queralbs', molina: 'Alp 2500', masella: 'Alp 2500' };
const mots = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(m => m === 'st' ? 'saint' : m);
function proche(a, b) { // au plus une lettre en trop, en moins ou différente
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}
function trouve(s, q) { // chaque mot tapé doit commencer un mot du nom, ou lui ressembler à une lettre près
  const n = mots(`${s.nom} ${s.zone} ${ALIAS[s.id] || ''}`), colle = n.join(''); return mots(q).every(m => n.some(w => w.startsWith(m) || m.length > 4 && [-1, 0, 1].some(k => proche(m, w.slice(0, m.length + k)))) || m.length > 4 && colle.includes(m));
}
// Bulletins d'avalanche officiels
const BULLETINS = { FR: ['Météo-France', 'https://meteofrance.com/meteo-montagne/pyrenees/risques-avalanche'], AD: ['Meteo.ad', 'https://www.meteo.ad/estatneu'], ARAGON: ['AEMET', 'https://www.aemet.es/es/eltiempo/prediccion/montana/boletin_peligro_aludes'], CAT: ['ICGC', 'https://bpa.icgc.cat/'] };
const bulletin = s => BULLETINS[s.pays === 'ES' ? s.zone === 'Aragon' ? 'ARAGON' : 'CAT' : s.pays];
// Pages webcams, trouvées par recherche web en décembre 2026 : station ou gestionnaire quand la page existe, sinon office de tourisme ou annuaire
const NPY = 'https://www.n-py.com/en/', BGX = 'https://www.bergfex.com/', ARI = 'https://www.ariegepyrenees.com/';
const WEBCAMS = {
  lpsm: ['N’PY', NPY + 'pierre-saint-martin/webcams'], gourette: ['N’PY', NPY + 'gourette/webcams'], cauterets: ['N’PY', NPY + 'node/141'], luz: ['N’PY', NPY + 'luz-ardiden/webcams'], tourmalet: ['N’PY', NPY + 'grand-tourmalet/webcams'], piau: ['N’PY', NPY + 'live-news-pyrenees/webcams'], peyragudes: ['N’PY', NPY + 'peyragudes/webcams'],
  artouste: ['Bergfex', BGX + 'artouste/webcams/'], hautacam: ['Vallées de Gavarnie', 'https://www.valleesdegavarnie.com/en/webcams/'], gavarnie: ['Gavarnie-Gèdre', 'https://www.gavarnie-gedre.fr/webcams/'], saintlary: ['Altiservice', 'https://www.altiservice.com/saint-lary/webcams'], vallouron: ['Bergfex', BGX + 'val-louron/webcams/'], luchon: ['Bergfex', BGX + 'luchon-superbagneres/webcams/'], mourtis: ['Pyrénées 31', 'https://www.pyrenees31.com/preparer/stations/mourtis/webcams'],
  guzet: ['Ariège Pyrénées', ARI + 'fr/preparer/partir-a-la-neige/webcams/guzet/'], olmes: ['Bergfex', BGX + 'monts-d-olmes/webcams/'], ax: ['Ariège Pyrénées', ARI + 'en/preparer/partir-a-la-neige/webcams/ax-3-domaines/'], ascou: ['Ariège Pyrénées', ARI + 'en/preparer/partir-a-la-neige/webcams/ascou/'], mijanes: ['Ariège Pyrénées', ARI + 'en/preparer/partir-a-la-neige/webcams/mijanes-donezan/'], camurac: ['Bergfex', 'https://www.bergfex.at/camurac/webcams/'],
  porte: ['Trio Pyrénées', 'https://www.trio-pyrenees.com/porte-puymorens/webcams/'], cambre: ['Trio Pyrénées', 'https://www.trio-pyrenees.com/cambre-aze/webcams/'], formigueres: ['Trio Pyrénées', 'https://www.trio-pyrenees.com/webcams/'], fontromeu: ['Alti-Mag', 'https://www.alti-mag.com/webcams-des-pyrenees/webcams-font-romeu'], angles: ['Bergfex', BGX + 'les-angles/webcams/'],
  arcalis: ['Ordino Arcalís', 'https://www.ordinoarcalis.com/en/resort/webcams'], palarinsal: ['Pal Arinsal', 'https://www.palarinsal.com/en/resort/webcams'], grandvalira: ['Grandvalira', 'https://www.grandvalira.com/en/resort/live-webcams'],
  candanchu: ['Candanchú', 'https://candanchu.com/es/webcams'], astun: ['Bergfex', BGX + 'astun/webcams/'], formigal: ['Formigal-Panticosa', 'https://www.formigal-panticosa.com/fr/webcam-formigal-panticosa-france.html'], panticosa: ['Formigal-Panticosa', 'https://www.formigal-panticosa.com/fr/webcam-formigal-panticosa-france.html'], cerler: ['Aramón', 'https://www.aramon.com/listado-de-webcams.html'],
  baqueira: ['Bergfex', BGX + 'baqueira-beret/webcams/'], boitaull: ['OnTheSnow', 'https://www.onthesnow.co.uk/pirineo-catalan/boi-tauell/webcams'], espot: ['Estiber', 'https://www.estiber.com/es_ES/ofertas-esqui-espot/webcams'], portaine: ['Estiber', 'https://www.estiber.com/es_ES/ofertas-esqui-port-aine/webcams'], tavascan: ['Skiinfo', 'https://www.skiinfo.fr/catalogne/tavascan-pleta-del-prat/webcams'], comte: ['Bergfex', BGX + 'port-del-comte/webcams/'], nuria: ['Bergfex', BGX + 'valdenuria/webcams/'], vallter: ['Bergfex', BGX + 'vallter-2000/webcams/'], masella: ['Bergfex', BGX + 'la-masella/webcams/'], molina: ['Bergfex', BGX + 'la-molina/webcams/'],
};
