// Liaison du groupe. Chaque skieur publie un seul petit état (position, compteurs, derniers messages), chiffré
// avec une clé tirée du code du groupe, sur des relais MQTT publics. Le relais ne voit que du texte chiffré.
const RELAIS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', nouveauCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => ALPHA[b & 31]).join('');
const nettoyerCode = c => String(c).toUpperCase().replace(/[^A-Z2-9]/g, '');
const u8 = s => new TextEncoder().encode(s), colle = (...a) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of a) { r.set(x, o); o += x.length; } return r; };
const chaine = s => { const b = u8(s); return colle([b.length >> 8, b.length & 255], b); };
const trame = (type, corps) => { const l = []; let n = corps.length; do { let b = n % 128; n = n / 128 | 0; l.push(n ? b | 128 : b); } while (n); return colle([type], l, corps); };
class Mqtt { // client MQTT 3.1.1 réduit au nécessaire : connexion, abonnement, publication sans accusé
  constructor(url, sujet, recu, etat) { Object.assign(this, { url, sujet, recu, etat, vivant: true, pret: false, essai: 0 }); this.ouvrir(); }
  ouvrir() {
    if (!this.vivant) return; let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { return this.plusTard(); } w.binaryType = 'arraybuffer'; let buf = new Uint8Array(0);
    w.onopen = () => w.send(trame(0x10, colle(chaine('MQTT'), [4, 2, 0, 60], chaine('ski' + nouveauCode()))));
    w.onmessage = e => { buf = colle(buf, new Uint8Array(e.data)); for (;;) { let n = 0, m = 1, i = 1, b; do { if (i >= buf.length || i > 4) return; b = buf[i++]; n += (b & 127) * m; m *= 128; } while (b & 128); if (buf.length < i + n) return; this.lire(buf[0], buf.slice(i, i + n)); buf = buf.slice(i + n); } };
    w.onclose = () => { clearInterval(this.ping); const p = this.pret; this.pret = false; if (p) this.etat(); this.plusTard(); }; w.onerror = () => { };
  }
  plusTard() { if (this.vivant) this.minuterie = setTimeout(() => this.ouvrir(), Math.min(60000, 2000 * 2 ** this.essai++)); }
  lire(t, c) {
    if (t >> 4 === 2) { if (c[1]) return this.w.close(); this.essai = 0; this.pret = true; this.w.send(trame(0x82, colle([0, 1], chaine(this.sujet + '/+'), [0]))); this.ping = setInterval(() => this.w.readyState === 1 && this.w.send(new Uint8Array([0xC0, 0])), 30000); this.etat(); }
    else if (t >> 4 === 3) { const l = c[0] << 8 | c[1], q = t >> 1 & 3; this.recu(new TextDecoder().decode(c.slice(2, 2 + l)).split('/').pop(), c.slice(2 + l + (q ? 2 : 0))); }
  }
  publier(id, corps, garde = true) { if (this.pret && this.w.readyState === 1) this.w.send(trame(garde ? 0x31 : 0x30, colle(chaine(this.sujet + '/' + id), corps))); }
  fermer() { this.vivant = false; clearTimeout(this.minuterie); clearInterval(this.ping); try { this.w.close(); } catch { } }
}
class Groupe {
  constructor(code, id, recu, etat, signal) { Object.assign(this, { code, id, recu, etat, signal, liens: [], fini: false, vus: new Set() }); this.pret = this.demarrer(); }
  async demarrer() {
    const k = await crypto.subtle.importKey('raw', u8(this.code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: u8('ski-pyrenees-groupe'), iterations: 200000 }, k, 384));
    this.cle = await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']); this.sujet = 'skipyr/' + [...b.slice(32)].map(x => x.toString(16).padStart(2, '0')).join(''); if (this.fini) return;
    let urls = RELAIS; try { urls = JSON.parse(localStorage.getItem('ski.relais')) || RELAIS; } catch { } this.liens = urls.map(u => new Mqtt(u, this.sujet, (id, c) => this.entrant(id, c), () => { if (this.dernier) this.envoyerBrut(this.dernier); this.etat(this.relies()); }));
  }
  relies() { return this.liens.filter(l => l.pret).length; }
  async entrant(sujet, c) {
    const direct = sujet.endsWith('.s'), id = direct ? sujet.slice(0, -2) : sujet; if (id === this.id || c.length > (direct ? 200000 : 8000)) return; if (!c.length) return direct || this.recu(id, null);
    let o; try { o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: c.slice(0, 12), additionalData: u8(sujet) }, this.cle, c.slice(12)))); } catch { return; }
    if (!direct) return this.recu(id, o); if (!o || typeof o.k !== 'string' || this.vus.has(o.k) || !(Math.abs(Date.now() - o.t) < 300000)) return; this.vus.add(o.k); if (this.vus.size > 2000) this.vus.delete(this.vus.values().next().value); this.signal(id, o);
  }
  async chiffrer(sujet, o) { const iv = crypto.getRandomValues(new Uint8Array(12)); return colle(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: u8(sujet) }, this.cle, u8(JSON.stringify(o))))); }
  // message direct, non conservé par le relais (appels, vocaux) ; k évite de le traiter deux fois quand deux relais le livrent
  async envoyerSignal(o) { await this.pret; const s = this.id + '.s', c = await this.chiffrer(s, { ...o, k: nouveauCode(), t: Date.now() }); this.liens.forEach(l => l.publier(s, c, false)); return this.relies() > 0; }
  envoyerBrut(c) { this.liens.forEach(l => l.publier(this.id, c)); }
  async envoyer(o) { await this.pret; const c = await this.chiffrer(this.id, o); if (this.fini) return; this.dernier = c; this.envoyerBrut(this.dernier); }
  quitter() { this.fini = true; this.envoyerBrut(new Uint8Array(0)); setTimeout(() => this.liens.forEach(l => l.fermer()), 400); }
}
