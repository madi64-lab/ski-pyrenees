// Notifications d'appel et de message, appli fermée. Chaque téléphone donne à son groupe, dans son état chiffré,
// de quoi le prévenir : son adresse de notification et la clé qui signe. L'appelant chiffre et signe lui-même (RFC 8291 et 8292),
// le relais (dossier notifs/) ne fait que transmettre. Adresse vide : les notifications sont masquées dans l'appli.
const RELAIS_NOTIFS = 'https://ski-pyrenees-notifs.skipyr64.workers.dev/';
const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); }, b64u = b => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), de64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const EC = { name: 'ECDH', namedCurve: 'P-256' }, EDS = { name: 'ECDSA', namedCurve: 'P-256' };
const Notifs = {
  adresse() { try { return localStorage.getItem('ski.notifs') || RELAIS_NOTIFS; } catch { return RELAIS_NOTIFS; } },
  possible() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
  // fiche de contact partagée avec le groupe : e adresse, p et a clés du téléphone, v et d clés de signature
  valide(n) { const c = (s, l) => typeof s === 'string' && s.length <= l && /^[\w-]+$/.test(s); return n && typeof n.e === 'string' && n.e.length < 900 && /^https:\/\//.test(n.e) && c(n.p, 90) && c(n.a, 30) && c(n.v, 90) && c(n.d, 50) ? { e: n.e, p: n.p, a: n.a, v: n.v, d: n.d } : null; },
  async abonner(ancienne) {
    const reg = await navigator.serviceWorker.ready, s0 = await reg.pushManager.getSubscription(); if (s0 && ancienne && s0.endpoint === ancienne.e) return ancienne; if (s0) await s0.unsubscribe();
    const k = await crypto.subtle.generateKey(EDS, true, ['sign', 'verify']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)), d = (await crypto.subtle.exportKey('jwk', k.privateKey)).d, s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pub }); return { e: s.endpoint, p: b64u(s.getKey('p256dh')), a: b64u(s.getKey('auth')), v: b64u(pub), d };
  },
  async desabonner() { try { const reg = await navigator.serviceWorker.getRegistration(); await (await reg?.pushManager?.getSubscription())?.unsubscribe(); } catch { } },
  async signer(n) {
    const v = de64(n.v), cle = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64u(v.slice(1, 33)), y: b64u(v.slice(33)), d: n.d }, EDS, false, ['sign']), j = o => b64u(u8(JSON.stringify(o)));
    const t = j({ typ: 'JWT', alg: 'ES256' }) + '.' + j({ aud: new URL(n.e).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://madi64-lab.github.io/ski-pyrenees/' }); return `vapid t=${t}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cle, u8(t)))}, k=${n.v}`;
  },
  async chiffrer(n, texte) {
    const ua = de64(n.p), k = await crypto.subtle.generateKey(EC, true, ['deriveBits']), moi = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)), sel = crypto.getRandomValues(new Uint8Array(16));
    const ecdh = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, []) }, k.privateKey, 256), tirer = async (ikm, salt, info, l) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), l * 8));
    const ikm = await tirer(ecdh, de64(n.a), colle(u8('WebPush: info\0'), ua, moi), 32), cek = await tirer(ikm, sel, u8('Content-Encoding: aes128gcm\0'), 16), iv = await tirer(ikm, sel, u8('Content-Encoding: nonce\0'), 12);
    return colle(sel, [0, 0, 16, 0, 65], moi, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), colle(u8(texte), [2]))));
  },
  // o : { t titre, x texte, g étiquette qui remplace la notification précédente, c appel concerné }
  async prevenir(n, o, ttl) { if (!this.adresse()) return false; try { return (await fetch(this.adresse(), { method: 'POST', body: JSON.stringify({ vers: n.e, auth: await this.signer(n), corps: b64(await this.chiffrer(n, JSON.stringify(o))), ttl, sujet: o.g }) })).ok; } catch { return false; } },
  async effacer() { try { const reg = await navigator.serviceWorker?.getRegistration(); (await reg?.getNotifications?.() || []).forEach(x => x.close()); } catch { } }
};
