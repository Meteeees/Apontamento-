/* O visor: desenha a câmera ao vivo já com filme e lente, desliza o recorte até o melhor quadro, mostra as guias e manda quadros para o olho.
   Duas posições convivem aqui: "em pé" (como o mundo está, é o que o olho recebe) e "tela" (como aparece no celular, que pode estar deitado). */
import { Revelador, matriz } from './revelar.js';
import { FILME } from './filmes.js';
import { CORPO, LENTE } from './objetos.js';
import { receita, ajusteAuto, nomeLente } from './receitas.js';
import { quadroCentral } from './enquadre.js';
import { alturaSol, volta } from './sensores.js';
import { emPe, pintar } from './captura.js';
import { vibra } from './pref.js';

const COR = { texto: '#f4ecdd', ouro: '#e3b75b', lilas: '#cda8de', certo: '#9dd6a3', sombra: 'rgba(17,12,22,.62)' };
const lim = (v, a, b) => v < a ? a : v > b ? b : v, G = 180 / Math.PI;

/** Retângulo do mundo em pé para a posição na tela, com o celular girado "quarto" quartos de volta. */
export const paraTela = (q, k) => k === 1 ? { x: q.y, y: 1 - q.x - q.w, w: q.h, h: q.w } : k === 2 ? { x: 1 - q.x - q.w, y: 1 - q.y - q.h, w: q.w, h: q.h } : k === 3 ? { x: 1 - q.y - q.h, y: q.x, w: q.h, h: q.w } : { x: q.x, y: q.y, w: q.w, h: q.h };
export const pontoTela = (x, y, k) => k === 1 ? [y, 1 - x] : k === 2 ? [1 - x, 1 - y] : k === 3 ? [1 - y, x] : [x, y];
export const pontoEmPe = (x, y, k) => k === 1 ? [1 - y, x] : k === 2 ? [1 - x, 1 - y] : k === 3 ? [y, 1 - x] : [x, y];

/** Mola sem balanço: chega em uns 300 ms. */
function mola(p, v, alvo, dt, w = 13) { for (const k in alvo) { const a = p[k] ?? alvo[k], u = v[k] || 0, d = a - alvo[k], e = Math.exp(-w * dt), t = (u + w * d) * dt; p[k] = alvo[k] + (d + t) * e; v[k] = (u - w * t) * e; } }

export class Visor {
  constructor({ video, tela, guias, cam, sens, olho, pref }) {
    Object.assign(this, { video, tela, guias, cam, sens, olho, pref, zoom: null, vivo: false, visao: null, rec: receita(null, pref), aoVer: () => {}, aoErrar: () => {} });
    this.x = guias.getContext('2d'); this.caixa = { W: 0, H: 0 }; this.q = {}; this.vq = {}; this.jan = {}; this.vj = {}; this.escala = 1; this.lento = 0; this.tAn = 0; this.tLuz = 0; this.tRec = 0; this.t = 0; this.aj = {}; this.foco = null; this.alvo = null; this.quarto = 0; this.sobra = 0;
    new ResizeObserver(() => this.medir()).observe(tela.parentElement); this.medir(); this.sol(); olho.aoVer = m => this.receber(m);
  }
  sol() { const l = this.pref.lugar; this.solAgora = l ? alturaSol(new Date(), l.lat, l.lon) : alturaSol(); }
  medir() {
    const b = this.tela.parentElement.getBoundingClientRect(); if (!b.width || !b.height) return; this.caixa = { W: b.width, H: b.height }; const d = Math.min(2, devicePixelRatio || 1); this.guias.width = Math.round(b.width * d); this.guias.height = Math.round(b.height * d); this.gd = d;
    const p = Math.min(devicePixelRatio || 1, 900 / b.width) * this.escala; this.W = Math.round(b.width * p / 2) * 2; this.H = Math.round(b.height * p / 2) * 2;
  }

  // ---------- proporções ----------
  get corpo() { return CORPO[this.pref.corpo] || CORPO.mirante; }
  /** Largura/altura da foto no mundo em pé. */
  get razao() { const r = this.corpo.razao; return this.quarto % 2 && r <= 1 ? 1 / r : r; }
  get prop() { const v = this.video, r = (v.videoWidth || 3) / (v.videoHeight || 4); return this.quarto % 2 ? 1 / r : r; }
  get abertura() { const a = this.cam.abertura; return this.quarto % 2 ? { tanV: a.tanH, tanH: a.tanV } : a; }
  janelaAlvo() { const { W, H } = this.caixa, r = this.quarto % 2 ? 1 / this.razao : this.razao, m = 10, h = Math.min(H - 2 * m, (W - 2 * m) / r), w = h * r; return { x: (W - w) / 2 / W, y: (H - h) / 2 / H, w: w / W, h: h / H }; }
  escalas() { const r = this.zoom ? [this.zoom, this.zoom] : this.pref.enquadra ? this.rec.esc : [this.rec.esc[0], this.rec.esc[0]]; return r; }
  /** Recorte que vale agora, no mundo em pé. */
  get recorte() { const v = this.visao; return v && v.quarto === this.quarto && v.corpo === this.pref.corpo ? v.q : quadroCentral(this.prop, this.razao, this.escalas()[0]); }
  /** Milímetros equivalentes do recorte de agora. */
  get mm() { return Math.round((this.cam.uw ? 13 : 27) * (this.recorte.escala || 1) * (this.cam.frontal ? 25 / 27 : 1)); }
  get lente() { return this.cam.uw ? LENTE['13'] : nomeLente(this.rec, this.recorte.escala || 1); }

  // ---------- vida ----------
  comecar() { if (this.vivo) return; this.vivo = true; this.sol(); this.t = 0; try { this.R ||= new Revelador(this.tela); } catch (e) { this.vivo = false; this.aoErrar(e); return; } this.laco(); }
  parar() { this.vivo = false; }
  zerar(leve) { this.visao = null; this.alvo = null; this.tRec = 0; this.olho.zerar(leve); }
  /** Refaz a receita quando a pessoa troca câmera, lente ou filme. */
  refazer() { this.rec = receita(this.visao?.cena, this.pref, { ceu: this.visao?.ceu, cor: this.visao?.luz?.cor }); if (this.visao) this.visao.corpo = null; }
  laco() {
    if (!this.vivo) return; const v = this.video, f = () => { if (!this.vivo) return; try { this.passo(performance.now()); } catch (e) { console.warn('Mirante, visor:', e); } this.laco(); };
    if (v.requestVideoFrameCallback && !v.paused && v.readyState >= 2) { let foi = false; const uma = () => { if (!foi) { foi = true; clearTimeout(t); f(); } }, t = setTimeout(() => requestAnimationFrame(uma), 160); v.requestVideoFrameCallback(uma); } else setTimeout(() => requestAnimationFrame(f), 60);
  }
  passo(t) {
    const dt = this.t ? Math.min(0.1, (t - this.t) / 1000) : 0.03; this.t = t; const k = this.sens.tem ? this.sens.quarto : 0;
    if (k !== this.quarto) { this.quarto = k; this.zerar(true); this.aoGirar?.(k); }
    this.vigiarRitmo(dt); if (this.video.videoWidth && !this.congelado) this.pintar(t, dt); this.guiar(t, dt); this.mandar(t);
  }
  /** Se o celular não acompanha, desenha menor antes de engasgar. */
  vigiarRitmo(dt) { this.lento = this.lento * 0.97 + (dt > 0.055 ? 1 : 0) * 0.03; if (this.lento > 0.6 && this.escala > 0.45 && this.t - (this.tEsc || 0) > 4000) { this.escala *= 0.8; this.tEsc = this.t; this.lento = 0.2; this.medir(); } }

  pintar(t, dt) {
    const v = this.video, R = this.R, vw = v.videoWidth, vh = v.videoHeight; if (R.perdido || !this.caixa.W) return;
    const al = this.janelaAlvo(), kj = [al.x * this.caixa.W, al.y * this.caixa.H].map(Math.round).join(); if (kj !== this.kj) { this.kj = kj; const e = this.tela.parentElement.style, [a, b] = kj.split(','); e.setProperty('--jx', a + 'px'); e.setProperty('--jy', b + 'px'); } // as etiquetas moram dentro da janela
    mola(this.jan, this.vj, al, dt); mola(this.q, this.vq, paraTela(this.recorte, this.quarto), dt, 11);
    const J = this.jan, q = this.q, w = q.w / J.w, h = q.h / J.h, M = matriz({ q: { x: q.x - J.x * w, y: q.y - J.y * h, w, h }, espelho: this.cam.frontal });
    R.fonte(v, vw, vh, true); const rec = this.rec, filme = FILME[rec.filme];
    if (t - this.tLuz > 650) { this.tLuz = t; const Mj = matriz({ q, espelho: this.cam.frontal }), a = ajusteAuto(R.lerMini(Mj, 36, 48), this.visao?.cena, rec.base), b = this.ajAlvo; this.ajAlvo = a; if (!b) this.aj = { ...a }; }
    if (this.ajAlvo) { const e = 1 - Math.exp(-dt / 0.45), A = this.aj, B = this.ajAlvo; for (const i of ['ev', 'preto', 'sombras', 'realces', 'clareza']) A[i] = (A[i] ?? B[i]) + (B[i] - (A[i] ?? B[i])) * e; A.wb = (A.wb || B.wb).map((x, i) => x + (B.wb[i] - x) * e); }
    const leve = this.escala < 0.6; R.desenhar({ W: this.W, H: this.H, M, filme, forca: 1, aj: { ...this.aj, ev: (this.aj.ev || 0) + (this.sobra || 0), clareza: leve ? 0 : this.aj.clareza }, lente: rec.fx, grao: 0.75, semente: Math.random(), janela: J, luzes: 1 });
  }

  // ---------- olho ----------
  mandar(t) {
    this.olho.vigiar(); const o = this.olho; if (!o.modelos.size || o.ocupado || this.mudo || t - this.tAn < (this.parado > 6 ? 330 : 120) || !this.video.videoWidth) return; this.tAn = t;
    const k = this.quarto, fr = this.cam.frontal, b = emPe(this.video, fr ? -k : k, fr, 640).transferToImageBitmap(), s = this.sens, a = this.abertura, e = this.escalas();
    this.env = { yaw: s.yaw, pitch: s.pitch, quarto: k, corpo: this.pref.corpo, mini: this.guardaMini ? emPe(b, 0, false, 200) : null };
    o.quadro(b, { pitch: s.pitch, roll: s.roll, giro: s.giro, yaw: s.temYaw ? s.yaw : null, temSensor: s.tem, frontal: fr, tanV: a.tanV, tanH: a.tanH }, { razao: this.razao, escMin: e[0], escMax: e[1], fixo: !this.pref.enquadra, sol: this.solAgora });
  }
  receber(m) {
    const e = this.env || {}, t = performance.now(); if (e.quarto !== this.quarto || !this.vivo) return; Object.assign(m, { quarto: e.quarto, corpo: e.corpo, yaw: e.yaw, pitch: e.pitch, mini: e.mini });
    const a = this.visao, quieto = a && Math.abs(a.nota - m.nota) < 3 && a.cena.tipo === m.cena.tipo && this.sens.giro < 3; this.parado = quieto ? (this.parado || 0) + 1 : 0; this.visao = m;
    // a receita só troca se a situação nova insistir: filme que pisca cansa
    const chave = [m.cena.tipo, m.cena.luz.tipo, !!m.cena.luz.dourada].join(); if (chave !== this.ch) { this.ch = chave; this.tCh = t; } if (chave !== this.chRec && (!this.tRec || t - this.tCh > 900)) { this.chRec = chave; this.tRec = t; this.rec = receita(m.cena, this.pref, { ceu: m.ceu, cor: m.luz.cor }); this.brilho = t; }
    this.alvo = m.alvo ? { x: m.alvo.x, y: m.alvo.y, yaw: e.yaw, pitch: e.pitch } : null; if (!m.alvo) this.anel = null;
    const pronto = m.nota >= (this.pronto ? 78 : 80) && (!(m.dica?.ganho > (this.pronto ? 0.11 : 0.07)) || m.nota >= (this.pronto ? 85 : 87)) && !m.cena.fraca; /* com folga, para não piscar no limite */ if (pronto && !this.pronto && t - (this.tPronto || 0) > 3000) { vibra(18); this.tPronto = t; } this.pronto = pronto; if (pronto) this.tFirme ||= t; else this.tFirme = 0; this.aoVer(m, this.rec);
  }

  // ---------- guias ----------
  /** Da posição na imagem da tela (0..1) para pixels do visor. */
  px(sx, sy) { const { W, H } = this.caixa, J = this.jan, q = this.q; return [(J.x + (sx - q.x) / q.w * J.w) * W, (J.y + (sy - q.y) / q.h * J.h) * H]; }
  /** De um toque no visor para a posição no vídeo (0..1), sem espelho. */
  toque(X, Y) { const { W, H } = this.caixa, J = this.jan, q = this.q, x = q.x + (X / W - J.x) / J.w * q.w, y = q.y + (Y / H - J.y) / J.h * q.h; return { x: lim(this.cam.frontal ? 1 - x : x, 0, 1), y: lim(y, 0, 1) }; }

  guiar(t, dt) {
    const x = this.x, { W, H } = this.caixa, J = this.jan, d = this.gd; if (!W || !J.w) return; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); const X = J.x * W, Y = J.y * H, w = J.w * W, h = J.h * H;
    // cada linha leva um contorno escuro para aparecer sobre qualquer imagem
    const linha = (f, cor, l = 2) => { x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); f(); x.strokeStyle = COR.sombra; x.lineWidth = l + 2.5; x.stroke(); x.strokeStyle = cor; x.lineWidth = l; x.stroke(); };
    const canto = 20, cor = this.pronto ? COR.ouro : COR.texto;
    linha(() => { for (const [a, b, i, j] of [[X, Y, 1, 1], [X + w, Y, -1, 1], [X, Y + h, 1, -1], [X + w, Y + h, -1, -1]]) { x.moveTo(a + i * canto, b); x.lineTo(a, b); x.lineTo(a, b + j * canto); } }, cor, this.pronto ? 3.5 : 2);
    if (this.pref.grade) { x.globalAlpha = 0.5; linha(() => { for (const f of [1 / 3, 2 / 3]) { x.moveTo(X + w * f, Y + 4); x.lineTo(X + w * f, Y + h - 4); x.moveTo(X + 4, Y + h * f); x.lineTo(X + w - 4, Y + h * f); } }, COR.texto, 1); x.globalAlpha = 1; }
    if (this.fantasma) { x.globalAlpha = 0.38; x.drawImage(this.fantasma, X, Y, w, h); x.globalAlpha = 1; }
    if (this.corpo.id === 'cine' && this.quarto % 2 === 0) { x.setLineDash([5, 6]); x.globalAlpha = 0.7; linha(() => { for (const f of [0.13, 0.87]) { x.moveTo(X + 6, Y + h * f); x.lineTo(X + w - 6, Y + h * f); } }, COR.texto, 1.5); x.setLineDash([]); x.globalAlpha = 1; } // faixas que o Instagram cobre nos Stories
    const cx = X + w / 2, cy = Y + h / 2, s = this.sens;

    // tudo daqui para baixo acompanha o mundo, não a tela
    x.save(); x.translate(cx, cy); x.rotate(-this.quarto * Math.PI / 2); const uw = this.quarto % 2 ? h : w, uh = this.quarto % 2 ? w : h;
    if (s.tem && this.pref.nivel) {
      const mede = this.visao?.medidor, chao = s.pitch < -66;
      if (chao) { // de cima: duas cruzes que se encontram quando o celular está paralelo à mesa
        const [ux, uy] = s.u, k = 210, a = lim(ux * k, -90, 90), b = lim(-uy * k, -90, 90), ok = Math.hypot(ux, uy) < 0.035, cruz = (p, q, l) => { x.moveTo(p - l, q); x.lineTo(p + l, q); x.moveTo(p, q - l); x.lineTo(p, q + l); }; linha(() => cruz(0, 0, 11), ok ? COR.ouro : COR.texto); if (!ok) { x.rotate(this.quarto * Math.PI / 2); linha(() => cruz(a, b, 11), COR.lilas); x.rotate(-this.quarto * Math.PI / 2); } if (ok && !this.nivelado) vibra(8); this.nivelado = ok;
      } else if (Math.abs(s.pitch) < 62) {
        const ok = Math.abs(s.roll) < 1; if (ok) { if (!this.nivelado) { vibra(8); this.tNivel = t; } } else this.tNivel = 0; this.nivelado = ok;
        const some = this.alvo && Math.abs(s.roll) < 4 ? 0 : ok ? 1 - lim((t - this.tNivel - 1100) / 400, 0, 1) : lim((Math.abs(s.roll) - 1) * 2, 0.35, 1) * (Math.abs(s.roll) > 32 ? 0 : 1);
        if (some > 0) { x.globalAlpha = some; linha(() => { x.moveTo(-uw * 0.19, 0); x.lineTo(-uw * 0.13, 0); x.moveTo(uw * 0.13, 0); x.lineTo(uw * 0.19, 0); }, ok ? COR.ouro : COR.texto); x.rotate(-s.roll / G); linha(() => { x.moveTo(-uw * 0.105, 0); x.lineTo(uw * 0.105, 0); }, ok ? COR.ouro : COR.texto, 2.5); x.rotate(s.roll / G); x.globalAlpha = 1; }
      }
      if (mede) this.inclinometro(x, mede, s.pitch, uw, uh, linha);
    }
    x.restore();

    // alvo: o centro da foto que o fotógrafo faria; a mira é o centro do visor
    if (this.alvo && !this.semAlvo) {
      const a = this.alvo, ab = this.abertura, dy = s.temYaw && a.yaw != null ? volta(s.yaw - a.yaw) / G / (2 * ab.tanH) * (this.cam.frontal ? -1 : 1) : 0, dp = s.tem && a.pitch != null ? (s.pitch - a.pitch) / G / (2 * ab.tanV) : 0;
      const [p, q] = this.px(...pontoTela(a.x - dy, a.y + dp, this.quarto)), n = this.anel, e = n ? 1 - Math.exp(-dt / 0.09) : 1; this.anel = n ? [n[0] + (p - n[0]) * e, n[1] + (q - n[1]) * e] : [p, q]; const A = lim(this.anel[0], 26, W - 26), B = lim(this.anel[1], 26, H - 26), dist = Math.hypot(A - cx, B - cy), ok = dist < 13;
      if (ok && !this.encaixou) vibra(12); this.encaixou = ok; linha(() => { x.moveTo(cx - 8, cy); x.lineTo(cx + 8, cy); x.moveTo(cx, cy - 8); x.lineTo(cx, cy + 8); }, ok ? COR.ouro : COR.texto); linha(() => { x.moveTo(A + 19, B); x.arc(A, B, 19, 0, 7); }, ok ? COR.ouro : COR.lilas, 3);
      if (dist > 46) { const u = (A - cx) / dist, v = (B - cy) / dist; x.globalAlpha = 0.85; linha(() => { x.moveTo(cx + u * 15, cy + v * 15); x.lineTo(A - u * 26, B - v * 26); }, COR.lilas, 1.5); x.globalAlpha = 1; }
    } else this.encaixou = false;

    // foco e exposição
    const f = this.foco; if (f) { const i = t - f.t; if (i > 2600) this.foco = null; else { x.globalAlpha = lim((2600 - i) / 400, 0, 1); const r = 30 + 10 * Math.max(0, 1 - i / 180), lado = f.x > W - 80 ? -1 : 1, ex = f.x + lado * 52, al = 56, ev = this.pref.ev || 0; linha(() => { x.moveTo(f.x + r, f.y); x.arc(f.x, f.y, r, 0, 7); }, COR.ouro); linha(() => { x.moveTo(ex, f.y - al); x.lineTo(ex, f.y + al); x.moveTo(ex - 5, f.y); x.lineTo(ex + 5, f.y); }, COR.texto, 1.5); const by = f.y - ev / 2 * al; x.beginPath(); x.arc(ex, by, 7, 0, 7); x.fillStyle = COR.sombra; x.fill(); x.beginPath(); x.arc(ex, by, 5, 0, 7); x.fillStyle = COR.ouro; x.fill(); if (Math.abs(ev) > 0.04) this.texto(x, (ev > 0 ? '+' : '−') + Math.abs(ev).toFixed(1).replace('.', ','), ex + lado * 14, by, COR.texto, lado > 0 ? 'left' : 'right'); x.globalAlpha = 1; } }
  }
  texto(x, s, a, b, cor, al = 'left', t = 14) { x.font = `600 ${t}px Barlow, sans-serif`; x.textAlign = al; x.textBaseline = 'middle'; x.lineWidth = 4; x.strokeStyle = COR.sombra; x.lineJoin = 'round'; x.strokeText(s, a, b); x.fillStyle = cor; x.fillText(s, a, b); }
  /** Escala de inclinação na lateral: comida, prédio e papel têm ângulo certo. */
  inclinometro(x, m, p, uw, uh, linha) {
    const so = m.alvos.length === 1 && m.alvos[0] === 0, a0 = so ? -24 : -94, a1 = so ? 24 : 14, al = Math.min(uh * 0.46, 170), X = uw / 2 - 14, y = v => -((lim(v, a0, a1) - a0) / (a1 - a0) - 0.5) * al, perto = Math.min(...m.alvos.map(v => Math.abs(v - p))) < (so ? 2 : 6);
    linha(() => { x.moveTo(X, -al / 2); x.lineTo(X, al / 2); }, COR.texto, 1.5); const nome = v => so ? 'reto' : v < -80 ? 'de cima' : v < -30 ? '45°' : 'de frente';
    for (const v of m.alvos) { const ok = Math.abs(v - p) < (so ? 2 : 6); linha(() => { x.moveTo(X - 9, y(v)); x.lineTo(X + 5, y(v)); }, COR.ouro, 3.5); this.texto(x, nome(v), X - 16, y(v), ok ? COR.ouro : COR.texto, 'right'); }
    const Y = y(p); x.beginPath(); x.moveTo(X + 1, Y); x.lineTo(X + 11, Y - 7); x.lineTo(X + 11, Y + 7); x.closePath(); x.fillStyle = perto ? COR.ouro : COR.lilas; x.fill(); x.strokeStyle = COR.sombra; x.lineWidth = 1; x.stroke();
  }

  /** Miniatura do que está no visor agora, com filme, para mostrar no mapa de ângulos. */
  retrato(larg = 150) { const J = this.jan, c = document.createElement('canvas'), w = Math.round(larg), h = Math.round(larg * (J.h * this.H) / (J.w * this.W)); c.width = w; c.height = h; const m = this.visao; if (!m?.mini) return null; const x = c.getContext('2d'), q = m.q; c.height = Math.round(w / this.razao); pintar(x, m.mini, matriz({ q }), 0, 0, c.width, c.height); return c; }
}
