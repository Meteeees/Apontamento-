/* Sons gerados no próprio aparelho (nenhum arquivo de áudio) e o "manter vivo":
   um áudio quase mudo em loop, iniciado com um toque, que impede o navegador de
   congelar a página enquanto o celular fica parado à noite. Na hora do alarme o
   mesmo elemento troca para o som do alarme, sem precisar de outro toque. */

const TAXA = 22050;

function wav(amostras) {
  const n = amostras.length, buf = new ArrayBuffer(44 + n * 2), d = new DataView(buf);
  const txt = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  txt(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); txt(8, 'WAVE'); txt(12, 'fmt ');
  d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, TAXA, true); d.setUint32(28, TAXA * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
  txt(36, 'data'); d.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, amostras[i])) * 32767, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

function gerar(seg, f) {
  const a = new Float32Array(Math.round(seg * TAXA));
  let fase = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / TAXA, [freq, vol] = f(t);
    fase += 2 * Math.PI * freq / TAXA;
    a[i] = vol * (Math.sin(fase) > 0 ? 0.55 : -0.55) * 0.6 + vol * Math.sin(fase) * 0.4; // meio quadrada: corta o sono
  }
  return a;
}

export const SONS = {
  bipe: { nome: 'Bipe clássico', f: () => gerar(1.6, t => { const k = t % 0.4; return [t < 0.8 ? 1760 : 1320, k < 0.2 ? 0.9 : 0]; }) },
  sirene: { nome: 'Sirene', f: () => gerar(2, t => [700 + 600 * Math.abs(Math.sin(Math.PI * t / 2 * 2)), 0.85]) },
  galope: { nome: 'Galope rápido', f: () => gerar(1.2, t => { const k = t % 0.15; return [k < 0.07 ? 2093 : 1568, (t % 0.6) < 0.45 ? 0.9 : 0]; }) },
  crescente: { nome: 'Escada crescente', f: () => gerar(2.4, t => { const n = Math.floor(t / 0.15); return [523 * Math.pow(2, (n % 8) / 6), (t % 0.15) < 0.11 ? 0.85 : 0]; }) }
};

const urls = {};
const urlSom = id => urls[id] || (urls[id] = wav((SONS[id] || SONS.bipe).f()));
let urlMudo = null;
const mudo = () => urlMudo || (urlMudo = wav(Float32Array.from({ length: TAXA }, () => (Math.random() - 0.5) * 0.0004)));

const el = new Audio();
el.loop = true;
el.preload = 'auto';
let modo = 'parado', rampa = null;

/** Precisa ser chamado dentro de um toque do usuário. */
export async function manterVivo(titulo = 'Despertador armado') {
  clearInterval(rampa);
  el.src = mudo(); el.volume = 1; modo = 'vivo';
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: titulo, artist: 'Despertador de Flexões' });
  await el.play();
}

/** Toca o alarme. Sobe o volume aos poucos até o máximo em ~20 s. */
export async function tocar(id) {
  clearInterval(rampa);
  el.src = urlSom(id); modo = 'alarme';
  let v = 0.35; el.volume = v;
  rampa = setInterval(() => { v = Math.min(1, v + 0.05); el.volume = v; if (v >= 1) clearInterval(rampa); }, 1000);
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Hora de acordar! Faça as flexões', artist: 'Despertador de Flexões' });
  await el.play();
}

export function volume(v) { clearInterval(rampa); el.volume = v; }
export function parar() { clearInterval(rampa); el.pause(); el.removeAttribute('src'); el.load(); modo = 'parado'; }
export const estado = () => modo;
export const tocando = () => !el.paused;

/** Prévia curta de um som (num toque). */
export async function previa(id) {
  const a = new Audio(urlSom(id)); a.volume = 0.6;
  await a.play();
  setTimeout(() => a.pause(), 2500);
}

// Bipe curto de "contou uma flexão"
let ctx = null;
export function bipeRep(final = false) {
  try {
    ctx = ctx || new AudioContext();
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.value = final ? 1046 : 880;
    g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + (final ? 0.6 : 0.15));
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.6);
  } catch { /* sem áudio */ }
}
