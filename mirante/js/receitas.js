/* O que a câmera escolhe sozinha: para cada situação, lente, filme, exposição, jeito de captar e ajuste de luz.
   Funções puras. */
import { LENTE, CORPO, lentePerto } from './objetos.js';
import { FILME } from './filmes.js';

const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

/* esc: quanto pode aproximar (1 = 27 mm) · filmes: do mais indicado ao mais ousado · fundo: desfoque atrás · ev: exposição na captura */
const CENAS = {
  retrato: { esc: [1.45, 2.6], filmes: ['caju', 'algodao', 'nanquim', 'instante'], fundo: 0.45, clareza: -0.06, modo: 'rajada' },
  selfie: { esc: [1, 1.5], filmes: ['algodao', 'caju', 'novela', 'carvao'], fundo: 0.3, clareza: -0.08, modo: 'rajada' },
  corpo: { esc: [1, 2.2], filmes: ['caju', 'pitanga', 'maresia', 'carvao'], fundo: 0.3, modo: 'rajada' },
  grupo: { esc: [1, 1.9], filmes: ['pitanga', 'domingo', 'verao', 'carvao'], fundo: 0, modo: 'rajada' },
  cenario: { esc: [1, 1.4], filmes: ['maresia', 'sertao', 'garoa', 'temporal'], clareza: 0.1, modo: 'rajada' },
  pet: { esc: [1, 2.6], filmes: ['domingo', 'caju', 'carvao', 'verao'], fundo: 0, clareza: 0.06, modo: 'rajada' },
  comida: { esc: [1.1, 2.2], filmes: ['dende', 'algodao', 'domingo', 'kombi'], ev: 0.3, clareza: 0.08, sombras: 0.12 },
  detalhe: { esc: [1, 2.6], filmes: ['tropical', 'algodao', 'nanquim', 'instante'], clareza: 0.1 },
  mar: { esc: [1, 1.5], filmes: ['maresia', 'verao', 'temporal', 'instante'], ev: -0.2, clareza: 0.14 },
  paisagem: { esc: [1, 1.5], filmes: ['sertao', 'tropical', 'temporal', 'maresia'], ev: -0.2, clareza: 0.18 },
  por_do_sol: { esc: [1, 1.9], filmes: ['ipe', 'verao', 'sertao', 'carvao'], ev: -0.8, clareza: 0.08 },
  predio: { esc: [1, 1.6], filmes: ['azulejo', 'temporal', 'garoa', 'sertao'], clareza: 0.18 },
  interior: { esc: [1, 1.3], filmes: ['domingo', 'algodao', 'cinema', 'nanquim'], sombras: 0.18, clareza: 0.06 },
  veiculo: { esc: [1, 2.2], filmes: ['pitanga', 'kombi', 'carvao', 'cinema'], clareza: 0.14 },
  show: { esc: [1, 2.2], filmes: ['cinema', 'neon', 'jabuticaba', 'carvao'], ev: -0.4, modo: 'pilha' },
  padrao: { esc: [1, 2], filmes: ['azulejo', 'nanquim', 'sertao', 'tropical'], clareza: 0.16 },
  documento: { esc: [1, 1.8], filmes: ['limpo', 'nanquim'], ev: 0.3, clareza: 0.2 },
  objeto: { esc: [1, 2.6], filmes: ['domingo', 'algodao', 'cinema', 'nanquim'], clareza: 0.05 }
};
export const GENTE = new Set(['retrato', 'selfie', 'corpo', 'grupo', 'cenario']);

/** Decide tudo o que está no automático. pref: {corpo, lente, filme} com 'auto' ou um nome. */
export function receita(cena, pref = {}, extra = {}) {
  const b = CENAS[cena?.tipo] || CENAS.objeto, luz = cena?.luz || { tipo: 'boa' }, corpo = CORPO[pref.corpo] || CORPO.mirante, gente = GENTE.has(cena?.tipo), papel = cena?.tipo === 'documento';
  let filmes = [...b.filmes], modo = b.modo || 'cheia', ev = b.ev || 0, sombras = b.sombras || 0, nevoa = 0;
  const frente = f => { filmes = [f, ...filmes.filter(x => x !== f)].slice(0, 4); };
  if (luz.tipo === 'noite' && !papel) { filmes = gente ? ['cinema', 'luar', 'neon', 'carvao'] : cena.tipo === 'comida' ? ['dende', 'cinema', 'luar', 'carvao'] : ['cinema', 'neon', 'luar', 'carvao']; modo = 'pilha'; ev = Math.min(ev, 0); }
  else if (luz.tipo === 'contraluz' && cena.tipo !== 'por_do_sol') { modo = 'pilha'; ev = -0.7; sombras = 0.5; if (luz.dourada) { frente('ipe'); nevoa = 0.25; } }
  else if (luz.dourada && !papel) frente(gente || cena.tipo === 'pet' ? 'ipe' : cena.tipo === 'mar' ? 'verao' : 'ipe');
  else if (luz.tipo === 'fraca' && !papel && !['comida', 'detalhe'].includes(cena.tipo)) { if (cena.tipo === 'show' || cena.tipo === 'predio') frente('cinema'); modo = modo === 'cheia' ? 'pilha' : modo; }
  const ceu = extra.ceu; if (ceu && ceu.frac > 0.15 && ceu.colorido < 0.22 && (extra.cor ?? 1) < 0.3 && luz.tipo === 'boa' && ['predio', 'paisagem', 'cenario', 'veiculo'].includes(cena?.tipo)) frente('garoa'); // dia cinza
  if (corpo.filme) frente(corpo.filme);
  const L = LENTE[pref.lente] || LENTE.auto, fixa = L.id !== 'auto', esc = fixa ? [Math.max(1, L.mm / 27), Math.max(1, L.mm / 27)] : [...b.esc];
  if (L.uw) esc[0] = esc[1] = 1; if (corpo.modo === 'pano') { esc[0] = 1; esc[1] = Math.min(esc[1], 1.4); }
  if (modo === 'pilha' && !fixa) esc[1] = Math.max(esc[0], Math.min(esc[1], 2)); // com pouca luz, aproximar demais mostra o ruído
  const filme = FILME[pref.filme] ? pref.filme : filmes[0];
  const fx = { ...(L.fx || {}) }; if (nevoa && !fx.nevoa) fx.nevoa = nevoa; fx.vinheta = (fx.vinheta || 0) + (corpo.vinheta || 0);
  if (['quatro', 'dupla'].includes(corpo.modo)) modo = 'cheia'; if (corpo.modo === 'quatro') modo = 'quatro'; if (corpo.flash && !fixa) modo = modo === 'pilha' ? 'cheia' : modo;
  return { filme, filmes, lente: L.id, esc, modo, ev, fx, fundo: gente ? (fixa ? L.fundo || 0 : (b.fundo || 0) * (luz.tipo === 'noite' ? 0.6 : 1)) : 0, grao: ['noite', 'fraca'].includes(luz.tipo) ? 0.35 : 0.65, base: { sombras, clareza: b.clarezaFixa ?? b.clareza ?? 0 } };
}
export const nomeLente = (rec, escala) => rec.lente === 'auto' ? lentePerto(27 * escala) : LENTE[rec.lente];

/** Ajuste de luz e cor antes do filme, medido no próprio recorte (RGBA pequeno, em pé). */
export function ajusteAuto(px, cena, base = {}) {
  const n = px.length / 4, Y = new Float32Array(n), LN = i => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; let lg = 0; const m6 = [0, 0, 0];
  for (let i = 0, j = 0; i < n; i++, j += 4) { const r = LN(px[j]), g = LN(px[j + 1]), b = LN(px[j + 2]), y = 0.2126 * r + 0.7152 * g + 0.0722 * b; Y[i] = y; lg += Math.log2(y + 0.002); const mx = Math.max(px[j], px[j + 1], px[j + 2]); if (mx < 250) { m6[0] += r ** 5; m6[1] += g ** 5; m6[2] += b ** 5; } }
  const s = Float32Array.from(Y).sort(), p = q => s[Math.min(n - 1, (q * n) | 0)], geo = 2 ** (lg / n), t = cena?.tipo, luz = cena?.luz?.tipo || 'boa', noite = luz === 'noite', sol = t === 'por_do_sol', contra = luz === 'contraluz' && !sol;
  const preto = lim(p(0.004) * 0.8, 0, noite ? 0.012 : 0.03) * (t === 'selfie' || t === 'retrato' ? 0.7 : 1);
  const topo = Math.max(0.05, p(0.995) - preto), alvo = noite ? 0.055 : sol ? 0.11 : t === 'documento' ? 0.42 : t === 'comida' ? 0.2 : 0.165;
  let ev = lim(Math.log2(alvo / geo) * (noite ? 0.4 : 0.42), -0.5, noite ? 0.9 : 1); if (sol) ev = lim(ev, -0.4, 0.25);
  let est = 0; for (const y of Y) if (y > 0.93) est++; est /= n; // branco já estourado não volta: escurecer só deixa cinza
  if (ev < 0) ev = Math.max(ev * 0.4, est > 0.02 ? -0.06 : -0.22);
  const branco = Math.log2(0.95 / topo); // quanto falta para o branco
  ev = Math.min(ev + lim(branco, 0, 1) * 0.35, Math.max(0, branco) + (contra ? 0.9 : 0.38)); if (t === 'documento') ev = Math.max(ev, lim(branco, 0, 1.2));
  const escuro = lim((0.055 - p(0.12) * 2 ** ev) / 0.055), claro = lim((p(0.93) * 2 ** ev - 0.55) / 0.4);
  const sombras = lim((base.sombras || 0) + escuro * (noite ? 0.12 : sol ? 0.1 : 0.26) + (contra ? 0.12 : 0), 0, 0.72), realces = lim((contra ? 0.35 : 0.08) + claro * 0.32, 0, 0.6) * (1 - 0.75 * lim(est / 0.06));
  const ig = m6.map(x => (x / n + 1e-9) ** 0.2), md = (ig[0] + ig[1] + ig[2]) / 3, k = sol || noite || cena?.luz?.dourada || t === 'show' ? 0.06 : t === 'comida' ? 0.4 : t === 'documento' ? 0.8 : 0.22;
  const wb = ig.map(x => lim((md / x) ** k, 0.86, 1.16)), w = 0.2126 * wb[0] + 0.7152 * wb[1] + 0.0722 * wb[2];
  return { ev, preto, sombras, realces, clareza: base.clareza || 0, wb: wb.map(x => x / w), sat: 1, contraste: 0 };
}
