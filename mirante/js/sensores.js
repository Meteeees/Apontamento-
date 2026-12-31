/* Gravidade, giro e direção do celular. Tudo em graus.
   pitch: para onde a lente aponta (0 = horizonte, + = para cima, -90 = chão) · roll: quanto está tombado (+ = horário) · quarto: 0 em pé, 1 deitado para a direita, 3 deitado para a esquerda, 2 de cabeça para baixo
   giro: velocidade de tremida em graus por segundo · yaw: direção da lente na horizontal, só para comparar uma com a outra */
const G = 180 / Math.PI;

/** De um vetor "para cima" nas coordenadas da tela para pitch, tombo e quarto de volta. */
export function atitude(x, y, z, frontal = false, antes = 0) {
  const n = Math.hypot(x, y, z) || 1; x /= n; y /= n; z /= n; const pitch = Math.asin(Math.max(-1, Math.min(1, frontal ? z : -z))) * G;
  if (Math.hypot(x, y) < 0.36) return { pitch, roll: 0, quarto: antes, deitado: true }; // olhando para o chão ou para o teto: não existe lado de cima
  const t = Math.atan2(-x, y) * G; let q = antes; const d = a => { a = ((a + 180) % 360 + 360) % 360 - 180; return a; }; if (Math.abs(d(t - antes * 90)) > 57) q = ((Math.round(t / 90) % 4) + 4) % 4;
  return { pitch, roll: d(t - q * 90), quarto: q, deitado: false };
}
/** Direção horizontal da lente a partir de alpha, beta e gamma do evento deviceorientation. */
export function rumo(alpha, beta, gamma, frontal = false) {
  const a = alpha / G, b = beta / G, c = gamma / G, s = frontal ? 1 : -1; // terceira coluna de Rz(a)·Rx(b)·Ry(c)
  const x = Math.cos(a) * Math.sin(c) + Math.sin(a) * Math.sin(b) * Math.cos(c), y = Math.sin(a) * Math.sin(c) - Math.cos(a) * Math.sin(b) * Math.cos(c);
  return Math.atan2(s * x, s * y) * G;
}
export const volta = a => ((a + 180) % 360 + 360) % 360 - 180;

export class Sensores {
  constructor() { Object.assign(this, { pitch: 0, roll: 0, quarto: 0, giro: 0, yaw: 0, tem: false, temYaw: false, deitado: false, frontal: false, u: [0, 1, 0] }); this.t = 0; this.tOri = -1e9; }
  /** Recebe o vetor "para cima" do aparelho e corrige se a tela estiver virada. */
  receber(x, y, z, tau) {
    const ang = globalThis.screen?.orientation?.angle || 0; if (ang === 90) [x, y] = [-y, x]; else if (ang === 270) [x, y] = [y, -x]; else if (ang === 180) [x, y] = [-x, -y];
    const n = Math.hypot(x, y, z) || 1, t = performance.now(), dt = Math.min(0.2, (t - this.t) / 1000 || 0.016), k = this.tem ? 1 - Math.exp(-dt / tau) : 1; this.t = t; const p = [x / n, y / n, z / n]; this.u = this.u.map((v, i) => v + (p[i] - v) * k);
    Object.assign(this, atitude(...this.u, this.frontal, this.quarto)); this.tem = true;
  }
  ligar() {
    if (this.ligado) return; this.ligado = true; let tg = 0;
    addEventListener('devicemotion', this.mov = e => {
      const r = e.rotationRate, t = performance.now(), w = r && r.alpha != null ? Math.hypot(r.alpha, r.beta, r.gamma) : 0; this.giro += (w - this.giro) * (1 - Math.exp(-Math.min(0.2, (t - tg) / 1000) / 0.18)); tg = t;
      const a = e.accelerationIncludingGravity; if (a && a.x != null && t - this.tOri > 500) this.receber(a.x, a.y, a.z, 0.13); // só gravidade: mais lento, para não confundir passo com inclinação
    });
    addEventListener('deviceorientation', this.ori = e => {
      if (e.beta == null || e.gamma == null) return; this.tOri = performance.now(); const b = e.beta / G, c = e.gamma / G; this.receber(-Math.cos(b) * Math.sin(c), Math.sin(b), Math.cos(b) * Math.cos(c), 0.05);
      if (e.alpha != null) { this.yaw = rumo(e.alpha, e.beta, e.gamma, this.frontal); this.temYaw = true; }
    });
  }
  desligar() { removeEventListener('devicemotion', this.mov); removeEventListener('deviceorientation', this.ori); this.ligado = false; }
}

/** Altura do sol em graus, só com relógio e uma posição (se não houver, usa um palpite pelo fuso). */
export function alturaSol(data = new Date(), lat = -8, lon = -data.getTimezoneOffset() / 4) {
  const d = (data - Date.UTC(2000, 0, 1, 12)) / 864e5, g = (357.529 + 0.98560028 * d) / G, q = 280.459 + 0.98564736 * d, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) / G, e = 23.439 / G;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ar = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) * G, gm = (18.697374558 + 24.06570982441908 * d) % 24, h = (gm * 15 + lon - ar) / G, f = lat / G;
  return Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)) * G;
}
/** Horário da luz dourada de hoje (sol entre -4 e 8 graus). Devolve [[início, fim], ...] em Date. */
export function luzDourada(dia = new Date(), lat, lon) {
  const r = [], d = new Date(dia); d.setHours(0, 0, 0, 0); let a = null; const dentro = h => h > -4 && h < 8;
  for (let m = 0; m <= 1440; m += 2) { const t = new Date(+d + m * 6e4), ok = dentro(lat == null ? alturaSol(t) : alturaSol(t, lat, lon)); if (ok && !a) a = t; if (!ok && a) { r.push([a, t]); a = null; } } return r;
}
