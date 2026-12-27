// Appels audio du groupe : liaison directe entre téléphones (WebRTC), mise en relation par le relais chiffré.
// Sur certains réseaux mobiles la liaison directe est impossible sans serveur TURN : en ajouter un ici si besoin.
const GLACE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
class Telephone {
  // envoyer(objet) diffuse un signal au groupe ; change() est appelé à chaque changement d'état
  constructor(moi, envoyer, change) { Object.assign(this, { moi, envoyer, change, etat: 'libre', pairs: new Map(), micro: null, muet: false, note: '', passes: new Set() }); }
  async prendreMicro() { this.micro = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  async appeler(cible) { if (this.etat !== 'libre') return; this.commencer(nouveauCode(), cible, this.moi); if (!await this.entrer()) return; this.sonner(this.appel, 0); this.minuterie = setTimeout(() => { if (!this.lies()) this.finir(this.absent?.(cible) || 'Pas de réponse.'); }, 60000); }
  // La sonnerie est répétée : quelqu'un qui ouvre l'appli depuis la notification la reçoit encore. prevenir(cible, appel, coup) envoie une notification par coup de sonnerie (coup -1 : appel manqué).
  sonner(ap, n) { if (this.appel !== ap || this.cible && this.lies() || n > 14) return; this.sonnee = true; this.envoyer({ type: 'sonne', appel: ap, a: this.cible }); if (n < 12) this.prevenir?.(this.cible, ap, n); this.relance = setTimeout(() => this.sonner(ap, n + 1), 4000); }
  commencer(appel, cible, de) { Object.assign(this, { appel, cible, de, note: '', muet: false, debut: 0, duo: !!cible, vus: false, sonnee: false, refuse: false, voient: new Set() }); }
  async entrer() {
    const ap = this.appel; this.etat = 'encours'; this.change(); try { await this.prendreMicro(); } catch { this.finir('Micro refusé. Autorise-le pour ce site dans les réglages du navigateur.', true); return false; }
    if (this.appel !== ap || this.etat !== 'encours') { this.couperMicro(); return false; } this.annoncer(); this.rappel = setInterval(() => this.annoncer(), 4000); return true;
  }
  annoncer() { if (this.lies() && Date.now() - this.debut > 20000 && ![...this.pairs.values()].some(p => !p.lie)) return; this.envoyer({ type: 'la', appel: this.appel }); }
  async decrocher() { if (this.etat !== 'sonne') return; clearTimeout(this.minuterie); await this.entrer(); }
  refuser() { if (this.etat !== 'sonne') return; this.envoyer({ type: 'refus', appel: this.appel, a: this.de }); this.finir('', true); }
  raccrocher() { this.finir(''); }
  couperMicro() { this.micro?.getTracks().forEach(t => t.stop()); this.micro = null; }
  finir(note, muet) { if (this.etat === 'libre') return; if (this.etat === 'encours' && !muet || this.pairs.size) this.envoyer({ type: 'fin', appel: this.appel }); if (this.sonnee && !this.vus && !this.refuse) this.prevenir?.(this.cible, this.appel, -1); this.passes.add(this.appel); clearInterval(this.rappel); clearTimeout(this.minuterie); clearTimeout(this.relance); for (const id of [...this.pairs.keys()]) this.fermer(id); this.couperMicro(); this.etat = 'libre'; this.appel = null; this.note = note || ''; this.change(); }
  basculerMuet() { this.muet = !this.muet; this.micro?.getAudioTracks().forEach(t => t.enabled = !this.muet); this.change(); }
  lies() { return [...this.pairs.values()].filter(p => p.lie).length; }
  fermer(id) { const p = this.pairs.get(id); if (!p) return; this.pairs.delete(id); clearTimeout(p.garde); p.pc.onconnectionstatechange = null; p.pc.close(); p.son.srcObject = null; p.son.remove(); }
  pair(id, n) {
    this.fermer(id); const pc = new RTCPeerConnection({ iceServers: GLACE }), son = document.createElement('audio'), p = { pc, son, n, lie: false, ne: Date.now() }; son.autoplay = true; son.setAttribute('playsinline', ''); document.body.append(son); this.pairs.set(id, p);
    this.micro.getTracks().forEach(t => pc.addTrack(t, this.micro)); pc.ontrack = e => { son.srcObject = e.streams[0]; son.play().catch(() => { }); };
    pc.onconnectionstatechange = () => { if (this.pairs.get(id) !== p) return; if (pc.connectionState === 'connected') { p.lie = true; this.vus = true; this.note = ''; clearTimeout(this.minuterie); clearTimeout(p.garde); this.debut ||= Date.now(); } else if (pc.connectionState === 'disconnected') p.lie = false; else if (pc.connectionState === 'failed') { p.lie = false; this.fermer(id); this.echec(); } this.change(); };
    p.garde = setTimeout(() => { if (!p.lie && this.pairs.get(id) === p) { this.fermer(id); this.echec(); this.change(); } }, 20000); return p;
  }
  echec() { this.note = 'Liaison directe difficile sur ce réseau. Essaie un vocal ou l’appel téléphonique.'; }
  async pret(pc) { if (pc.iceGatheringState !== 'complete') await new Promise(ok => { const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); }); return pc.localDescription.sdp; }
  async offrir(id) { const v = this.pairs.get(id); if (v && (v.lie || Date.now() - v.ne < 9000)) return; const p = this.pair(id, nouveauCode()), ap = this.appel; await p.pc.setLocalDescription(await p.pc.createOffer()); const sdp = await this.pret(p.pc); if (this.appel === ap && this.pairs.get(id) === p) this.envoyer({ type: 'offre', appel: ap, a: id, n: p.n, sdp }); }
  async signal(de, s) {
    if (typeof s.appel !== 'string' || s.a && s.a !== this.moi) return;
    if (s.type === 'sonne') { if (this.passes.has(s.appel)) return; const vu = () => { if (document.visibilityState === 'visible') this.envoyer({ type: 'vu', appel: s.appel, a: de }); }; if (this.etat !== 'libre') { if (this.etat === 'sonne' && s.appel === this.appel) vu(); if (s.a && s.appel !== this.appel) this.envoyer({ type: 'refus', appel: s.appel, a: de, occupe: true }); return; } this.commencer(s.appel, s.a ? de : null, de); this.duo = !!s.a; this.etat = 'sonne'; this.minuterie = setTimeout(() => { if (this.etat === 'sonne') this.finir('Appel manqué.', true); }, 60000); vu(); return this.change(); }
    if (s.appel !== this.appel) return;
    if (s.type === 'vu') return void this.voient.add(de); // son appli est ouverte et sonne : plus besoin de notifications
    if (s.type === 'fin') { if (this.etat === 'sonne') { if (de === this.de) this.finir('Appel manqué.', true); return; } this.fermer(de); if (this.duo || this.vus && !this.pairs.size) this.finir('Appel terminé.', true); else this.change(); return; }
    if (s.type === 'refus') { if (this.duo) this.refuse = true, this.finir(s.occupe ? 'Déjà en appel.' : 'Appel refusé.', true); return; }
    if (this.etat !== 'encours' || !this.micro) return;
    // un seul des deux propose la liaison : celui dont l'identifiant est le plus petit
    if (s.type === 'la') { if (this.moi < de) this.offrir(de).catch(() => this.fermer(de)); else if (!s.rep && !this.pairs.get(de)?.lie) this.envoyer({ type: 'la', appel: this.appel, a: de, rep: true }); }
    else if (s.type === 'offre' && typeof s.sdp === 'string') { const p = this.pair(de, s.n), ap = this.appel; try { await p.pc.setRemoteDescription({ type: 'offer', sdp: s.sdp }); await p.pc.setLocalDescription(await p.pc.createAnswer()); const sdp = await this.pret(p.pc); if (this.appel === ap && this.pairs.get(de) === p) this.envoyer({ type: 'reponse', appel: ap, a: de, n: s.n, sdp }); } catch { if (this.pairs.get(de) === p) this.fermer(de); } }
    else if (s.type === 'reponse' && typeof s.sdp === 'string') { const p = this.pairs.get(de); if (p && p.n === s.n && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: s.sdp }).catch(() => this.fermer(de)); }
  }
}
// Vocaux : 20 s au plus, voix compressée, transmis chiffrés par le relais
const VOCAL_MAX = 20000, FORMATS = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
class Vocal {
  async commencer(fini) {
    const flux = this.flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }), f = FORMATS.find(x => MediaRecorder.isTypeSupported(x)), m = this.m = new MediaRecorder(flux, { ...(f ? { mimeType: f } : {}), audioBitsPerSecond: 20000 }), bouts = [], t0 = Date.now(); this.jeter = false;
    m.ondataavailable = e => bouts.push(e.data); m.onstop = async () => { clearTimeout(this.t); flux.getTracks().forEach(t => t.stop()); this.m = null; const b = new Blob(bouts, { type: m.mimeType }), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); fini(this.jeter ? null : { d: Math.round((Date.now() - t0) / 1000), f: m.mimeType, b: btoa(s) }); }; m.start(); this.t = setTimeout(() => this.arreter(), VOCAL_MAX);
  }
  arreter(jeter) { if (this.m?.state === 'recording') { this.jeter = !!jeter; this.m.stop(); } }
}
