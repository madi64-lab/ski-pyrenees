// Calculs purs, sans affichage : neige, note du jour, analyse d'une trace GPS.
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const somme = a => a.reduce((s, v) => s + (v || 0), 0);
const moy = a => { const b = a.filter(v => v != null); return b.length ? somme(b) / b.length : null; };
const maxi = a => { const b = a.filter(v => v != null); return b.length ? Math.max(...b) : null; };
const mini = a => { const b = a.filter(v => v != null); return b.length ? Math.min(...b) : null; };

// Part de neige et densité selon la température de l'air : tout en neige sous 0 °C, tout en pluie au-dessus de 2 °C.
const partNeige = t => borne((2 - t) / 2, 0, 1);
const cmParMm = t => t >= 0 ? .7 : t <= -8 ? 1.3 : .7 + .6 * (-t / 8);
const neigeCm = (mm, t) => (mm || 0) * partNeige(t) * cmParMm(t);

const jourPlus = (j, n) => { const [a, m, d] = j.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10); };

// Résumé d'une journée de ski (9 h à 16 h) à une altitude donnée. h = bloc "hourly" d'Open-Meteo, heures de Paris.
// Une heure d'Open-Meteo porte les précipitations de l'heure écoulée : « 9 h » couvre 8 h à 9 h.
function resumeJour(h, jour) {
  const i9 = h.time.indexOf(jour + 'T09:00'); if (i9 < 0) return null;
  const col = (k, a, b) => (h[k] || []).slice(Math.max(0, a), b), T = h.temperature_2m;
  const neige = (a, b) => { let s = 0; for (let i = Math.max(0, a); i < b; i++) if (T[i] != null) s += neigeCm(h.precipitation[i], T[i]); return s; };
  const pluie = (a, b) => { let s = 0; for (let i = Math.max(0, a); i < b; i++) if (T[i] != null) s += (h.precipitation[i] || 0) * (1 - partNeige(T[i])); return s; };
  const a = i9, b = i9 + 8, r = { jour, tMin: mini(col('temperature_2m', a, b)), tMax: maxi(col('temperature_2m', a, b)), tMoy: moy(col('temperature_2m', a, b)), ressenti: mini(col('apparent_temperature', a, b)), rafale: maxi(col('wind_gusts_10m', a, b)), nuages: moy(col('cloud_cover', a, b)), iso0: moy(col('freezing_level_height', a, b)),
    fraiche: neige(i9 - 23, i9 + 1), fraiche72: neige(i9 - 71, i9 + 1), neigeJour: neige(a + 1, b), pluie: pluie(a + 1, b), sol: h.snow_depth?.[i9] != null ? h.snow_depth[i9] * 100 : null, brouillard: col('weather_code', a, b).filter(c => c === 45 || c === 48).length };
  r.temps = tempsDe(r.neigeJour, r.pluie, r.nuages, r.brouillard >= 3); return r.tMoy == null ? null : r;
}
function tempsDe(neige, pluie, nuages, brouillard) { if (pluie > .8 && pluie > neige) return 'pluie'; if (neige > 1) return 'neige'; if (brouillard) return 'brouillard'; return nuages == null ? 'voile' : nuages < 25 ? 'soleil' : nuages < 65 ? 'voile' : 'nuage'; }
const NOM_TEMPS = { soleil: 'Grand soleil', voile: 'Éclaircies', nuage: 'Couvert', neige: 'Neige', pluie: 'Pluie', brouillard: 'Brouillard' };

// Note sur 10, avec les raisons qui la font monter ou descendre.
function noter(r, haut) {
  let n = 10; const plus = [], moins = [], ote = (v, t) => { n -= v; if (v >= .7) moins.push(t); };
  if (r.rafale > 40) ote(borne((r.rafale - 40) / 11, 0, 5), r.rafale > 75 ? 'Rafales : remontées peut-être fermées' : 'Vent soutenu');
  if (r.pluie > .3) ote(borne(1 + r.pluie * .6, 0, 4), 'Pluie sur les pistes');
  if (r.temps === 'brouillard') ote(2.5, 'Brouillard'); else ote(borne((r.nuages - 30) / 25, 0, 2.8), r.neigeJour > 1 ? 'Visibilité réduite' : 'Ciel couvert');
  if (r.neigeJour > 8) ote(1, 'Fortes chutes en journée');
  if (r.ressenti < -14) ote(borne((-14 - r.ressenti) / 5, 0, 2), 'Froid ressenti mordant');
  if (r.tMax > 3) ote(borne((r.tMax - 3) / 3, 0, 2.5), 'Neige lourde par redoux');
  if (r.fraiche >= 5) { n += borne(r.fraiche / 12, 0, 1.8); plus.push('Neige fraîche'); }
  if (r.temps === 'soleil') plus.push('Grand soleil'); if (r.rafale <= 30) plus.push('Peu de vent'); if (r.tMax <= 0) plus.push('Neige froide');
  return { note: borne(n, 0, 10), plus, moins };
}

const RT = 6371000, RAD = Math.PI / 180;
function distance(a, b, c, d) { const x = (d - b) * RAD * Math.cos((a + c) / 2 * RAD), y = (c - a) * RAD; if (Math.abs(x) + Math.abs(y) < .02) return RT * Math.hypot(x, y); const s = Math.sin(y / 2) ** 2 + Math.cos(a * RAD) * Math.cos(c * RAD) * Math.sin((d - b) * RAD / 2) ** 2; return 2 * RT * Math.asin(Math.sqrt(s)); }
const mediane = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };

// Analyse d'une trace. pts : [t en ms, lat, lon, altitude ou null, précision m, vitesse m/s ou null]
// Découpe en descentes et remontées aux retournements d'altitude de plus de SEUIL mètres.
const SEUIL = 25, TROU = 45000;
function sansSauts(p) { // retire les points isolés que le GPS projette au loin : aller-retour bien plus long que la ligne directe
  const r = []; for (let i = 0; i < p.length; i++) { const a = r[r.length - 1], b = p[i + 1], q = p[i]; if (a && b) { const ab = distance(a[1], a[2], q[1], q[2]), bc = distance(q[1], q[2], b[1], b[2]), ac = distance(a[1], a[2], b[1], b[2]); if (ab > 45 && bc > 45 && ab + bc > 3 * ac + 40) continue; } r.push(q); } return r;
}
function analyser(tous) {
  const p = sansSauts(tous.filter(q => q[4] == null || q[4] <= 40)), n = p.length, vide = { segs: [], runs: [], vmax: 0, den: 0, dist: 0, duree: 0, alt: null, v: [], a: [], p };
  if (n < 2) return n ? { ...vide, alt: p[0][3] } : vide;
  let der = p.find(q => q[3] != null)?.[3] ?? null; const brut = p.map(q => der = q[3] ?? der), a = brut.map((_, i) => mediane(brut.slice(Math.max(0, i - 3), i + 4)));
  for (let i = 1; i < n; i++) if (a[i] != null) { const dt = (p[i][0] - p[i - 1][0]) / 1000, k = 1 - Math.exp(-dt / 4); a[i] = a[i - 1] + (a[i] - a[i - 1]) * k; }
  // vitesse : celle du GPS si elle existe, sinon distance sur au moins 3 s ; puis médiane pour écarter les points faux
  const d = [0]; for (let i = 1; i < n; i++) d.push(distance(p[i - 1][1], p[i - 1][2], p[i][1], p[i][2]));
  const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + d[i]);
  const vb = p.map((q, i) => { if (q[5] != null && q[5] >= 0) return q[5]; let j = i; while (j > 0 && p[i][0] - p[j][0] < 3000) j--; const dt = (p[i][0] - p[j][0]) / 1000; return dt > 0 && dt * 1000 < TROU ? (cum[i] - cum[j]) / dt : 0; });
  const v = vb.map((_, i) => mediane(vb.slice(Math.max(0, i - 2), i + 3))).map(x => x > 50 ? 0 : x);
  const segs = []; if (a[0] != null) {
    let deb = 0, iHaut = 0, iBas = 0, sens = 0;
    for (let i = 1; i < n; i++) {
      if (sens >= 0 && a[i] > a[iHaut]) iHaut = i; if (sens <= 0 && a[i] < a[iBas]) iBas = i;
      if (sens >= 0 && a[iHaut] - a[i] > SEUIL) { if (iHaut > deb) segs.push([deb, iHaut, 1]); deb = iHaut; iBas = i; sens = -1; }
      else if (sens <= 0 && a[i] - a[iBas] > SEUIL) { if (iBas > deb) segs.push([deb, iBas, -1]); deb = iBas; iHaut = i; sens = 1; }
    }
    if (sens && deb < n - 1) segs.push([deb, sens > 0 ? iHaut : iBas, sens]);
  }
  const runs = []; for (let [x, y, s] of segs) {
    if (s > 0 || Math.abs(a[x] - a[y]) < SEUIL) continue; while (x < y && v[x] < 1) x++; while (y > x && v[y] < 1) y--; let t = 0, dist = 0, vm = 0;
    for (let i = x + 1; i <= y; i++) { const dt = p[i][0] - p[i - 1][0]; if (v[i] >= .7 && dt < TROU) { t += dt; dist += d[i]; } if (dt < 10000 && v[i] > vm) vm = v[i]; }
    if (t > 8000 && dist > 60) runs.push({ x, y, debut: p[x][0], t, dist, den: a[x] - a[y], vmax: vm, vmoy: dist / t * 1000 });
  }
  return { p, a, v, cum, segs, runs, vmax: runs.reduce((m, r) => Math.max(m, r.vmax), 0), den: somme(runs.map(r => r.den)), dist: somme(runs.map(r => r.dist)), duree: p[n - 1][0] - p[0][0], alt: a[n - 1], vNow: v[n - 1] };
}
// Chute possible : un gros choc, puis un téléphone presque immobile. mesure() renvoie true quand il faut demander si ça va.
const CHOC = 44, CALME = 15000; // m/s², ms. Réglages prudents, à ajuster sur de vraies descentes.
class Chute {
  constructor() { this.choc = 0; this.calme = 0; this.der = 0; }
  mesure(t, g, vitesse) { // g : accélération totale, pesanteur comprise ; vitesse GPS en m/s ou null
    const trou = t - this.der > 2000; this.der = t; if (g > CHOC) { this.choc = t; this.calme = 0; return false; } if (!this.choc) return false;
    if (t - this.choc > 60000) { this.choc = 0; return false; } if (t - this.choc < 3000) return false;
    if (trou || !this.calme || Math.abs(g - 9.81) > 2.5 || vitesse > 2) { this.calme = t; return false; } if (t - this.calme < CALME) return false; this.choc = 0; return true;
  }
}
// Cap en degrés depuis le nord pour aller de a,b vers c,d
const cap = (a, b, c, d) => { const y = Math.sin((d - b) * RAD) * Math.cos(c * RAD), x = Math.cos(a * RAD) * Math.sin(c * RAD) - Math.sin(a * RAD) * Math.cos(c * RAD) * Math.cos((d - b) * RAD); return (Math.atan2(y, x) / RAD + 360) % 360; };
const ROSE = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'], versOu = c => ROSE[Math.round(c / 45) % 8];
function lireGPX(txt) {
  const x = new DOMParser().parseFromString(txt, 'text/xml'); if (x.querySelector('parsererror')) throw new Error('illisible');
  const pts = [...x.getElementsByTagNameNS('*', 'trkpt')].map(e => { const g = k => e.getElementsByTagNameNS('*', k)[0]?.textContent, el = parseFloat(g('ele')), s = parseFloat(g('speed')); return [Date.parse(g('time')), +e.getAttribute('lat'), +e.getAttribute('lon'), isFinite(el) ? el : null, null, isFinite(s) ? s : null]; }).filter(q => isFinite(q[0]) && isFinite(q[1]) && isFinite(q[2])).sort((a, b) => a[0] - b[0]);
  if (pts.length < 10) throw new Error('vide'); return { nom: x.getElementsByTagNameNS('*', 'name')[0]?.textContent?.trim().slice(0, 80) || '', pts };
}
const ech = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ecrireGPX = (nom, pts) => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Ski Pyrénées" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${ech(nom)}</name><trkseg>\n${pts.map(q => `<trkpt lat="${q[1].toFixed(6)}" lon="${q[2].toFixed(6)}">${q[3] != null ? `<ele>${q[3].toFixed(1)}</ele>` : ''}<time>${new Date(q[0]).toISOString()}</time></trkpt>`).join('\n')}\n</trkseg></trk></gpx>\n`;
if (typeof module !== 'undefined') module.exports = { analyser, noter, resumeJour, neigeCm, jourPlus, distance, Chute, cap, versOu };
