{
const $ = id => document.getElementById(id), ARTEFACT = !!window.claude || /claude/.test(location.hostname);
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem('ski.' + k)) ?? d; } catch { return d; } };
const garder = (k, v) => { try { localStorage.setItem('ski.' + k, JSON.stringify(v)); } catch { } };
const nb = (v, d = 0) => v == null || !isFinite(v) ? '–' : v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const kmh = v => nb(v * 3.6), cm = v => v == null ? '–' : v > 0 && v < 1 ? '<\u202f1' : nb(v), deg = v => v == null ? '–' : nb(Math.round(v) || 0) + '°';
const duree = ms => { const m = Math.round(ms / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const PREF = { tri: 'note', pays: '', ville: 'Toulouse', fav: [], sel: '', ...lire('prefs', {}) }, garderPref = () => garder('prefs', PREF);

// ===== Icônes =====
const nuage = '<path d="M9 25a6 6 0 0 1 .6-12 8 8 0 0 1 15.2 2A5 5 0 0 1 25 25z" fill="#9fb3c8"/>', soleil = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f5a400"/>${[...Array(8)].map((_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `<path d="M${x + c * (r + 2)} ${y + s * (r + 2)}L${x + c * (r + 5)} ${y + s * (r + 5)}" stroke="#f5a400" stroke-width="2.4" stroke-linecap="round"/>`; }).join('')}`;
const IC = { soleil: soleil(17, 17, 7), voile: soleil(12, 11, 5) + nuage, nuage, neige: nuage + [[11, 29], [17, 32], [23, 29]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#3b8be0"/>`).join(''), pluie: nuage + [11, 17, 23].map(x => `<path d="M${x + 1} 27l-2 5" stroke="#3b8be0" stroke-width="2.4" stroke-linecap="round"/>`).join(''), brouillard: [10, 16, 22, 28].map((y, i) => `<path d="M${6 + i % 2 * 3} ${y}h20" stroke="#8fa4ba" stroke-width="3" stroke-linecap="round"/>`).join('') };
const icone = t => `<svg class="ic" viewBox="0 0 34 34" role="img" aria-label="${NOM_TEMPS[t]}">${IC[t]}</svg>`;

// ===== Météo =====
const API = 'https://api.open-meteo.com/v1/forecast', VARS = 'temperature_2m,apparent_temperature,precipitation,snow_depth,weather_code,cloud_cover,wind_gusts_10m,freezing_level_height', H1 = 3600e3;
const parisJour = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
let AUJ = parisJour(), JOUR = AUJ, meteo = {}, details = {}, dateDonnees = 0, secours = null, enDirect = false;
async function api(lieux) {
  const q = new URLSearchParams({ latitude: lieux.map(l => l[0]), longitude: lieux.map(l => l[1]), elevation: lieux.map(l => l[2]), hourly: VARS, past_days: 3, forecast_days: 7, timezone: 'Europe/Paris' });
  const r = await fetch(API + '?' + q, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('météo ' + r.status); const j = await r.json(); return (Array.isArray(j) ? j : [j]).map(x => x.hourly);
}
const lireSecours = () => secours ||= fetch('meteo-secours.json').then(r => r.ok ? r.json() : null).catch(() => null);
async function chargerTout() {
  const c = lire('meteo', null); if (c?.haut) { meteo = c.haut; dateDonnees = c.t; }
  if (dateDonnees && Date.now() - dateDonnees < H1 && STATIONS.every(s => meteo[s.id])) { enDirect = true; return dessiner(); } if (dateDonnees) dessiner(); else $('liste').innerHTML = '<li class="attente">Chargement de la météo…</li>';
  try { const r = await api(STATIONS.map(s => [s.lat, s.lon, s.haut])); meteo = Object.fromEntries(STATIONS.map((s, i) => [s.id, r[i]])); dateDonnees = Date.now(); enDirect = true; garder('meteo', { t: dateDonnees, haut: meteo }); }
  catch (e) { enDirect = false; const s = await lireSecours(); if (s && s.t > dateDonnees) { meteo = Object.fromEntries(Object.entries(s.lieux).map(([k, v]) => [k, v[1]])); dateDonnees = s.t; } }
  dessiner();
}
async function chargerDetail(s) {
  const c = details[s.id]; if (c && Date.now() - c.t < H1) return c.d;
  if (enDirect || !ARTEFACT) try { const d = await api([[s.lat, s.lon, s.bas], [s.lat, s.lon, s.haut]]); details[s.id] = { t: Date.now(), d }; garder('d.' + s.id, details[s.id]); return d; } catch { }
  const l = lire('d.' + s.id, null), z = await lireSecours(); if (l && (!z || l.t >= z.t)) return l.d; return z?.lieux[s.id] || null;
}
const VILLES = { Toulouse: [43.605, 1.444], Tarbes: [43.233, .078], Pau: [43.295, -.371], Bayonne: [43.493, -1.475], Bordeaux: [44.838, -.579], Foix: [42.965, 1.605], Perpignan: [42.699, 2.895], Montpellier: [43.611, 3.877], Saragosse: [41.649, -.889], Barcelone: [41.387, 2.168] };
let moi = null; const depart = () => PREF.ville === 'moi' && moi ? moi : VILLES[PREF.ville] || VILLES.Toulouse;
const nomJour = (j, o) => new Date(j + 'T12:00:00Z').toLocaleDateString('fr-FR', { timeZone: 'UTC', ...o });
const titreJour = j => j === AUJ ? 'aujourd’hui' : j === jourPlus(AUJ, 1) ? 'demain' : nomJour(j, { weekday: 'long' });

function dessiner() {
  const h = Object.values(meteo)[0], age = Date.now() - dateDonnees, quand = new Date(dateDonnees).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  $('etat').hidden = enDirect; if (!enDirect) $('etat').textContent = !h ? 'Météo indisponible. Vérifie ta connexion, puis rouvre l’appli.' : ARTEFACT ? `Aperçu : météo figée au ${quand}. L’appli installée sur ton téléphone la met à jour toutes les heures.` : `Hors ligne : météo du ${quand}.`;
  if (!h) { $('liste').innerHTML = ''; return; }
  const js = [...Array(7)].map((_, i) => jourPlus(AUJ, i)).filter(j => h.time.includes(j + 'T16:00')); if (!js.length) { $('etat').hidden = false; $('etat').textContent = `La dernière météo reçue date du ${quand} : trop ancienne pour être affichée.`; $('liste').innerHTML = ''; return; } if (!js.includes(JOUR)) JOUR = js[0];
  $('jours').innerHTML = js.map(j => `<button type="button" role="radio" aria-checked="${j === JOUR}" data-j="${j}">${j === AUJ ? 'Auj.' : nomJour(j, { weekday: 'short' })}<span>${nomJour(j, { day: 'numeric', month: 'short' })}</span></button>`).join('');
  $('titreListe').textContent = 'Où skier ' + titreJour(JOUR); dessinerListe();
}
let rang = []; const montre = s => !PREF.pays || (PREF.pays === 'fav' ? PREF.fav.includes(s.id) : s.pays === PREF.pays);
function dessinerMeilleur(q) { // meilleure note des jours à venir, parmi les stations affichées
  const M = $('meilleur'), h = +new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).find(p => p.type === 'hour').value; let m = null;
  for (let i = h >= 14 ? 1 : 0; i < 7; i++) { const j = jourPlus(AUJ, i); for (const s of STATIONS) { const r = montre(s) && meteo[s.id] && resumeJour(meteo[s.id], j); if (!r) continue; const n = noter(r, s.haut); if (!m || n.note > m.n.note + .05) m = { s, r, n, j, i }; } }
  M.hidden = !m || !!q; if (!m) return; M.dataset.s = m.s.id; M.dataset.j = m.j; M.innerHTML = `<span>Meilleur jour ${PREF.pays === 'fav' ? 'dans tes favoris' : 'de la semaine'}</span><b>${m.i < 2 ? titreJour(m.j).replace(/^./, c => c.toUpperCase()) : nomJour(m.j, { weekday: 'long', day: 'numeric' }).replace(/^./, c => c.toUpperCase())}, ${m.s.nom}</b><span>${m.n.plus.join(', ') || NOM_TEMPS[m.r.temps]}${m.i > 3 ? '. Prévision encore incertaine' : ''}</span><span class="note">${nb(m.n.note, 1)}</span>`;
}
$('meilleur').onclick = () => { const M = $('meilleur'); PREF.sel = M.dataset.s; JOUR = M.dataset.j; garderPref(); dessiner(); if (innerWidth < 820) $('fiche').scrollIntoView(); };
function dessinerListe() {
  const [la, lo] = depart(), q = $('cherche').value.trim();
  rang = STATIONS.map(s => { const r = meteo[s.id] && resumeJour(meteo[s.id], JOUR); return r && { s, r, n: noter(r, s.haut), km: distance(la, lo, s.lat, s.lon) / 1000 }; }).filter(Boolean);
  const tri = { note: (a, b) => b.n.note - a.n.note, fraiche: (a, b) => b.r.fraiche - a.r.fraiche || b.n.note - a.n.note, proche: (a, b) => a.km - b.km, vent: (a, b) => a.r.rafale - b.r.rafale, nom: (a, b) => a.s.nom.localeCompare(b.s.nom, 'fr') }[PREF.tri];
  rang.sort((a, b) => PREF.fav.includes(b.s.id) - PREF.fav.includes(a.s.id) || tri(a, b));
  const vus = rang.filter(x => q ? trouve(x.s, q) : montre(x.s));
  if (!STATIONS.some(s => s.id === PREF.sel)) PREF.sel = rang.slice().sort((a, b) => b.n.note - a.n.note)[0]?.s.id || '';
  $('liste').innerHTML = vus.map(({ s, r, n, km }) => `<li><button type="button" class="st" data-s="${s.id}" ${s.id === PREF.sel ? 'aria-current="true"' : ''}><span class="note ${cls(n.note)}">${nb(n.note, 1)}</span><h3>${s.nom}</h3><span class="sous">${NOM_TEMPS[r.temps]}, ${deg(r.tMoy)}, rafales ${nb(r.rafale)} km/h, à ${nb(km)} km</span><span class="fr ${r.fraiche >= 5 ? 'oui' : ''}"><b class="n">${cm(r.fraiche)} cm</b>fraîche</span></button><button type="button" class="fav" data-f="${s.id}" aria-pressed="${PREF.fav.includes(s.id)}" aria-label="Favori : ${s.nom}"><svg viewBox="0 0 24 24"><path d="m12 3 2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.5l-5.7 3.1 1.2-6.4L2.8 9.7l6.4-.8z"/></svg></button></li>`).join('') || `<li class="attente">${PREF.pays === 'fav' && !q ? 'Pas encore de favori. Touche l’étoile à droite d’une station pour l’ajouter.' : 'Aucune station ne correspond.'}</li>`; dessinerMeilleur(q);
  dessinerFiche();
}
const cls = n => n >= 7.5 ? 'a' : n >= 5.5 ? 'b' : n >= 3.5 ? 'c' : 'd';
let carteF = null, tour = 0;
async function dessinerFiche() {
  const s = STATIONS.find(x => x.id === PREF.sel); if (!s) return; const k = ++tour, d = await chargerDetail(s); if (k !== tour) return; const F = $('fiche');
  const B = d && resumeJour(d[0], JOUR), T = d && resumeJour(d[1], JOUR); if (!B || !T) { F.innerHTML = `<h2>${s.nom}</h2><p>Détail indisponible hors connexion pour ce jour.</p>`; carteF = null; return; }
  const n = noter(T, s.haut), limite = Math.max(0, T.iso0 - 250), h = d[1], hb = d[0], i9 = h.time.indexOf(JOUR + 'T09:00');
  const sem = [...Array(7)].map((_, i) => jourPlus(AUJ, i)).map(j => ({ j, r: resumeJour(h, j) })).filter(x => x.r), cumul = r => r.fraiche, mx = Math.max(10, ...sem.map(x => cumul(x.r)));
  F.innerHTML = `<div id="coupe"><div class="tete"><div><h2>${s.nom}</h2><p>${NOM_TEMPS[T.temps]} ${titreJour(JOUR)}, ${s.zone}</p></div><span class="note" aria-label="Note ${nb(n.note)} sur 10">${nb(n.note, 1)}</span></div><svg id="mont" role="img" aria-label="Coupe de la station : ${deg(T.tMoy)} à ${s.haut} m, ${deg(B.tMoy)} à ${s.bas} m, isotherme 0 degré à ${nb(T.iso0)} m"></svg></div>
  <dl class="chiffres"><div><dt>Neige fraîche en haut</dt><dd>${cm(T.fraiche)} <small>cm</small><span>${cm(T.fraiche72)} cm en 3 jours, ${cm(B.fraiche)} cm en bas</span></dd></div><div><dt>Neige au sol, modèle</dt><dd>${cm(T.sol)} <small>cm</small><span>souvent sous-estimée. <a href="https://www.google.com/search?q=${encodeURIComponent(s.nom + ' hauteur de neige bulletin enneigement aujourd’hui')}">Mesure de la station</a></span></dd></div><div><dt>Rafales en haut</dt><dd>${nb(T.rafale)} <small>km/h</small><span>${nb(B.rafale)} km/h en bas</span></dd></div><div><dt>Froid ressenti</dt><dd>${deg(T.ressenti)}<span>au plus froid, en haut</span></dd></div></dl>
  <ul class="pour">${n.plus.map(t => `<li>${t}</li>`).join('')}${n.moins.map(t => `<li class="m">${t}</li>`).join('')}</ul>
  <a class="avalanche" id="cams" href="${WEBCAMS[s.id][1]}" target="_blank" rel="noopener"><span>Voir les webcams</span><span>${WEBCAMS[s.id][0]}</span></a>
  <a class="avalanche" id="bulAv" href="${bulletin(s)[1]}" target="_blank" rel="noopener"><span>Risque d’avalanche hors-piste</span><span>Bulletin ${bulletin(s)[0]}</span></a>
  <h2>Heure par heure, à ${nb(s.haut)} m</h2><div class="scroll" tabindex="0"><div class="heures">${[...Array(10)].map((_, i) => { const x = i9 - 1 + i, t = h.temperature_2m[x]; if (t == null) return ''; const ne = neigeCm(h.precipitation[x], t), pl = (h.precipitation[x] || 0) * (1 - partNeige(t)); return `<div><span>${+h.time[x].slice(11, 13)} h</span>${icone(tempsDe(ne * 5, pl * 5, h.cloud_cover[x], [45, 48].includes(h.weather_code[x])))}<b>${deg(t)}</b><span class="${h.wind_gusts_10m[x] > 60 ? 'al' : ''}">${nb(h.wind_gusts_10m[x])} km/h</span><span>${ne >= .1 ? nb(ne, 1) + ' cm' : pl >= .1 ? nb(pl, 1) + ' mm' : ''}</span></div>`; }).join('')}</div></div>
  <h2>Neige fraîche attendue chaque matin</h2><div class="sem">${sem.map(({ j, r }) => `<button type="button" data-j="${j}" ${j === JOUR ? 'aria-current="true"' : ''}><span>${nomJour(j, { weekday: 'short', day: 'numeric' })}</span>${icone(r.temps)}<span class="barre"><i style="width:${cumul(r) / mx * 100}%"></i><b>${cm(cumul(r))} cm</b></span><span class="t">${deg(r.tMin)} / ${deg(r.tMax)}</span></button>`).join('')}</div>
  <h2>Carte des pistes</h2><div id="carteF" class="carte"></div><p class="carteInfo" id="infoF"></p>
  <div class="liens">${[['Pistes ouvertes', `${s.nom} bulletin neige pistes ouvertes site officiel`], ['Autres webcams', `${s.nom} webcam station ski`]].map(([t, q]) => `<a href="https://www.google.com/search?q=${encodeURIComponent(q)}">${t}</a>`).join('')}<a href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}">Itinéraire</a></div>`;
  dessinerCoupe(s, B, T); if (carteF) carteF.remove(); carteF = creerCarte('carteF', 'infoF'); carteF.setView([s.lat, s.lon], 13);
}
// La montagne en coupe : températures du haut et du bas, isotherme, neige fraîche
let coupeArgs = null;
function dessinerCoupe(s, B, T) {
  coupeArgs = [s, B, T]; const e = $('mont'); if (!e) return; const w = e.clientWidth || 340, h = 270, lo = s.bas - 250, hi = s.haut + 420, y = a => h - 14 - (borne(a, lo, hi) - lo) / (hi - lo) * (h - 44), yh = y(s.haut), yb = y(s.bas), px = w * .56, iso = T.iso0, yi = y(iso);
  const crete = `M0 ${h}L0 ${y(s.bas + (s.haut - s.bas) * .42)}Q${w * .1} ${y(s.bas + (s.haut - s.bas) * .52)} ${w * .19} ${y(s.bas + (s.haut - s.bas) * .4)}L${w * .33} ${y(s.bas + (s.haut - s.bas) * .72)}L${w * .39} ${y(s.bas + (s.haut - s.bas) * .68)}L${px} ${yh}L${w * .65} ${y(s.bas + (s.haut - s.bas) * .7)}L${w * .7} ${y(s.bas + (s.haut - s.bas) * .73)}L${w * .84} ${y(s.bas + (s.haut - s.bas) * .25)}L${w} ${y(s.bas - 60)}L${w} ${h}Z`;
  const ombre = `M${px} ${yh}L${w * .65} ${y(s.bas + (s.haut - s.bas) * .7)}L${w * .7} ${y(s.bas + (s.haut - s.bas) * .73)}L${w * .84} ${y(s.bas + (s.haut - s.bas) * .25)}L${w} ${y(s.bas - 60)}L${w} ${h}L${w * .5} ${h}L${w * .6} ${y(s.bas + (s.haut - s.bas) * .45)}L${w * .54} ${y(s.bas + (s.haut - s.bas) * .62)}Z`;
  const flocons = T.temps === 'neige' ? [...Array(38)].map((_, i) => `<circle cx="${(i * 97.3) % w}" cy="${(i * 53.7) % 200}" r="${1.5 + i % 3 * .7}" fill="#fff" opacity=".85"/>`).join('') : T.temps === 'soleil' || T.temps === 'voile' ? `<circle cx="${w * .86}" cy="42" r="24" fill="#ffd35c"/>` : '';
  const dans = iso > lo && iso < hi - 40, tx = 16, yT = borne(yh + 6, 30, 90), yBt = h - 34;
  e.setAttribute('viewBox', `0 0 ${w} ${h}`); e.innerHTML = `${flocons}<path d="M0 ${h}L0 ${y(s.haut - (s.haut - s.bas) * .1)}L${w * .14} ${y(s.haut + 40)}L${w * .3} ${y(s.haut - (s.haut - s.bas) * .3)}L${w * .82} ${y(s.haut - (s.haut - s.bas) * .28)}L${w * .93} ${y(s.haut)}L${w} ${y(s.haut - 120)}L${w} ${h}Z" fill="#a9cdf0"/><path d="${crete}" fill="#f7fbff"/><path d="${ombre}" fill="#cfe1f4"/>
  <path d="M${px} ${yh + 6}C${px - w * .12} ${yh + 50} ${px + w * .03} ${yh + 70} ${px - w * .08} ${yh + 105}S${px + w * .02} ${yb - 20} ${px - w * .04} ${yb}" fill="none" stroke="#d93a12" stroke-width="3.5" stroke-linecap="round"/>
  ${dans ? `<path d="M0 ${yi}H${w}" stroke="${yi < yh - 4 ? '#fff' : '#0b4ea2'}" stroke-width="2" stroke-dasharray="7 6"/>` : ''}
  <circle cx="${px}" cy="${yh}" r="6" fill="#d93a12" stroke="#fff" stroke-width="2"/><circle cx="${px - w * .04}" cy="${yb}" r="6" fill="#d93a12" stroke="#fff" stroke-width="2"/>
  <g fill="#0c2340"><text class="g" x="${px + 0 - w * .04 + 14}" y="${yb + 1}">${deg(B.tMoy)}</text><text x="${px - w * .04 + 14}" y="${yb + 19}">${nb(s.bas)} m</text></g><g fill="#fff"><text class="g" x="${px + 14}" y="${yh - 9}">${deg(T.tMoy)}</text><text x="${px + 56}" y="${yh - 10}">${nb(s.haut)} m</text></g>
  <g><rect x="10" y="${dans && yi < 60 ? 62 : 8}" width="${iso >= hi - 40 ? 176 : 156}" height="28" rx="6" fill="#0c2340"/><text x="20" y="${dans && yi < 60 ? 81 : 27}" fill="#fff">0 °C à ${nb(Math.round(iso / 50) * 50)} m</text></g>`;
}

// ===== Cartes =====
function creerCarte(id, info) {
  const c = L.map(id, { zoomControl: true, attributionControl: true }); c.attributionControl.setPrefix(false); let ko = 0, ok = 0;
  const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)' }), photo = L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}', { maxZoom: 19, attribution: '© IGN' }), pistes = L.tileLayer('https://tiles.opensnowmap.org/pistes/{z}/{x}/{y}.png', { maxZoom: 18, attribution: 'Pistes © OpenSnowMap' });
  topo.addTo(c); pistes.addTo(c); topo.on('tileload', () => ok++).on('tileerror', () => { if (++ko > 2 && !ok && info && $(info)) $(info).textContent = ARTEFACT ? 'Le fond de carte ne peut pas s’afficher dans cet aperçu. Il apparaît dans l’appli installée.' : 'Fond de carte indisponible sans connexion.'; });
  L.control.layers({ Relief: topo, 'Photo aérienne (France)': photo }, { 'Pistes et remontées': pistes }).addTo(c); L.control.scale({ imperial: false }).addTo(c); return c;
}
const PALIERS = [[0, '#3b8be0', '0'], [20, '#18a689', '20'], [40, '#e0a100', '40'], [60, '#e8590c', '60'], [80, '#b0127b', '80 km/h et plus']];
const coul = v => { const k = v * 3.6; let c = PALIERS[0][1]; for (const p of PALIERS) if (k >= p[0]) c = p[1]; return c; };
function tracer(groupe, A) { // une polyligne par changement de couleur ; remontées en pointillé gris
  groupe.clearLayers(); const r = L.canvas({ padding: .3 }); const { p, v, segs, runs } = A; for (const [x, y, s] of segs) if (s > 0) L.polyline(p.slice(x, y + 1).map(q => [q[1], q[2]]), { color: '#5e6f82', weight: 2.5, dashArray: '2 7', renderer: r }).addTo(groupe);
  for (const u of runs) { let d = u.x; for (let i = u.x + 1; i <= u.y; i++) if (i === u.y || coul(v[i + 1] ?? 0) !== coul(v[i])) { L.polyline(p.slice(d, i + 1).map(q => [q[1], q[2]]), { color: coul(v[i]), weight: 4.5, renderer: r }).addTo(groupe); d = i; } }
}

// ===== Base locale des journées =====
const base = new Promise((ok, ko) => { try { const r = indexedDB.open('ski-pyrenees', 1); r.onupgradeneeded = () => { r.result.createObjectStore('journees', { keyPath: 'id' }); r.result.createObjectStore('cours'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); } catch (e) { ko(e); } }); base.catch(() => { });
const bd = async (m, st, f) => { const d = await base; return new Promise((ok, ko) => { const t = d.transaction(st, m), q = f(t.objectStore(st)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ko(t.error); }); };
function demander(t, oui = 'Oui') { return new Promise(ok => { const d = $('dlg'); $('dlgTxt').textContent = t; $('dlgOui').textContent = oui; const fin = v => { d.onclose = null; d.close(); ok(v); }; $('dlgOui').onclick = () => fin(true); $('dlgNon').onclick = () => fin(false); d.onclose = () => ok(false); d.showModal(); }); }

// ===== Traceur =====
let veille = null, suivi = null, cours = null, carteL = null, gTrace, gMoi, tick = 0, dernCalc = 0, dernSauve = 0;
const msgGPS = e => e.code === 1 ? (ARTEFACT ? 'Le GPS est bloqué dans cet aperçu. Il marche dans l’appli installée sur ton téléphone.' : 'Accès au GPS refusé. Autorise la position pour ce site dans les réglages du navigateur.') : e.code === 3 ? 'Le GPS met du temps à répondre. Reste à ciel ouvert.' : 'Pas de signal GPS pour l’instant.';
async function ecranOn() { try { veille = await navigator.wakeLock?.request('screen'); } catch { veille = null; } }
function carteLive() { if (!carteL) { carteL = creerCarte('carteLive'); carteL.setView([42.8, .5], 9); gTrace = L.layerGroup().addTo(carteL); gMoi = L.circleMarker([0, 0], { radius: 8, color: '#fff', weight: 3, fillColor: '#d93a12', fillOpacity: 1 }); } setTimeout(() => carteL.invalidateSize(), 50); }
function point(pos) {
  const c = pos.coords; gPosition(c, pos.timestamp); if (!cours || cours.pause) return; const t = pos.timestamp > 1e12 ? pos.timestamp : Date.now(), d = cours.pts[cours.pts.length - 1]; if (d && t - d[0] < 900) return;
  cours.pts.push([t, +c.latitude.toFixed(6), +c.longitude.toFixed(6), c.altitude == null ? null : +c.altitude.toFixed(1), Math.round(c.accuracy), c.speed == null || isNaN(c.speed) ? null : +c.speed.toFixed(2)]);
  $('gpsEtat').textContent = c.accuracy > 40 ? `Signal faible, à ${nb(c.accuracy)} m près. Ces points sont ignorés.` : c.altitude == null ? 'Ce téléphone ne donne pas l’altitude : les descentes ne peuvent pas être comptées.' : `Enregistrement en cours, GPS à ${nb(c.accuracy)} m près.`;
  if (c.accuracy <= 40 && !enPoche) { gMoi.setLatLng([c.latitude, c.longitude]).addTo(carteL); carteL.setView([c.latitude, c.longitude], Math.max(carteL.getZoom(), 15), { animate: false }); }
  const n = Date.now(); if (n - dernCalc > (cours.pts.length > 6000 ? 6000 : 2000)) { dernCalc = n; compteurs(); } else $('vNow').textContent = c.speed != null && c.accuracy <= 40 ? kmh(c.speed) : $('vNow').textContent;
  if (n - dernSauve > 10000) { dernSauve = n; bd('readwrite', 'cours', s => s.put(cours, 'x')).catch(() => { }); }
}
function compteurs() { const A = analyser(cours.pts), u = (v, t) => `${v} <small>${t}</small>`; $('vNow').textContent = kmh(A.vNow || 0); $('cMax').innerHTML = u(kmh(A.vmax), 'km/h'); $('cRuns').textContent = A.runs.length; $('cDen').innerHTML = u(nb(A.den), 'm'); $('cDist').innerHTML = u(nb(A.dist / 1000, 1), 'km'); $('cAlt').innerHTML = A.alt == null ? '–' : u(nb(A.alt), 'm'); if (!enPoche) tracer(gTrace, A); enCours = resume(A); majStats(); }
// Total du jour : journées déjà enregistrées aujourd'hui, plus la trace en cours
let deja = { v: 0, r: 0, d: 0 }, enCours = null;
function majStats() { if (!G || G.ex) return; const c = enCours || { vmax: 0, runs: 0, den: 0 }; G.moi.s = { v: +Math.max(deja.v, c.vmax).toFixed(1), r: deja.r + c.runs, d: Math.round(deja.d + c.den), j: parisJour() }; }
async function totalJour() { const j = parisJour(), dj = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(t); let l = []; try { l = (await bd('readonly', 'journees', s => s.getAll())).filter(x => dj(x.t) === j); } catch { } deja = { v: Math.max(0, ...l.map(x => x.r.vmax)), r: somme(l.map(x => x.r.runs)), d: somme(l.map(x => x.r.den)) }; majStats(); if (G && !G.ex) gEnvoyer(); }
function horloge() { if (cours) { const s = Math.floor((Date.now() - cours.debut) / 1000), h = Math.floor(s / 3600); $('cDur').textContent = (h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); } }
function boutons() { $('bStart').hidden = !!cours; $('bPause').hidden = $('bStop').hidden = $('aPoche').hidden = !cours; $('bPause').textContent = cours?.pause ? 'Reprendre' : 'Pause'; }
function demarrer(repris) {
  if (!navigator.geolocation) { $('gpsEtat').textContent = 'Ce navigateur n’a pas de GPS.'; return; } cours = repris || { debut: Date.now(), pts: [], pause: false }; $('gpsEtat').textContent = cours.pause ? 'En pause.' : 'Recherche du signal GPS…'; boutons(); ecranOn(); clearInterval(tick); tick = setInterval(horloge, 1000);
  suivi = navigator.geolocation.watchPosition(point, e => { $('gpsEtat').textContent = msgGPS(e); if (e.code === 1) { const vide = !cours?.pts.length; arreter(); if (vide) { cours = null; boutons(); bd('readwrite', 'cours', s => s.delete('x')).catch(() => { }); } } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }); if (cours.pts.length) compteurs();
}
function arreter() { navigator.geolocation.clearWatch(suivi); suivi = null; clearInterval(tick); if (!G?.partage && G?.tel?.etat !== 'encours') { veille?.release?.().catch(() => { }); veille = null; } }
async function terminer() {
  if (!await demander('Terminer la journée et l’enregistrer dans le carnet ?', 'Terminer')) return; const c = cours; if (!c) return;
  if (c.pts.length < 10) { arreter(); cours = null; boutons(); await bd('readwrite', 'cours', s => s.delete('x')).catch(() => { }); $('gpsEtat').textContent = 'Trace trop courte, rien n’a été enregistré.'; return; }
  try { const j = await ajouter(c.pts, ''); arreter(); cours = null; enCours = null; totalJour(); boutons(); await bd('readwrite', 'cours', s => s.delete('x')); $('gpsEtat').textContent = 'Journée enregistrée dans le carnet.'; ouverte = j; location.hash = 'carnet'; } catch { $('gpsEtat').textContent = 'L’enregistrement a échoué : mémoire du téléphone pleine ou bloquée. La trace est toujours là, réessaie.'; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (suivi != null || G?.partage || G?.tel?.etat === 'encours') ecranOn(); if (parisJour() !== AUJ || Date.now() - dateDonnees > H1) { const suivait = JOUR === AUJ; AUJ = parisJour(); if (suivait || JOUR < AUJ) JOUR = AUJ; chargerTout(); } } else if (cours) bd('readwrite', 'cours', s => s.put(cours, 'x')).catch(() => { }); });

// ----- Mode poche : écran noir et touches ignorées, l'écran reste allumé pour que le GPS continue -----
let enPoche = false, poT = 0, poAppui = 0, poTic = 0;
function poVoir() { const P = $('poche'); P.classList.remove('noir'); clearTimeout(poT); poT = setTimeout(() => P.classList.add('noir'), 5000); poMaj(); }
function poMaj() { $('poVit').textContent = cours && !cours.pause ? $('vNow').textContent + ' km/h' : new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); $('poEtat').textContent = !veille || veille.released ? 'Attention : ce téléphone risque d’éteindre l’écran tout seul et de couper le suivi.' : cours && !cours.pause ? 'Enregistrement en cours' : 'Suivi en cours'; }
async function poEntrer() { enPoche = true; $('poche').hidden = false; $('poche').focus(); if (!veille || veille.released) await ecranOn(); if (!enPoche) return; poVoir(); clearInterval(poTic); poTic = setInterval(poMaj, 1000); try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { } if (!enPoche && document.fullscreenElement) document.exitFullscreen().catch(() => { }); }
function poSortir() { enPoche = false; $('poche').hidden = true; clearTimeout(poT); clearTimeout(poAppui); clearInterval(poTic); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); if (cours?.pts.length) compteurs(); carteL?.invalidateSize(); }
document.querySelectorAll('.poche').forEach(b => b.onclick = poEntrer);
{ const P = $('poche'); P.onpointerdown = e => { e.preventDefault(); poVoir(); clearTimeout(poAppui); poAppui = setTimeout(poSortir, 1800); }; P.onpointerup = P.onpointercancel = P.onpointerleave = () => clearTimeout(poAppui); P.oncontextmenu = e => e.preventDefault(); addEventListener('keydown', e => { if (enPoche && e.key === 'Escape') poSortir(); }); document.addEventListener('fullscreenchange', () => { if (enPoche) poVoir(); }); }

// ----- Alerte chute -----
const chuteur = new Chute(); let chMes = 0, chFin = 0, chT = 0, chEnvoyee = false;
const chNote0 = $('chNote').textContent, surChoc = e => { const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; chMes = Date.now(); if (!cours || cours.pause || !PREF.chute || $('chute').open) return; const p = cours.pts[cours.pts.length - 1]; if (chuteur.mesure(Date.now(), Math.hypot(a.x, a.y, a.z), p && Date.now() - p[0] < 10000 ? p[5] : null)) chAlerte(); };
async function chActiver() {
  removeEventListener('devicemotion', surChoc); $('chNote').textContent = chNote0; if (!PREF.chute) return; const rate = t => { PREF.chute = $('chOn').checked = false; garderPref(); $('chNote').textContent = t; };
  if (!window.DeviceMotionEvent) return rate('Ce téléphone ne donne pas accès au capteur de mouvement.'); try { if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') return rate('Accès aux mouvements refusé : l’alerte chute reste coupée.'); } catch { $('chNote').textContent = 'Alerte chute en attente : décoche puis recoche la case pour l’activer.'; return; }
  addEventListener('devicemotion', surChoc); chMes = 0; setTimeout(() => { if (PREF.chute && !chMes) $('chNote').textContent = 'Aucun mouvement reçu du capteur : l’alerte chute ne marche pas pour l’instant.'; else if (PREF.chute) $('chNote').textContent = 'Alerte chute prête. Elle surveille quand le traceur tourne. ' + (G && !G.ex ? 'Ton groupe sera prévenu.' : 'Rejoins un groupe, sinon personne ne sera prévenu.'); }, 2500);
}
$('chOn').checked = !!PREF.chute; $('chOn').onchange = () => { PREF.chute = $('chOn').checked; garderPref(); chActiver(); };
function chAlerte() { chFin = Date.now() + 30000; chEnvoyee = false; $('chVite').hidden = false; $('chute').showModal(); const pas = () => { const r = Math.ceil((chFin - Date.now()) / 1000); if (!chEnvoyee) { if (r <= 0) return chPrevenir(); $('chTxt').textContent = G && !G.ex ? `Sans réponse, ton groupe est prévenu dans ${r} s.` : 'Tu n’es dans aucun groupe : personne ne sera prévenu. Si tu es blessé, appelle le 112.'; } bip(988, .3); bip(740, .3, .35); try { navigator.vibrate?.([500, 200]); } catch { } }; clearInterval(chT); chT = setInterval(pas, 1000); pas(); }
function chPrevenir() {
  if (chEnvoyee) return; chEnvoyee = true; $('chVite').hidden = true; if (!G || G.ex) { $('chTxt').textContent = 'Aucun groupe à prévenir. Si tu es blessé, appelle le 112.'; return; } const q = cours?.pts[cours.pts.length - 1], p = q && (!ici || q[0] >= ici.t) ? [q[1], q[2]] : ici && [ici.la, ici.lo];
  gDire(`Chute possible, je ne réponds pas.${p ? ` Position : ${p[0].toFixed(5)}, ${p[1].toFixed(5)}` : ''}`, true); if (!G.partage) gPartager(true); $('chTxt').textContent = G.relies ? `Alerte envoyée à ton groupe${p ? ' avec ta position' : ', sans position : le GPS ne répond pas'}. Si c’est grave, appelle le 112.` : 'Pas de réseau : l’alerte partira dès qu’il revient. Si c’est grave, appelle le 112.';
}
$('chVite').onclick = chPrevenir; $('chute').oncancel = e => e.preventDefault(); $('chOk').onclick = () => { clearInterval(chT); $('chute').close(); if (chEnvoyee && G && !G.ex) gDire('Fausse alerte, je vais bien.'); chEnvoyee = false; };

// ===== Carnet =====
let ouverte = null, carteJ = null;
const resume = A => ({ vmax: A.vmax, den: A.den, dist: A.dist, runs: A.runs.length, duree: A.duree });
async function ajouter(pts, nom) { const A = analyser(pts), p = pts[0], s = STATIONS.map(s => [distance(p[1], p[2], s.lat, s.lon), s]).sort((a, b) => a[0] - b[0])[0], j = { id: p[0] + '-' + pts.length, t: p[0], nom: nom || (s[0] < 9000 ? s[1].nom : 'Sortie à ski'), pts, r: resume(A) }; await bd('readwrite', 'journees', st => st.put(j)); return j; }
const dateJ = t => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
async function dessinerCarnet() {
  let l = []; try { l = await bd('readonly', 'journees', s => s.getAll()); } catch { $('msgCarnet').textContent = 'Ce navigateur bloque l’enregistrement local : le carnet ne peut rien garder.'; } l.sort((a, b) => b.t - a.t);
  const n = new Date(), an = n.getFullYear() - (n.getMonth() < 8 ? 1 : 0), S = l.filter(j => j.t >= +new Date(an, 8, 1)), m = k => Math.max(0, ...S.map(j => j.r[k])), t = k => somme(S.map(j => j.r[k]));
  $('saison').innerHTML = [['Jours de ski', new Set(S.map(j => new Date(j.t).toDateString())).size], ['Descentes', nb(t('runs'))], ['Dénivelé descendu', nb(t('den')) + ' <small>m</small>'], ['Distance skiée', nb(t('dist') / 1000) + ' <small>km</small>'], ['Record de vitesse', kmh(m('vmax')) + ' <small>km/h</small>']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('journees').innerHTML = l.map(j => `<li><button type="button" data-id="${ech(j.id)}"><b>${ech(j.nom)}</b><span>${dateJ(j.t)}. ${j.r.runs} descentes, ${nb(j.r.den)} m</span><span class="v">${kmh(j.r.vmax)} km/h</span></button></li>`).join('') || (ouverte ? '' : '<li class="attente">Aucune journée pour l’instant. Lance le traceur en haut des pistes, ou importe un fichier GPX d’une montre ou d’une autre appli.</li>');
  $('journees').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { ouverte = l.find(j => j.id === b.dataset.id); dessinerJournee(true); } }; dessinerJournee();
}
function dessinerJournee(va) {
  const J = $('journee'), j = ouverte; J.hidden = !j; if (carteJ) { carteJ.remove(); carteJ = null; } if (!j) return; const A = analyser(j.pts), best = Math.max(...A.runs.map(r => r.vmax));
  J.innerHTML = `<h2>${ech(j.nom)}</h2><p>${j.exemple ? 'Exemple fabriqué sur le relief réel de Peyragudes. Il ne compte pas dans ta saison.' : dateJ(j.t)}</p><dl class="chiffres">${[['Vitesse max', kmh(A.vmax), 'km/h', `moyenne en descente ${kmh(A.dist / Math.max(1, somme(A.runs.map(r => r.t))) * 1000)} km/h`], ['Dénivelé descendu', nb(A.den), 'm', `${A.runs.length} descentes`], ['Distance skiée', nb(A.dist / 1000, 1), 'km', `${duree(somme(A.runs.map(r => r.t)))} de glisse`], ['Durée totale', duree(A.duree), '', `point haut ${nb(maxi(A.a))} m`]].map(([a, b, c, d]) => `<div><dt>${a}</dt><dd>${b} <small>${c}</small><span>${d}</span></dd></div>`).join('')}</dl>
  <div id="carteJ" class="carte"></div><p class="carteInfo" id="infoJ"></p><div class="echelle">${PALIERS.map(p => `<span style="border-color:${p[1]}">${p[2]}</span>`).join('')}</div><svg id="profil" role="img" aria-label="Altitude au fil de la journée"></svg><p class="carteInfo" id="curseur" role="status">Glisse sur le profil pour lire l’altitude et la vitesse.</p>
  <h2>Descente par descente</h2><div class="scroll"><table><thead><tr><th>Départ</th><th>Dénivelé</th><th>Distance</th><th>Max</th></tr></thead><tbody>${A.runs.map(r => `<tr><td>${new Date(r.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</td><td>${nb(r.den)} m</td><td>${nb(r.dist / 1000, 1)} km</td><td class="${r.vmax === best ? 'max' : ''}">${kmh(r.vmax)} km/h</td></tr>`).join('')}</tbody></table></div>
  <div class="actions"><button id="bImage" class="fort" type="button">Partager en image</button><button id="bGpx" type="button">Exporter en GPX</button>${j.exemple ? '' : '<button id="bSup" type="button">Supprimer</button>'}<button id="bFerme" type="button">Fermer</button></div><p id="msgJ" role="status"></p>`;
  carteJ = creerCarte('carteJ', 'infoJ'); const pts = A.p.map(q => [q[1], q[2]]); carteJ.fitBounds(L.latLngBounds(pts).pad(.08)); tracer(L.layerGroup().addTo(carteJ), A); const m = L.circleMarker(pts[0], { radius: 8, color: '#fff', weight: 3, fillColor: '#d93a12', fillOpacity: 1 }); profil(A, m);
  $('bFerme').onclick = () => { ouverte = null; dessinerCarnet(); }; $('bGpx').onclick = async () => { $('msgJ').textContent = await exporter(`ski-${new Date(j.t).toLocaleDateString('en-CA')}.gpx`, new Blob([ecrireGPX(j.nom, j.pts)], { type: 'application/gpx+xml' }), 'Fichier GPX enregistré.'); };
  if ($('bSup')) $('bSup').onclick = async () => { if (await demander(`Supprimer « ${j.nom} » du ${dateJ(j.t)} ? C’est définitif.`, 'Supprimer')) { await bd('readwrite', 'journees', s => s.delete(j.id)); ouverte = null; dessinerCarnet(); totalJour(); } };
  $('bImage').onclick = async () => { $('msgJ').textContent = 'Préparation de l’image…'; $('msgJ').textContent = await partagerImage(j, A); };
  if (va) J.scrollIntoView();
}
function profil(A, m) {
  const e = $('profil'), w = e.clientWidth || 340, h = 190, { p, a, v } = A; if (a[0] == null) { e.remove(); return; } const lo = mini(a), hi = maxi(a), t0 = p[0][0], T = Math.max(1, A.duree), X = i => (p[i][0] - t0) / T * w, Y = i => 24 + (hi - a[i]) / Math.max(1, hi - lo) * (h - 56), pas = Math.max(1, Math.floor(p.length / 700)); let L1 = ''; const run = new Set(); A.runs.forEach(r => { for (let i = r.x; i <= r.y; i++) run.add(i); });
  let d = `M0 ${h - 22}`; for (let i = 0; i < p.length; i += pas) d += `L${X(i).toFixed(1)} ${Y(i).toFixed(1)}`; for (let i = 0; i + pas < p.length; i += pas) if (run.has(i)) L1 += `<path d="M${X(i).toFixed(1)} ${Y(i).toFixed(1)}L${X(i + pas).toFixed(1)} ${Y(i + pas).toFixed(1)}" stroke="${coul(v[i])}" stroke-width="3.5" stroke-linecap="round"/>`;
  const hr = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); e.setAttribute('viewBox', `0 0 ${w} ${h}`); e.innerHTML = `<path d="${d}L${w} ${h - 22}Z" fill="var(--champ)"/>${L1}<text x="0" y="14">${nb(hi)} m en haut, ${nb(lo)} m en bas</text><text x="0" y="${h - 4}">${hr(t0)}</text><text x="${w}" y="${h - 4}" text-anchor="end">${hr(t0 + T)}</text><path id="cur" d="" stroke="var(--ink)" stroke-width="1.5"/>`;
  e.onpointermove = e.onpointerdown = ev => { const x = borne(ev.clientX - e.getBoundingClientRect().left, 0, w), t = t0 + x / w * T; let lo2 = 0, hi2 = p.length - 1; while (lo2 < hi2) { const c = lo2 + hi2 >> 1; p[c][0] < t ? lo2 = c + 1 : hi2 = c; } $('cur').setAttribute('d', `M${x} 20V${h - 22}`); m.setLatLng([p[lo2][1], p[lo2][2]]).addTo(carteJ); $('curseur').textContent = `${hr(t)} : ${nb(a[lo2])} m, ${kmh(v[lo2])} km/h`; };
}
async function partagerImage(j, A) { // résumé de la journée, format portrait, sans fond de carte
  const W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'), T = '"Barlow Condensed","Arial Narrow",sans-serif', S = 'Barlow,system-ui,sans-serif'; c.width = W; c.height = H; try { await Promise.race([Promise.all([document.fonts.load(`700 90px ${T}`), document.fonts.load(`500 30px ${S}`)]), new Promise(ok => setTimeout(ok, 1500))]); } catch { }
  x.fillStyle = '#0c2340'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; let t = 104; do x.font = `700 ${t}px ${T}`; while (x.measureText(j.nom).width > W - 140 && (t -= 4) > 40); x.fillText(j.nom, 70, 150, W - 140); x.font = `500 36px ${S}`; x.fillStyle = '#a9cdf0'; x.fillText(j.exemple ? 'Journée d’exemple' : dateJ(j.t), 70, 210);
  const p = A.p, k = Math.cos(p[0][1] * RAD), xs = p.map(q => q[2] * k), ys = p.map(q => -q[1]), x0 = mini(xs), y0 = mini(ys), lx = maxi(xs) - x0 || 1e-6, ly = maxi(ys) - y0 || 1e-6, z = Math.min((W - 180) / lx, 600 / ly), X = i => W / 2 + (xs[i] - x0 - lx / 2) * z, Y = i => 580 + (ys[i] - y0 - ly / 2) * z; x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = '#5b7390'; x.lineWidth = 4; for (const [a, b, s] of A.segs) if (s > 0) { x.beginPath(); for (let i = a; i <= b; i++) x.lineTo(X(i), Y(i)); x.stroke(); }
  x.lineWidth = 9; for (const r of A.runs) for (let i = r.x + 1; i <= r.y; i++) { x.strokeStyle = coul(A.v[i]); x.beginPath(); x.moveTo(X(i - 1), Y(i - 1)); x.lineTo(X(i), Y(i)); x.stroke(); }
  [['Vitesse max', kmh(A.vmax) + ' km/h'], ['Dénivelé', nb(A.den) + ' m'], ['Descentes', nb(A.runs.length)], ['Distance', nb(A.dist / 1000, 1) + ' km']].forEach(([a, b], i) => { const u = 70 + i % 2 * 490, v = 1010 + (i >> 1) * 145; x.fillStyle = '#a9cdf0'; x.font = `500 32px ${S}`; x.fillText(a, u, v); x.fillStyle = '#fff'; x.font = `700 84px ${T}`; x.fillText(b, u, v + 78); }); x.fillStyle = '#a9cdf0'; x.font = `600 30px ${S}`; x.fillText('Ski Pyrénées', 70, 1312);
  const b = await new Promise(ok => c.toBlob(ok, 'image/png')), nom = `ski-${new Date(j.t).toLocaleDateString('en-CA')}.png`, f = new File([b], nom, { type: 'image/png' });
  if (!ARTEFACT && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return 'Image partagée.'; } catch (e) { if (e.name === 'AbortError') return ''; } return exporter(nom, b, 'Image enregistrée.');
}
async function exporter(nom, blob, fini) {
  if (ARTEFACT) { try { const d = await window.claude.use('downloads'); if (!d) return 'L’export n’est pas disponible ici.'; await d.save({ filename: nom, data: blob }); return fini; } catch { return 'Export annulé.'; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return fini;
}

// ===== Groupe de potes =====
let G = null, carteG = null, gC = null, poseRdv = false, gSuivi = null, avisT = 0, simu = 0;
const COULS = ['#0b4ea2', '#0f7d5b', '#a4480a', '#8a1f7a', '#5a4bb0', '#54606e', '#96253c', '#1b7486'], couleur = id => COULS[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % COULS.length], init = n => ech((n || '?').trim().charAt(0).toUpperCase());
const texte = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => typeof v === 'number' && isFinite(v) ? v : null;
const ilya = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'à l’instant' : s < 3600 ? `il y a ${Math.floor(s / 60)} min` : `il y a ${Math.floor(s / 3600)} h`; };
const numero = v => { const n = texte(v, 20).replace(/[^\d+]/g, ''); return /^\+?\d{6,15}$/.test(n) ? n : ''; };
const RAPIDES = ['Je suis en bas', 'J’attends ici', 'Je reprends la remontée', 'On mange ?', 'Partez devant'];
function propre(e) { if (!e || typeof e !== 'object' || !num(e.t) || Date.now() - e.t > 12 * H1) return null; const lieu = p => p && num(p.la) != null && num(p.lo) != null && Math.abs(p.la) <= 90 && Math.abs(p.lo) <= 180 ? p : null, p = lieu(e.p), r = lieu(e.rdv), s = e.s || {}; return { t: e.t, n: texte(e.n, 20) || 'Sans nom', tel: numero(e.tel), nt: Notifs.valide(e.nt), p: p && { la: p.la, lo: p.lo, al: num(p.al), t: num(p.t) || e.t }, s: s.j && s.j !== parisJour() ? { v: 0, r: 0, d: 0 } : { v: num(s.v) || 0, r: num(s.r) || 0, d: num(s.d) || 0 }, m: (Array.isArray(e.m) ? e.m : []).slice(-6).filter(m => m && num(m.t) && texte(m.x, 140)).map(m => ({ t: m.t, x: texte(m.x, 140), sos: !!m.sos })), rdv: r && { la: r.la, lo: r.lo, t: num(r.t) || e.t } }; }
function avis(t, sos) { const a = $('avis'); a.textContent = t; a.className = sos ? 'sos' : ''; a.hidden = false; clearTimeout(avisT); avisT = setTimeout(() => a.hidden = true, sos ? 20000 : 5000); try { navigator.vibrate?.(sos ? [400, 150, 400, 150, 400] : 120); } catch { } }
$('avis').onclick = () => $('avis').hidden = true;
const gGarder = () => { if (G && !G.ex) garder('groupe', { code: G.code, id: G.id, etat: G.moi, partage: G.partage }); };
function gEnvoyer() { if (!G) return; G.moi.t = Date.now(); gGarder(); if (!G.ex) G.lien.envoyer(G.moi).catch(() => { }); gDessiner(); }
function gOuvrir(code, repris) {
  const id = repris?.id || nouveauCode(); G = { code, id, autres: new Map(), ot: new Map(), relies: 0, partage: false, vocaux: [], moi: repris?.etat || { n: PREF.surnom, tel: numero(PREF.tel), t: Date.now(), p: null, s: {}, m: [], rdv: null }, dern: 0 };
  G.lien = new Groupe(code, id, (qui, e) => { if (!G) return; if (!e) { G.autres.delete(qui); if (G.tel?.pairs.has(qui)) G.tel.signal(qui, { type: 'fin', appel: G.tel.appel }); return gDessiner(); } e = propre(e); const a = G.autres.get(qui); if (!e || a && a.t >= e.t) return; G.autres.set(qui, e); const vu = a ? Math.max(0, ...a.m.map(m => m.t)) : Date.now() - 120000; for (const m of e.m) if (m.t > vu) avis(`${e.n} : ${m.x}`, m.sos); if (e.rdv && e.rdv.t > (a ? a.rdv?.t || 0 : Date.now() - 120000)) avis(`${e.n} propose un rendez-vous`); gDessiner(); }, n => { if (G) { G.relies = n; gDessiner(); } }, gSignal, gVerrou); { const g = G; g.tel = new Telephone(id, o => g.lien.envoyerSignal(o).catch(() => { }), () => { if (G === g) dessinerAppel(); }); g.tel.prevenir = (c, ap, coup) => gPrevenir({ t: g.moi.n || 'Ski Pyrénées', x: coup < 0 ? 'Appel manqué.' : c ? 'T’appelle. Touche pour répondre.' : 'Appelle le groupe. Touche pour répondre.', g: ap + (coup < 0 ? 'm' : coup), c: ap }, coup < 0 ? 43200 : 15, c); g.tel.absent = c => c && !g.autres.get(c)?.nt && Notifs.adresse() ? 'Pas de réponse. Les notifications ne sont pas activées chez l’autre.' : 'Pas de réponse.'; }
  if (PREF.notifs) ntActiver(true);
  gVue(); majStats(); gEnvoyer(); totalJour(); if (repris?.partage) gPartager(true);
}
// Prévient les membres dont l'appli est peut-être fermée ; un seul si cible est donnée
function gPrevenir(o, ttl, cible) { if (!G || G.ex) return; for (const [i, e] of G.autres) if (e.nt && (!cible || cible === i) && !G.tel.pairs.has(i) && !(o.c && G.tel.voient.has(i))) Notifs.prevenir(e.nt, o, ttl); }
async function ntActiver(auto) {
  const g = G; if (!g || g.ex || ARTEFACT || !Notifs.adresse() || !Notifs.possible()) return;
  try { if (Notification.permission !== 'granted' && (auto || await Notification.requestPermission() !== 'granted')) { if (!auto) avis('Notifications refusées. Autorise-les dans les réglages du téléphone.'); return dessinerNt(); } const n = await Notifs.abonner(g.moi.nt); if (G !== g) return; PREF.notifs = true; garderPref(); g.moi.nt = n; gEnvoyer(); } catch { if (!auto) avis('Notifications indisponibles sur ce téléphone.'); } dessinerNt();
}
function dessinerNt() { const oui = !!(G?.moi.nt && window.Notification?.permission === 'granted'), p = Notifs.possible(); $('nt').hidden = !G || G.ex || ARTEFACT || !Notifs.adresse(); $('ntOui').hidden = oui || !p; $('ntTxt').textContent = oui ? 'Notifications activées : appels et messages arrivent même appli fermée.' : p ? 'Pour recevoir les appels et les messages quand l’appli est fermée :' : 'Pour recevoir les appels appli fermée, ajoute l’appli à l’écran d’accueil (Partager, « Sur l’écran d’accueil ») et ouvre-la depuis son icône.'; }
$('ntOui').onclick = () => ntActiver();
if (!ARTEFACT) Notifs.effacer(); let cacheA = 0; document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return cacheA = Date.now(); Notifs.effacer(); if (cacheA && Date.now() - cacheA > 5000 && G && !G.ex) G.lien.reprendre(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'groupe') location.hash = 'groupe'; });
function gVue() {
  dessinerNt();
  $('gEntree').hidden = !!G; $('gActif').hidden = !G; if (!G) { if (carteG) { carteG.remove(); carteG = null; } return; } if (location.hash !== '#groupe') return;
  if (!carteG) { carteG = creerCarte('carteG', 'infoG'); const s = STATIONS.find(x => x.id === PREF.sel) || STATIONS[10]; carteG.setView([s.lat, s.lon], 13); gC = L.layerGroup().addTo(carteG); carteG.on('click', e => { if (!poseRdv) return; poseRdv = false; G.moi.rdv = { la: +e.latlng.lat.toFixed(5), lo: +e.latlng.lng.toFixed(5), t: Date.now() }; gEnvoyer(); }); G.cadre = false; } gDessiner(); setTimeout(() => carteG?.invalidateSize(), 50);
}
// Position la plus récente entre l'appli et OwnTracks (téléphone verrouillé)
const posDe = (i, p) => { const o = G?.ot?.get(i); return o && Date.now() - o.t < 12 * H1 && (!p || o.t > p.t) ? o : p; };
function gVerrou(id, o) { if (!G) return; if (!o) { G.ot.delete(id); return gDessiner(); } const la = num(o.lat), lo = num(o.lon), t = num(o.tst) * 1000; if (la == null || lo == null || Math.abs(la) > 90 || Math.abs(lo) > 180 || !t || t > Date.now() + 300000 || num(o.acc) > 200) return; const a = G.ot.get(id); if (a && a.t >= t) return; G.ot.set(id, { la, lo, al: num(o.alt), t }); gDessiner(); }
const lienOT = c => 'owntracks:///config?inline=' + encodeURIComponent(btoa(JSON.stringify(c))), ANDROID = /Android/.test(navigator.userAgent);
$('otStore').href = ANDROID ? 'https://play.google.com/store/apps/details?id=org.owntracks.android' : 'https://apps.apple.com/app/owntracks/id692424691';
$('otAuto').textContent = ANDROID ? 'Dans OwnTracks, ouvre Préférences, Avancé, et autorise la configuration externe.' : 'Dans OwnTracks : touche le « i » en haut à gauche, Paramètres, puis tout en bas « Remote Control ». Active « Allow external configuration » et confirme.'; $('otGpx').hidden = ANDROID;
document.querySelectorAll('.otStop').forEach(a => { a.href = lienOT({ _type: 'configuration', monitoring: -1 }); a.addEventListener('click', () => { PREF.ot = false; garderPref(); setTimeout(() => $('otRappel').hidden = true, 500); }); });
$('otLier').onclick = e => { if (!G || G.ex || ARTEFACT || !G.lien.cleOT) { e.preventDefault(); return avis('Le suivi verrouillé marche avec un vrai groupe, dans l’appli en ligne.'); } $('otLier').href = lienOT(G.lien.configOT()); PREF.ot = true; garderPref(); };
function dessinerVerrou() { const o = G?.ot?.get(G.id), ok = o && Date.now() - o.t < 180000; $('otEtat').className = ok ? 'ok' : ''; $('otEtat').textContent = ok ? `Ça marche : position reçue ${ilya(o.t)}. Tu peux verrouiller.` : o ? `Dernière position reçue d’OwnTracks ${ilya(o.t)}.` : 'Pas encore de position reçue d’OwnTracks.'; }
const gTous = () => [[G.id, { ...G.moi, p: posDe(G.id, G.moi.p) }, true], ...[...G.autres].map(([i, e]) => [i, { ...e, p: posDe(i, e.p) }, false])], dernierRdv = () => gTous().filter(x => x[1].rdv).sort((a, b) => b[1].rdv.t - a[1].rdv.t)[0];
function gDessiner() {
  if (!G || $('groupe').hidden) return; const T = gTous(), R = dernierRdv(), ma = T[0][1].p; dessinerVerrou(); $('gTitre').textContent = G.ex ? 'Groupe d’exemple' : `Groupe de ${T.length}`;
  $('gEtat').textContent = poseRdv ? 'Touche la carte à l’endroit du rendez-vous.' : G.ex ? 'Skieurs simulés, pour montrer à quoi ça ressemble.' : ARTEFACT ? 'La liaison entre téléphones est bloquée dans cet aperçu. Elle marche dans l’appli installée.' : G.relies ? T.length === 1 ? 'Connecté. Envoie le lien d’invitation à tes potes.' : 'Connecté.' : 'Pas de liaison. Nouvel essai automatique dès que le réseau revient.';
  $('gPartage').setAttribute('aria-pressed', G.partage); $('gPoche').hidden = !G.partage || !!G.ex; $('gPartage').textContent = G.partage ? 'Position partagée' : 'Partager ma position'; $('gRdv').textContent = poseRdv ? 'Annuler le rendez-vous' : 'Rendez-vous sur la carte';
  const hm = T.map(([i, e, moi]) => { const km = !moi && ma && e.p ? distance(ma.la, ma.lo, e.p.la, e.p.lo) : null; return `<li><i style="background:${couleur(i)}">${init(e.n)}</i><h3>${ech(e.n)}${moi && e.n !== 'Toi' ? ' (toi)' : ''}</h3><span>${e.p ? `${e.p.al != null ? nb(e.p.al) + ' m, ' : ''}position ${ilya(e.p.t)}${km != null ? `, à ${km < 950 ? nb(Math.round(km / 10) * 10) + ' m' : nb(km / 1000, 1) + ' km'}` : ''}` : 'Position non partagée'}</span><div class="d"><b class="n">${kmh(e.s.v || 0)} km/h</b>${nb(e.s.r || 0)} descentes, ${nb(e.s.d || 0)} m</div>${moi ? '' : `<div class="par"><button type="button" data-appel="${ech(i)}">Appeler</button>${e.p ? `<button type="button" data-vers="${ech(i)}">Rejoindre</button>` : ''}${e.tel ? `<a class="bouton" href="tel:${e.tel}">Téléphone</a>` : ''}</div>`}</li>`; }).join(''); if ($('gMembres').dataset.h !== hm) { $('gMembres').innerHTML = hm; $('gMembres').dataset.h = hm; } $('gVers').hidden = !R; dessinerClassement(T); dessinerGuide();
  const f = [...T.flatMap(([i, e, moi]) => e.m.map(m => ({ ...m, n: e.n, moi }))), ...G.vocaux.map(v => ({ t: v.t, voc: v, moi: v.de === G.id, n: nomDe(v.de) }))].sort((a, b) => a.t - b.t).slice(-30), F = $('gFil'), h = f.map(m => `<p class="${m.moi ? 'moi' : ''} ${m.sos ? 'sos' : ''}"><small>${m.moi ? 'Toi' : ech(m.n)}, ${ilya(m.t)}</small>${m.voc ? `<button type="button" data-voc="${m.voc.k}">Écouter le vocal, ${m.voc.d} s</button>` : ech(m.x)}</p>`).join('') || '<span class="attente">Aucun message pour l’instant.</span>'; if (F.dataset.h !== h) { F.innerHTML = h; F.dataset.h = h; F.scrollTop = 1e6; }
  if (!carteG) return; gC.clearLayers(); const pts = []; const pion = (la, lo, html, z) => { pts.push([la, lo]); L.marker([la, lo], { icon: L.divIcon({ className: '', html, iconSize: [34, 34], iconAnchor: [17, 17] }), zIndexOffset: z, interactive: false }).addTo(gC); };
  for (const [i, e] of T) if (e.p) pion(e.p.la, e.p.lo, `<div class="pion ${Date.now() - e.p.t > 300000 ? 'vieux' : ''}" style="background:${couleur(i)}">${init(e.n)}</div>`, 0); if (R) pion(R[1].rdv.la, R[1].rdv.lo, '<div class="pion rdv">Rendez-vous</div>', 500);
  if (pts.length && !G.cadre) { G.cadre = true; carteG.fitBounds(L.latLngBounds(pts).pad(.3), { maxZoom: 15, animate: false }); }
}
// Classement du jour
function dessinerClassement(T) {
  const k = PREF.clas || 'd', u = { d: v => nb(v) + ' m', r: v => nb(v), v: v => kmh(v) + ' km/h' }[k], l = T.filter(x => x[1].s[k] > 0).sort((a, b) => b[1].s[k] - a[1].s[k]); document.querySelectorAll('#clTri button').forEach(b => b.setAttribute('aria-checked', b.dataset.k === k));
  const h = l.map(([i, e, m]) => `<li><b>${1 + l.filter(o => o[1].s[k] > e.s[k]).length}</b><span>${ech(e.n)}${m && e.n !== 'Toi' ? ' (toi)' : ''}</span><b>${u(e.s[k])}</b></li>`).join('') || '<li class="attente">Personne n’a encore de descente aujourd’hui. Lancez chacun le traceur.</li>'; if ($('clListe').innerHTML !== h) $('clListe').innerHTML = h;
}
$('clTri').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { PREF.clas = b.dataset.k; garderPref(); gDessiner(); } };

// Flèche vers un ami ou le rendez-vous. Ma position sert ici sur ce téléphone, sans être partagée.
let but = null, ici = null, gWatch = null, boussole = null, tourF = 0;
const capteur = e => { const a = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (a == null || !isFinite(a)) return; boussole = (a + (screen.orientation?.angle || 0) + 360) % 360; const n = Date.now(); if (n - tourF > 100) { tourF = n; dessinerGuide(); } };
async function guider(id) {
  finGuide(); but = id; $('guide').hidden = false; dessinerGuide(); $('guide').scrollIntoView({ block: 'center' });
  if (!G.ex && navigator.geolocation) { if (!veille) ecranOn(); gWatch = navigator.geolocation.watchPosition(q => { noterIci(q.coords); dessinerGuide(); }, e => { if (e.code === 1) { finGuide(); avis(msgGPS(e)); } }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 }); }
  try { const D = window.DeviceOrientationEvent; if (D?.requestPermission && await D.requestPermission() !== 'granted' || but !== id) return; addEventListener('deviceorientationabsolute', capteur); addEventListener('deviceorientation', capteur); } catch { }
}
function finGuide() { but = null; boussole = null; $('guide').hidden = true; if (gWatch != null) navigator.geolocation.clearWatch(gWatch); gWatch = null; removeEventListener('deviceorientationabsolute', capteur); removeEventListener('deviceorientation', capteur); if (!cours && !G?.partage && G?.tel?.etat !== 'encours') { veille?.release?.().catch(() => { }); veille = null; } }
function noterIci(c) { if (c.accuracy <= 100) ici = { la: c.latitude, lo: c.longitude, al: c.altitude, cap: c.speed > 1 && c.heading != null && !isNaN(c.heading) ? c.heading : null, t: Date.now() }; }
function dessinerGuide() {
  if (!but) return; const r = but === 'rdv' ? dernierRdv()?.[1].rdv : posDe(but, G?.autres.get(but)?.p); if (!r) { finGuide(); return avis('Cette position n’est plus partagée.'); } $('guNom').textContent = but === 'rdv' ? 'Rendez-vous' : nomDe(but);
  const m = G.ex ? G.moi.p : ici; if (!m) { $('guDist').textContent = '…'; $('guTxt').textContent = 'Recherche de ta position.'; $('fleche').style.visibility = 'hidden'; return; }
  const d = distance(m.la, m.lo, r.la, r.lo), c = cap(m.la, m.lo, r.la, r.lo), moi = boussole ?? m.cap ?? null, dz = r.al != null && m.al != null ? Math.round((r.al - m.al) / 10) * 10 : 0; $('fleche').style.visibility = d < 15 ? 'hidden' : ''; $('fleche').style.transform = `rotate(${c - (moi ?? 0)}deg)`;
  $('guDist').textContent = d < 15 ? 'Tu y es' : d < 950 ? nb(Math.round(d / 10) * 10) + ' m' : nb(d / 1000, 1) + ' km'; $('guTxt').textContent = `${versOu(c).replace(/^./, x => x.toUpperCase())}${dz ? `, ${nb(Math.abs(dz))} m plus ${dz > 0 ? 'haut' : 'bas'}` : ''}${but === 'rdv' ? '' : `, vu ${ilya(r.t)}`}. ${moi == null ? 'Flèche pour une carte nord en haut. ' : ''}À vol d’oiseau : reste sur les pistes.`;
}
$('guFin').onclick = finGuide; $('gVers').onclick = () => guider('rdv'); $('gMembres').addEventListener('click', e => { const b = e.target.closest('[data-vers]'); if (b) guider(b.dataset.vers); });
function gPosition(c, t) { noterIci(c); if (!G || !G.partage || G.ex || c.accuracy > 100) return; const n = Date.now(); G.moi.p = { la: +c.latitude.toFixed(5), lo: +c.longitude.toFixed(5), al: c.altitude == null ? null : Math.round(c.altitude), t: t > 1e12 ? t : n }; if (n - G.dern > 10000) { G.dern = n; gEnvoyer(); } }
function gPartager(v) { if (!G) return; if (!v) { if (gSuivi != null) navigator.geolocation.clearWatch(gSuivi); gSuivi = null; G.partage = false; G.moi.p = null; if (!cours) { veille?.release?.().catch(() => { }); veille = null; } return gEnvoyer(); } if (G.ex) return; if (!navigator.geolocation) return avis('Ce navigateur n’a pas de GPS.'); G.partage = true; ecranOn(); gSuivi = navigator.geolocation.watchPosition(q => gPosition(q.coords, q.timestamp), e => { if (e.code === 1) { gPartager(false); avis(msgGPS(e)); } }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); gGarder(); gDessiner(); }
function gQuitter() { finGuide(); G.tel?.raccrocher(); vocal.arreter(true); VOC.clear(); if (gSuivi != null) { navigator.geolocation.clearWatch(gSuivi); gSuivi = null; } clearInterval(simu); if (!G.ex) { G.lien.quitter(); garder('groupe', null); Notifs.desabonner(); } if (!cours) { veille?.release?.().catch(() => { }); veille = null; } G = null; poseRdv = false; $('otRappel').hidden = !PREF.ot; gVue(); }
function gDire(x, sos) { x = x.trim().slice(0, 140); if (!x || !G) return; G.moi.m = [...G.moi.m, { t: Date.now(), x, ...(sos ? { sos: true } : {}) }].slice(-6); gEnvoyer(); gPrevenir({ t: (sos ? 'Alerte de ' : '') + (G.moi.n || 'Ski Pyrénées'), x, g: (sos ? 'sos' : 'msg') + G.id }, 43200); }
const gPrenom = () => { const n = $('gNom').value.trim(); if (!n) { $('gMsg').textContent = 'Indique d’abord ton prénom.'; $('gNom').focus(); return false; } PREF.surnom = n; const t = $('gTel').value.trim(); if (t && !numero(t)) { $('gMsg').textContent = 'Ce numéro n’a pas l’air complet. Corrige-le ou laisse vide.'; return false; } PREF.tel = t; garderPref(); $('gMsg').textContent = ''; return true; };
$('gNom').value = PREF.surnom || ''; $('gTel').value = PREF.tel || '';
$('gCreer').onclick = () => { if (gPrenom()) gOuvrir(nouveauCode()); };
$('gRejoindre').onclick = () => { if (!gPrenom()) return; const c = nettoyerCode($('gCode').value.split('#groupe-').pop()); if (c.length !== 12) { $('gMsg').textContent = 'Ce code n’est pas complet : il fait 12 caractères.'; return; } gOuvrir(c); };
$('gRapides').innerHTML = RAPIDES.map(t => `<button type="button">${t}</button>`).join('') + '<button type="button" data-rejoins>Rejoins-moi</button><button type="button" class="fort" data-sos>Besoin d’aide</button>';
$('gRapides').onclick = async e => { const b = e.target.closest('button'); if (!b) return; if ('sos' in b.dataset) { if (await demander('Prévenir tout le groupe que tu as besoin d’aide ? Si c’est grave, appelle d’abord le 112.', 'Prévenir')) { gDire('J’ai besoin d’aide !', true); if (G && !G.partage && !G.ex) gPartager(true); } } else if ('rejoins' in b.dataset) { if (G.partage || await demander('Envoyer « Rejoins-moi » et partager ta position avec le groupe ?', 'Envoyer')) { if (!G) return; if (!G.partage) gPartager(true); gDire('Rejoins-moi !'); } } else gDire(b.textContent); };
$('gForm').onsubmit = e => { e.preventDefault(); gDire($('gTxt').value); $('gTxt').value = ''; };
$('gPartage').onclick = () => gPartager(!G.partage); $('gRdv').onclick = () => { poseRdv = !poseRdv; gDessiner(); if (poseRdv) $('carteG').scrollIntoView({ block: 'center' }); };
$('gQuitter').onclick = async () => { if (G.ex || await demander('Quitter ce groupe ? Ta position et tes messages y seront effacés.', 'Quitter')) gQuitter(); };
$('gInviter').onclick = async () => { if (G.ex || ARTEFACT) return avis('L’invitation marche dans l’appli installée.'); const url = location.origin + location.pathname + '#groupe-' + G.code, t = `Rejoins mon groupe sur Ski Pyrénées : ${url}`; try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); avis('Lien copié. Colle-le dans ta conversation de groupe.'); } } catch (e) { if (e.name !== 'AbortError') avis('Code du groupe : ' + G.code); } };
$('gEx').onclick = async () => {
  let ex; try { ex = await (await fetch('exemple.json')).json(); } catch { $('gMsg').textContent = 'Exemple indisponible hors connexion.'; return; } const P = ex.pts, N = Date.now(), qui = [['lea', 'Léa', 420, 71, 6, 2480], ['tom', 'Tom', 940, 84, 8, 3350], ['ines', 'Inès', 1310, 58, 5, 1990]]; let k = 0;
  G = { ex: true, vocaux: [], id: 'toi', autres: new Map(), partage: true, moi: { n: PREF.surnom || 'Toi', t: N, p: null, s: { v: 17.5, r: 6, d: 2310 }, m: [{ t: N - 200000, x: 'Je reprends la remontée' }], rdv: null } };
  const pas = () => { const at = i => { const q = P[(i + k) % P.length]; return { la: q[1], lo: q[2], al: q[3], t: Date.now() }; }; G.moi.p = at(150); for (const [id, n, i, v, r, d] of qui) { const a = G.autres.get(id); G.autres.set(id, { t: Date.now(), n, p: at(i), s: { v: v / 3.6, r, d }, m: a?.m || (id === 'lea' ? [{ t: N - 320000, x: 'Je suis en bas' }] : id === 'tom' ? [{ t: N - 60000, x: 'On mange ?' }] : []), rdv: id === 'tom' ? { la: P[600][1], lo: P[600][2], t: N - 50000 } : null }); } k += 2; gDessiner(); }; pas(); finGuide(); clearInterval(simu); simu = setInterval(pas, 1500); gVue();
};
setInterval(() => { if (G && !G.ex) gDessiner(); }, 30000);

// ----- Se parler -----
let son = null, sonnerie = 0, vocalEnCours = false, chrono = 0; const VOC = new Map(), vocal = new Vocal(), peutParler = () => !!(navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection);
const reveil = () => { try { son ||= new (window.AudioContext || window.webkitAudioContext)(); if (son.state !== 'running') son.resume(); } catch { } }; addEventListener('pointerdown', reveil); addEventListener('keydown', reveil);
function bip(f, d, q = 0) { if (son?.state !== 'running') return; const o = son.createOscillator(), g = son.createGain(), t = son.currentTime + q; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.25, t + .02); g.gain.setValueAtTime(.25, t + d - .04); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(son.destination); o.start(t); o.stop(t + d); }
const nomDe = id => G?.autres.get(id)?.n || 'Un ami';
function gSignal(de, s) { if (!G) return; if (s.type === 'vocal') return recevoirVocal(de, s); G.tel.signal(de, s); }
function dessinerAppel() {
  const t = G?.tel, A = $('appel'), libre = !t || t.etat === 'libre'; clearInterval(sonnerie); sonnerie = 0; clearInterval(chrono);
  if (libre) { if (!A.hidden && t?.note) avis(t.note); A.hidden = true; if (!cours && !G?.partage) { veille?.release?.().catch(() => { }); veille = null; } return; }
  A.hidden = false; const l = [...t.pairs].filter(p => p[1].lie).map(p => nomDe(p[0])), qui = t.cible ? nomDe(t.cible) : l.length ? l.join(', ') : t.etat === 'sonne' ? nomDe(t.de) : 'Le groupe'; $('apNom').textContent = qui;
  $('apOui').hidden = t.etat !== 'sonne'; $('apMuet').hidden = t.etat !== 'encours'; $('apMuet').setAttribute('aria-pressed', t.muet); $('apMuet').textContent = t.muet ? 'Micro coupé' : 'Couper le micro'; $('apNon').textContent = t.etat === 'sonne' ? 'Refuser' : 'Raccrocher';
  if (t.etat === 'sonne') { $('apEtat').textContent = t.duo ? 'Appel entrant' : 'Appelle tout le groupe'; const s = () => { bip(880, .25); bip(1175, .35, .3); try { navigator.vibrate?.([300, 200, 300]); } catch { } }; s(); sonnerie = setInterval(s, 2200); return; }
  const h = () => { const s = Math.floor((Date.now() - t.debut) / 1000); $('apEtat').textContent = t.note || (t.lies() ? `En appel, ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : t.vus ? 'Reconnexion…' : 'Ça sonne…'); }; h(); chrono = setInterval(h, 1000); if (!veille) ecranOn();
}
function appeler(id) { if (!G) return; if (G.ex || ARTEFACT) return avis('Les appels marchent dans l’appli installée, avec un vrai groupe.'); if (!peutParler()) return avis('Ce navigateur ne permet pas les appels.'); if (!G.relies) return avis('Pas de liaison avec le groupe pour l’instant.'); if (vocalEnCours) return avis('Termine d’abord ton vocal.'); if (!id && !G.autres.size) return avis('Tu es seul dans le groupe pour l’instant.'); G.tel.appeler(id); }
$('apOui').onclick = () => { if (vocalEnCours) vocal.arreter(true); G?.tel.decrocher(); }; $('apNon').onclick = () => { const t = G?.tel; if (t) t.etat === 'sonne' ? t.refuser() : t.raccrocher(); }; $('apMuet').onclick = () => G?.tel.basculerMuet();
$('gAppel').onclick = () => appeler(null); $('gMembres').addEventListener('click', e => { const b = e.target.closest('[data-appel]'); if (b) appeler(b.dataset.appel); });
$('gAuto').checked = PREF.auto !== false; $('gAuto').onchange = () => { PREF.auto = $('gAuto').checked; garderPref(); };
function boutonVocal() { $('gVocal').setAttribute('aria-pressed', vocalEnCours); $('gVocal').textContent = vocalEnCours ? 'Parle, puis touche pour envoyer' : 'Envoyer un vocal'; }
$('gVocal').onclick = async () => {
  if (vocalEnCours) return vocal.arreter(); if (G.ex || ARTEFACT) return avis('Les vocaux marchent dans l’appli installée, avec un vrai groupe.'); if (!peutParler() || !window.MediaRecorder) return avis('Ce navigateur ne permet pas les vocaux.'); if (G.tel.etat !== 'libre') return avis('Tu es déjà en appel.'); if (!G.relies) return avis('Pas de liaison avec le groupe pour l’instant.'); const g = G; vocalEnCours = true; boutonVocal();
  try { await vocal.commencer(async v => { vocalEnCours = false; boutonVocal(); if (!v || G !== g) return; if (v.b.length > 130000) return avis('Vocal trop lourd, fais plus court.'); const ok = await g.lien.envoyerSignal({ type: 'vocal', ...v }); if (!ok) return avis('Vocal non envoyé : plus de réseau.'); ajouterVocal(g.id, v); }); } catch { vocalEnCours = false; boutonVocal(); avis('Micro refusé. Autorise-le pour ce site dans les réglages du navigateur.'); }
};
function ajouterVocal(de, v) { const k = nouveauCode(); G.vocaux.push({ k, de, t: Date.now(), d: v.d }); VOC.set(k, v); while (G.vocaux.length > 12) VOC.delete(G.vocaux.shift().k); gDessiner(); return k; }
function recevoirVocal(de, s) { if (typeof s.b !== 'string' || s.b.length > 140000 || typeof s.f !== 'string' || !/^audio\/(mp4|webm|ogg)/.test(s.f)) return; const k = ajouterVocal(de, { d: borne(Math.round(num(s.d) || 0), 0, 30), f: s.f, b: s.b }); avis(`Vocal de ${nomDe(de)}`); if (PREF.auto !== false && G.tel.etat === 'libre' && !vocalEnCours) { bip(660, .15); lireVocal(k, true); } }
let file = Promise.resolve(); function lireVocal(k, auto) { file = file.then(async () => { const v = VOC.get(k); if (!v) return; reveil(); if (son?.state !== 'running') { if (auto) return; await son?.resume(); } try { const b = await son.decodeAudioData(Uint8Array.from(atob(v.b), c => c.charCodeAt(0)).buffer), n = son.createBufferSource(); n.buffer = b; n.connect(son.destination); await new Promise(ok => { n.onended = ok; n.start(); setTimeout(ok, b.duration * 1000 + 800); }); } catch { avis('Ce téléphone ne sait pas lire ce vocal.'); } }).catch(() => { }); }
$('gFil').onclick = e => { const b = e.target.closest('[data-voc]'); if (b) lireVocal(b.dataset.voc); };

// ===== Secours =====
$('bulletins').innerHTML = [['FR', 'France'], ['AD', 'Andorre'], ['ARAGON', 'Aragon'], ['CAT', 'Catalogne et Val d’Aran']].map(([k, n]) => `<a href="${BULLETINS[k][1]}" target="_blank" rel="noopener">${n} (${BULLETINS[k][0]})</a>`).join('');
let message = '';
$('bPos').onclick = () => { if (!navigator.geolocation) { $('pos').textContent = 'Ce navigateur n’a pas de GPS.'; return; } $('pos').textContent = 'Recherche de la position…'; navigator.geolocation.getCurrentPosition(q => { const c = q.coords, la = c.latitude.toFixed(5), lo = c.longitude.toFixed(5), s = STATIONS.map(s => [distance(c.latitude, c.longitude, s.lat, s.lon), s]).sort((a, b) => a[0] - b[0])[0], al = c.altitude == null ? '' : `altitude ${nb(c.altitude)} m, `, h = new Date(q.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); $('pos').innerHTML = `<b class="n">${la}, ${lo}</b>${al}à ${nb(c.accuracy)} m près, relevé à ${h}.${s[0] < 9000 ? ' Station la plus proche : ' + s[1].nom + '.' : ''}`; message = `Je suis ici : ${la}, ${lo} (${al}à ${nb(c.accuracy)} m près, relevé à ${h}). https://www.google.com/maps?q=${la},${lo}`; $('bCopie').hidden = false; }, e => $('pos').textContent = msgGPS(e), { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 }); };
$('bCopie').onclick = async () => { try { await navigator.clipboard.writeText(message); $('msgPos').textContent = 'Message copié : colle-le dans un SMS.'; } catch { $('msgPos').textContent = message; } };

// ===== Commandes =====
$('ville').innerHTML = Object.keys(VILLES).map(v => `<option>${v}</option>`).join('') + '<option value="moi">Ma position</option>';
for (const k of ['tri', 'pays', 'ville']) { $(k).value = PREF[k]; if ($(k).selectedIndex < 0) { $(k).selectedIndex = 0; PREF[k] = $(k).value; } $(k).onchange = () => { PREF[k] = $(k).value; if (k === 'ville' && PREF.ville === 'moi') localiser(); garderPref(); if (dateDonnees) dessinerListe(); }; }
function localiser() { const rate = e => { PREF.ville = $('ville').value = 'Toulouse'; garderPref(); if (dateDonnees) dessinerListe(); $('etat').hidden = false; $('etat').textContent = msgGPS(e) + ' Distances comptées depuis Toulouse.'; }; if (!navigator.geolocation) return rate({ code: 2 }); navigator.geolocation.getCurrentPosition(q => { moi = [q.coords.latitude, q.coords.longitude]; if (dateDonnees) dessinerListe(); }, rate, { timeout: 15000, maximumAge: 600000 }); }
$('cherche').oninput = () => { if (dateDonnees) dessinerListe(); };
$('jours').onclick = $('fiche').onclick = e => { const b = e.target.closest('button[data-j]'); if (b) { JOUR = b.dataset.j; dessiner(); } };
$('liste').onclick = e => { const f = e.target.closest('[data-f]'), s = e.target.closest('[data-s]'); if (f) { const i = f.dataset.f; PREF.fav = PREF.fav.includes(i) ? PREF.fav.filter(x => x !== i) : [...PREF.fav, i]; garderPref(); dessinerListe(); } else if (s) { PREF.sel = s.dataset.s; garderPref(); dessinerListe(); if (innerWidth < 820) $('fiche').scrollIntoView(); } };
$('bStart').onclick = () => { demarrer(); chActiver(); }; $('bStop').onclick = terminer; $('bPause').onclick = () => { cours.pause = !cours.pause; $('gpsEtat').textContent = cours.pause ? 'En pause.' : 'Enregistrement repris.'; if (cours.pause) $('vNow').textContent = '0'; boutons(); };
$('gpx').onchange = async e => { let ok = 0, ko = 0; for (const f of e.target.files) try { const g = lireGPX(await f.text()), jours = new Map(); for (const p of g.pts) { const k = new Date(p[0]).toDateString(); jours.has(k) ? jours.get(k).push(p) : jours.set(k, [p]); } const js = [...jours.values()].filter(p => p.length >= 10); if (!js.length) throw new Error('vide'); for (const p of js) { for (const v of (await bd('readonly', 'journees', s => s.getAll())).filter(v => v.t === p[0][0])) await bd('readwrite', 'journees', s => s.delete(v.id)); ouverte = await ajouter(p, g.nom); ok++; } } catch { ko++; } e.target.value = ''; $('msgCarnet').textContent = (ok ? `${ok} trace${ok > 1 ? 's' : ''} importée${ok > 1 ? 's' : ''}. ` : '') + (ko ? `${ko} fichier${ko > 1 ? 's' : ''} sans trace horodatée lisible.` : ''); dessinerCarnet(); };
$('bEx').onclick = async () => { try { const e = await (await fetch('exemple.json')).json(); ouverte = { ...e, exemple: true, t: e.pts[0][0] }; await dessinerCarnet(); $('journee').scrollIntoView(); } catch { $('msgCarnet').textContent = 'Exemple indisponible hors connexion.'; } };
function aller() { const inv = /^#groupe-([A-Za-z2-9]{12})$/.exec(location.hash); if (inv) { history.replaceState(null, '', '#groupe'); $('gCode').value = nettoyerCode(inv[1]); $('gMsg').textContent = G ? '' : 'Invitation reçue : mets ton prénom, puis touche Rejoindre.'; if (G && !G.ex && G.code !== nettoyerCode(inv[1])) avis('Quitte ton groupe actuel pour rejoindre celui de l’invitation.'); } const v = ['stations', 'tracer', 'groupe', 'carnet', 'secours'].find(x => '#' + x === location.hash) || 'stations'; document.querySelectorAll('.vue').forEach(m => m.hidden = m.id !== v); document.querySelectorAll('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); scrollTo(0, 0); if (v === 'tracer') carteLive(); if (v === 'carnet') dessinerCarnet(); if (v === 'groupe') gVue(); if (v === 'stations') { carteF?.invalidateSize(); if (coupeArgs) dessinerCoupe(...coupeArgs); } }
addEventListener('hashchange', aller); let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw) { lw = innerWidth; if (coupeArgs) dessinerCoupe(...coupeArgs); } });
if (PREF.ville === 'moi') localiser(); { const g = lire('groupe', null); if (g?.code && propre(g.etat)) gOuvrir(g.code, g); } aller(); chargerTout();
bd('readonly', 'cours', s => s.get('x')).then(c => { if (c?.pts?.length && !cours) { location.hash = 'tracer'; carteLive(); demarrer(c); chActiver(); } }).catch(() => { });
if (!ARTEFACT && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
}
