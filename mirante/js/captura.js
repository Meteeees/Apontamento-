/* O clique. Escolhe como captar (foto cheia, melhor de alguns quadros, foto cheia somada a uma pilha de quadros, quatro momentos), confere o que saiu e monta a ficha da foto. */
import { comum, conferir, janela, paraJpeg } from './camera.js';
import { Pilha } from './empilhar.js';
import { limpar, bate } from './limpar.js';
import { matriz, encaixar, aplica } from './revelar.js';
import { quadroCentral } from './enquadre.js';
import { GENTE, receita } from './receitas.js';
import { CORPO, LENTE } from './objetos.js';
import { medirLuz } from './laboratorio.js';
import { notaDe } from './fotografo.js';

const dorme = ms => new Promise(o => setTimeout(o, ms));
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
let pilha = null, tirando = 0;

/** Desenha num canvas a imagem de origem já em pé (e espelhada, se for o caso), na largura pedida. */
export function emPe(img, rot, espelho, lado = 640) {
  const w0 = img.videoWidth || img.width, h0 = img.videoHeight || img.height, [w1, h1] = rot % 2 ? [h0, w0] : [w0, h0], k = lado / Math.max(w1, h1), W = Math.round(w1 * k), H = Math.round(h1 * k);
  const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'medium'; pintar(x, img, matriz({ rot, espelho }), 0, 0, W, H); return c;
}
/** Pinta no retângulo (X, Y, W, H) o pedaço da imagem que a matriz aponta. Só para matrizes sem perspectiva. */
export function pintar(x, img, M, X, Y, W, H) {
  const sw = img.videoWidth || img.width, sh = img.videoHeight || img.height, a = M[0] * sw / W, b = M[1] * sw / H, e = M[2] * sw, c = M[3] * sh / W, d = M[4] * sh / H, f = M[5] * sh, det = a * d - b * c;
  x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.transform(d / det, -c / det, -b / det, a / det, X + (b * f - d * e) / det, Y + (c * e - a * f) / det); x.drawImage(img, 0, 0); x.restore();
}
/** Recorte medido no vídeo, levado para uma foto com outra proporção (o vídeo 16:9 corta os lados da foto 4:3). */
export function converter(q, pv, pf) {
  if (Math.abs(pv - pf) < 0.01) return q; const V = comum(pv, pf), F = comum(pf, pv), s = { ...q, x: F.x + (q.x - V.x) / V.w * F.w, y: F.y + (q.y - V.y) / V.h * F.h, w: q.w / V.w * F.w, h: q.h / V.h * F.h }, k = Math.max(1, s.w, s.h);
  if (k > 1) { s.x += s.w * (1 - 1 / k) / 2; s.y += s.h * (1 - 1 / k) / 2; s.w /= k; s.h /= k; } s.x = lim(s.x, 0, 1 - s.w); s.y = lim(s.y, 0, 1 - s.h); return s;
}
/** Retângulo medido na posição do vídeo, levado para a imagem em pé. */
function girarRet(r, rot, espelho) { const M = matriz({ rot, espelho }), d = M[0] * M[4] - M[1] * M[3], volta = (x, y) => [(M[4] * (x - M[2]) - M[1] * (y - M[5])) / d, (M[0] * (y - M[5]) - M[3] * (x - M[2])) / d], a = volta(r.x, r.y), b = volta(r.x + r.w, r.y + r.h); return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) }; }
/** Recorte q, medido dentro do pedaço r da foto. */
function dentro(q, r) { const s = { ...q, x: r.x + q.x * r.w, y: r.y + q.y * r.h, w: Math.min(1, q.w * r.w), h: Math.min(1, q.h * r.h) }; s.x = lim(s.x, 0, 1 - s.w); s.y = lim(s.y, 0, 1 - s.h); return s; }
/** Máscara feita na imagem em pé, devolvida para a posição do arquivo de origem. */
export function girarMascara(m, rot, espelho) {
  const { w, h, a } = m, r = ((rot % 4) + 4) % 4, W = r % 2 ? h : w, H = r % 2 ? w : h, o = new Uint8Array(w * h), M = matriz({ rot: r, espelho });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [u, v] = aplica(M, (x + 0.5) / w, (y + 0.5) / h), i = Math.min(H - 1, v * H | 0) * W + Math.min(W - 1, u * W | 0); o[i] = lim(a[y * w + x] * 255, 0, 255); } return { w: W, h: H, a: o };
}

function proximoQuadro(v) { return new Promise(o => { let f = false; const t = setTimeout(() => { if (!f) { f = true; o(); } }, 220); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => { if (!f) { f = true; clearTimeout(t); o(); } }); else requestAnimationFrame(() => { if (!f) { f = true; clearTimeout(t); o(); } }); }); }

const placa = () => pilha && !pilha.gl.isContextLost() ? pilha : pilha = new Pilha();
/** Soma quadros do vídeo, começando pelo mais nítido dos três primeiros. Devolve a pilha ou null se a mão mexeu demais. */
async function empilhar(cam, passo, n = 12, prazo = 1900) {
  const v = cam.v, W = v.videoWidth, H = v.videoHeight, p = placa(), t0 = performance.now(), ini = []; p.n = 0; p.ref = null; let perdidos = 0, i = 0;
  const abre = () => { const k = p.melhor(ini, W, H); ini.unshift(...ini.splice(k, 1)); for (const b of ini) { if (!p.somar(b, W, H)) perdidos++; b.close(); } ini.length = 0; };
  for (; i < n && performance.now() - t0 < prazo; i++) { await proximoQuadro(v); if (i < 3) { ini.push(await createImageBitmap(v)); if (i === 2) abre(); } else if (!p.somar(v, W, H) && ++perdidos > 4) break; passo?.((i + 1) / n); }
  if (ini.length) abre(); return p.n >= 3 ? p : null;
}
/** Foto de um canvas da placa de vídeo: lê o desenho antes que ele seja limpo. */
const deTela = async t => { const [bitmap, blob] = await Promise.all([createImageBitmap(t), paraJpeg(t, 0.95)]); return { bitmap, blob }; };
/** O mesmo para a foto que saiu da limpeza, conferida com a que entrou. */
const deLimpa = async L => { const t = await deTela(L.tela), ok = bate(t.bitmap, L.mapa); delete L.tela; delete L.mapa; if (!ok) { t.bitmap.close(); throw new Error('a placa devolveu outra imagem'); } return t; };
/** Quanto clarear: a noite continua noite, o contraluz abre a sombra. */
const ganhoDe = (luz, c) => luz === 'contraluz' ? lim(0.17 / c, 1, 1.9) : lim(0.085 / c, 1, 2.6);
export const claridade = t => { const c = new OffscreenCanvas(48, 48), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(t, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let s = 0; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const v = d[i + k] / 255; s += [0.2126, 0.7152, 0.0722][k] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); } return s / 2304 + 1e-4; };
/** Exposição longa para quando está tão escuro que o automático já chegou no fim (tempo e ISO no máximo) e a imagem continua escura. t: tempo do automático em ms, L: claridade média do visor.
    Com mais luz que isso não compensa: o tremido da mão come o ganho. */
export function longaPara(t, L, cap, gente, ev = 0) {
  if (!(t >= 28) || L > 0.05) return null; const ms = Math.min(gente ? 66.7 : 100, cap.exposureTime.max / 10), alvo = 0.085 * 2 ** ev / Math.max(L, 0.001); if (Math.min(alvo, ms / t) < 1.45) return null; // múltiplos de 1/120 s: a lâmpada não risca a foto
  return { ms, iso: Math.round(lim(cap.iso.max * t / ms * alvo, cap.iso.min, cap.iso.max)) };
}
/** Espera o vídeo mostrar a exposição nova e parar de mudar. Devolve a claridade, ou 0 se não aconteceu. */
async function assentar(cam, chegou, limite) { const t0 = performance.now(); let L = 0, a = 0; while (performance.now() - t0 < limite) { await proximoQuadro(cam.v); L = claridade(cam.v); if (chegou(L) && Math.abs(L / a - 1) < 0.08) return L; a = L; } return 0; }
/** Põe a exposição longa. Devolve {ms, iso, de, para}, ou null se ela não serve aqui: aí o automático já voltou. */
async function alongar(cam, visor, gente) {
  const L0 = claridade(visor), m = L0 <= 0.05 && cam.podeManual && !(cam.folga && performance.now() - cam.folga < 9e4) ? longaPara(await cam.tempoAgora() || await cam.ritmo(), L0, cam.cap, gente, cam.evAgora || 0) : null; if (!m) return null;
  const L = await cam.manual(m.ms, m.iso) ? await assentar(cam, x => x > L0 * 1.25, 1900) : 0; if (L && L < 0.15) return { ...m, de: +L0.toFixed(4), para: +L.toFixed(4) };
  if (L) cam.folga = performance.now(); else cam.recusas = (cam.recusas || 0) + 1; // clareou demais: o automático tinha folga e escolheu o escuro para não estourar as luzes
  await cam.automatica(); await assentar(cam, x => Math.abs(x / L0 - 1) < 0.3, 1000); return null;
}
/** A noite e o contraluz: soma o vídeo do instante do toque, tira a foto cheia e junta as duas. Devolve {blob, bitmap, origem, conf, jan, n} ou null. */
export async function somada({ cam, olho, visao, passo, aoCaptar, aoEscuro }, visor, nota) {
  const luz = visao?.cena?.luz?.tipo, gente = GENTE.has(visao?.cena?.tipo), t0 = performance.now(), cru = { rot: 0, espelho: false, claridade: 1 }; let p = null, r = null, longa = null;
  try {
    if (luz !== 'contraluz') try { longa = await alongar(cam, visor, gente); } catch (e) { console.warn('Mirante, exposição longa:', e); nota.falha = e.message; } if (longa) { nota.longa = longa; aoEscuro?.(); }
    try { p = await empilhar(cam, k => passo?.(k * 0.7), longa ? (gente ? 6 : 8) : gente ? 8 : 12, longa ? 1300 : gente ? 1100 : 1900); } catch (e) { console.warn('Mirante, pilha:', e); } nota.pilha = p ? p.n : 0; nota.msPilha = Math.round(performance.now() - t0);
    if (longa) await cam.manual(longa.ms, longa.iso); // de novo: um quadro atrasado do automático pode ter trocado o tempo que o Chrome guarda para a foto
    try { r = await cam.foto({ teto: 4200 }); } catch (e) { console.warn('Mirante, foto da noite:', e); } nota.exif = r?.exif;
  } finally { if (longa) await cam.automatica(); }
  passo?.(1); aoCaptar?.(); nota.msFoto = Math.round(performance.now() - t0) - nota.msPilha;
  if (r?.origem === 'foto') {
    const conf = conferir(r.bitmap, visor), jan = conf.duvida ? null : janela(r.bitmap, visor, conf); let usa = conf.claridade > 0.42; nota.conf = { rot: conf.rot, esp: conf.espelho, r: +conf.r.toFixed(2), luz: +conf.claridade.toFixed(2) }; if (jan && !jan.igual) nota.janela = +jan.w.toFixed(3); if (!usa) nota.trocou = 'escura';
    if (usa && p && gente && olho?.modelos.has('malha')) try { // piscou na foto e não na pilha
      const [a, z] = await olho.escolher([emPe(r.bitmap, conf.rot, conf.espelho, 640), emPe(p.fechar({ nitidez: 0 }), 0, false, 640)].map(c => c.transferToImageBitmap()), visao?.sujeito?.foco); if (a.olhos < 0.55 && z.olhos > a.olhos + 0.2) { usa = false; nota.trocou = 'olhos'; }
    } catch (e) { console.warn('Mirante, olhos:', e); }
    if (usa) try {
      const pv = visor.width / visor.height, mini = jan && p ? new OffscreenCanvas(...(pv < 1 ? [Math.round(1440 * pv), 1440] : [1440, Math.round(1440 / pv)])) : null; if (mini) { const x = mini.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'medium'; pintar(x, r.bitmap, matriz({ q: jan, rot: conf.rot, espelho: conf.espelho }), 0, 0, mini.width, mini.height); }
      const L = limpar(p || placa(), r.bitmap, { pilha: !!mini, conf, jan, mini, ganho: ganhoDe(luz, claridade(r.bitmap)) });
      if (L && p && L.nitida != null && L.nitida < 0.62) { nota.trocou = 'tremida'; nota.nitida = L.nitida; } // a mão tremeu na foto: fica só a pilha
      else if (L) { const t = await deLimpa(L); nota.limpeza = L; r.bitmap.close(); return { ...t, origem: 'soma', conf, jan, n: (p?.n || 0) + 1 }; }
    } catch (e) { console.warn('Mirante, limpeza:', e); nota.falha = e.message; }
    if (!p) return { ...r, conf, jan, n: 1 };
  }
  r?.bitmap.close(); if (!p) return null; const t = await deTela(p.fechar({ ganho: ganhoDe(luz, p.claridade()), nitidez: 0.3 })); return { ...t, origem: 'pilha', conf: cru, jan: null, n: p.n };
}

/** Faz a foto. ctx: {cam, sens, rec, visao, olho, pref, q, corpo, passo, aoCaptar, aoEscuro} · Devolve {f, blob, bitmap}. */
export async function fotografar(ctx) { tirando++; try { return await tirar(ctx); } finally { tirando--; } }
async function tirar(ctx) {
  const { cam, sens, rec, visao, olho, pref, passo } = ctx, corpo = CORPO[pref.corpo] || CORPO.mirante, v = cam.v, frontal = cam.frontal, solta = frontal && pref.espelho === false; // selfie sai como no visor (espelhada), salvo se a pessoa pedir o contrário
  const s = { pitch: sens.pitch, roll: sens.roll, quarto: sens.quarto, tem: sens.tem, giro: sens.giro }, pv = s.quarto % 2 ? v.videoHeight / v.videoWidth : v.videoWidth / v.videoHeight, q0 = ctx.q || quadroCentral(pv, corpo.razao, 1), quando = Date.now(), volta = frontal ? -s.quarto : s.quarto, deitada = pv > 1;
  let modo = rec.modo; if (rec.ev < -0.25 && modo !== 'quatro') { const antes = cam.evAgora || 0, agora = await cam.ev((pref.ev || 0) + rec.ev); if (Math.abs(agora - antes) > 0.2) await dorme(400); } // segura o céu antes de estourar
  const visor = emPe(v, 0, false, 480); let blob, bitmap, origem, conf = { rot: 0, espelho: false, claridade: 1 }, jan = null, n = 1, nota = {};
  if (modo === 'pilha') { const r = ctx.flash ? null : await somada(ctx, visor, nota); if (r) ({ blob, bitmap, origem, conf, jan, n } = r); else modo = GENTE.has(visao?.cena?.tipo) ? 'rajada' : 'cheia'; } // com flash a luz é outra: não há o que somar
  if (modo === 'quatro') {
    const qs = []; for (let i = 0; i < 4; i++) { if (i) await dorme(260); qs.push(await cam.quadro()); passo?.((i + 1) / 4); if (!i) ctx.aoCaptar?.(); }
    const [w, h] = deitada ? [1440, 1080] : [1080, 1440], c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high'; const M = matriz({ q: solta ? { ...q0, x: 1 - q0.x - q0.w } : q0, rot: volta, espelho: frontal && !solta });
    qs.forEach((b, i) => { pintar(x, b, M, (i % 2) * w, (i >> 1) * h, w, h); b.close(); }); blob = await paraJpeg(c, 0.94); bitmap = await createImageBitmap(c); return { f: ficha({ pronta: true }), blob, bitmap };
  }
  if (modo === 'cheia' || modo === 'rajada') {
    const zero = modo === 'rajada' ? await cam.quadro().catch(() => null) : null; const r = await cam.foto({ flash: ctx.flash }); ctx.aoCaptar?.(); ({ blob, bitmap, origem } = r);
    if (origem === 'foto') { conf = conferir(bitmap, visor); jan = conf.duvida ? null : janela(bitmap, visor, conf); if (jan && !jan.igual) nota.janela = +jan.w.toFixed(3); } nota.conf = { rot: conf.rot, esp: conf.espelho, r: +conf.r?.toFixed(2), luz: +conf.claridade.toFixed(2) };
    if (zero && origem === 'foto' && olho?.modelos.has('malha')) { // olho fechado ou tremida: tenta salvar com os quadros do vídeo
      try {
        const mini = b => emPe(b, 0, false, 640).transferToImageBitmap(), [a, z] = await olho.escolher([emPe(bitmap, conf.rot, conf.espelho, 640).transferToImageBitmap(), mini(zero)], visao?.sujeito?.foco); nota.rajada = [a, z].map(o => +o.pontos.toFixed(2));
        if ((a.olhos < 0.55 || a.foco < z.foco * 0.45) && !conf.duvida) {
          const mais = [zero]; if (z.olhos < 0.55) for (let i = 0; i < 5; i++) { await dorme(110); mais.push(await cam.quadro()); }
          const r2 = mais.length > 1 ? await olho.escolher(mais.map(mini), visao?.sujeito?.foco) : [z], i = r2.reduce((m, o, k) => o.pontos > r2[m].pontos ? k : m, 0);
          if (r2[i].olhos > a.olhos + 0.2 || r2[i].foco > a.foco * 2) { bitmap.close(); bitmap = mais[i]; blob = await paraJpeg(bitmap, 0.95); origem = 'video'; conf = { rot: 0, espelho: false, claridade: 1 }; jan = null; nota.trocou = r2[i].olhos > a.olhos + 0.2 ? 'olhos' : 'tremida'; n = mais.length; mais.forEach((b, k) => k !== i && b.close()); } else mais.forEach(b => b !== zero && b.close());
        }
      } catch (e) { console.warn('Mirante, rajada:', e); }
    }
    if (origem === 'foto' && !ctx.flash && conf.claridade < 0.42 && zero) { bitmap.close(); bitmap = zero; blob = await paraJpeg(zero, 0.95); origem = 'video'; conf = { rot: 0, espelho: false, claridade: 1 }; jan = null; nota.trocou = 'escura'; } else if (zero && zero !== bitmap) zero.close();
  }
  if ((cam.evAgora || 0) !== (pref.ev || 0)) cam.ev(pref.ev || 0);
  return { f: ficha({}), blob, bitmap };

  function ficha({ pronta }) {
    const espelho = pronta ? false : conf.espelho !== frontal, rot = pronta ? 0 : (((conf.rot + (conf.espelho ? -volta : volta)) % 4) + 4) % 4, ow = bitmap.width, oh = bitmap.height, pf = rot % 2 ? oh / ow : ow / oh, ab = cam.abertura, l = Math.max(ab.tanV, ab.tanH), c = l * Math.min(ow, oh) / Math.max(ow, oh);
    const f = { id: quando, quando, ow, oh, rot, espelho, tanV: pf <= 1 ? l : c, tanH: pf <= 1 ? c : l, giro: 0, queda: 0, corpo: corpo.id, lente: rec.lente, escala: q0.escala || 1, uw: cam.uw, frontal, filme: rec.filme, filmes: rec.filmes, forca: 1, fx: rec.fx, fundo: 0, base: rec.base, data: !!corpo.data, vaza: corpo.vaza ? +(corpo.vaza * (0.4 + 0.6 * Math.random())).toFixed(2) : 0, semente: Math.random(), modo, origem, n, capta: nota, sens: s.tem ? { pitch: +s.pitch.toFixed(1), roll: +s.roll.toFixed(1), quarto: s.quarto } : null, cena: visao?.cena || null, nota: visao?.nota ?? null, partes: visao?.partes || null };
    let q = pronta ? { x: 0, y: 0, w: 1, h: 1 } : jan && !jan.igual ? dentro(q0, girarRet(jan, volta, frontal)) : converter(q0, pv, pf); if (!pronta) endireitar(f, s, visao); f.q = f.giro || f.queda ? encaixar({ q, giro: f.giro, queda: f.queda, tanV: f.tanV, tanH: f.tanH }) : { x: q.x, y: q.y, w: q.w, h: q.h }; if (pronta) f.pronta = true; else if (solta) { f.espelho = !f.espelho; f.giro = -f.giro; f.q.x = 1 - f.q.x - f.q.w; } return f;
  }
}
/** Quanto endireitar: tomba até 7 graus pelo sensor; em prédio e interior, também tira a fuga das paredes. */
export function endireitar(f, s, v) {
  const t = v?.cena?.tipo; f.giro = 0; f.queda = 0; if (t === 'padrao') return;
  if (s?.tem && Math.abs(s.pitch) < 55) { if (Math.abs(s.roll) > 0.35 && Math.abs(s.roll) <= 7) f.giro = +s.roll.toFixed(2); if (['predio', 'interior', 'documento'].includes(t) && Math.abs(s.pitch) > 1.2 && Math.abs(s.pitch) <= 15) f.queda = +(s.pitch * 0.92).toFixed(2); }
  else if (!s?.tem && v) { const h = v.horizonte, p = v.prumo; if (h?.forca > 0.75 && Math.abs(h.ang) >= 1 && Math.abs(h.ang) <= 6 && ['mar', 'paisagem', 'por_do_sol'].includes(t)) f.giro = -h.ang; else if (p?.forca > 0.6 && Math.abs(p.ang) >= 1 && Math.abs(p.ang) <= 5 && ['predio', 'interior'].includes(t)) f.giro = -p.ang; }
}

/** Foto cheia com ruído visível (sombra, lugar fechado): limpa sozinha, sem pilha. Devolve {blob, bitmap} ou null se ela já é limpa. */
export async function limparSe(f, bitmap) {
  while (tirando) await dorme(150); // a placa de vídeo está com a foto que está sendo tirada
  if (f.origem !== 'foto' || f.capta?.limpeza || f.pronta || f.ow * f.oh > 17e6) return null; const L = limpar(placa(), bitmap, { minimo: 1.6, forca: 0.8, nitidez: 0.3 }); if (!L) return null; f.capta = { ...f.capta, limpeza: { ruido: L.ruido, ms: L.ms, fez: !!L.tela } }; return L.tela ? deLimpa(L) : null;
}
/** Depois do clique, com calma: olha a foto cheia, acerta o recorte, mede a luz e separa a pessoa do fundo. */
export async function acabar(f, bitmap, olho, { pref = {}, op = {}, importada = false } = {}) {
  let r = null; const L = LENTE[f.lente] || LENTE.auto, corpo = CORPO[f.corpo] || CORPO.mirante;
  if (olho && !f.pronta) try {
    const mini = emPe(bitmap, f.rot, f.espelho, 640).transferToImageBitmap(), prop = mini.width / mini.height;
    r = await olho.foto(mini, { pitch: f.sens?.pitch || 0, roll: f.sens?.roll || 0, giro: 0, temSensor: !!f.sens, frontal: f.frontal, tanV: f.tanV, tanH: f.tanH }, { razao: f.razao || corpo.razao, escMin: 1, escMax: 2.6, sol: null, ...op });
    if (importada) { const rec = receita(r.cena, pref, { ceu: r.ceu, cor: r.luz.cor }); Object.assign(f, { filme: rec.filme, filmes: rec.filmes, fx: rec.fx, base: rec.base, fundo: 0 }); endireitar(f, null, r); f.q = f.giro ? encaixar({ q: r.q, giro: f.giro, tanV: f.tanV, tanH: f.tanH }) : { x: r.q.x, y: r.q.y, w: r.q.w, h: r.q.h }; f.escala = r.q.escala; }
    else if (!op.fixo && !f.queda) { // a pessoa pode ter andado entre o visor e o clique
      const a = f.q, b = r.q, iw = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), ih = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), iou = iw * ih / (a.w * a.h + b.w * b.h - iw * ih); if (iou > 0.45 && r.cena.tipo === f.cena?.tipo) { f.q = f.giro ? encaixar({ q: b, giro: f.giro, tanV: f.tanV, tanH: f.tanH }) : { x: b.x, y: b.y, w: b.w, h: b.h }; f.escala = b.escala; }
    }
    f.cena = importada || !f.cena?.luz ? r.cena : { ...r.cena, luz: f.cena.luz }; f.nota = r.nota; f.partes = r.partes; f.critica = r.critica;
  } catch (e) { console.warn('Mirante, análise da foto:', e); }
  const rec = receita(f.cena, { ...pref, filme: f.filme, lente: f.lente, corpo: f.corpo }, {}); f.quanto = L.id === 'auto' ? rec.fundo : L.fundo || 0; f.graoA = f.graoX = rec.grao; // desfoque e grão sugeridos
  if (olho && f.cena && GENTE.has(f.cena.tipo) && !f.pronta) try {
    const m = await recortarPessoa(olho, bitmap, f), s = m.area; f.corte = +m.duvida.toFixed(3);
    if (s > 0.02 && s < 0.92) { f.masc = girarMascara(m, f.rot, f.espelho); if (m.duvida > CORTE_RUIM) f.quanto = 0; if (f.cena.tipo !== 'grupo' && f.cena.tipo !== 'cenario') f.fundo = f.quanto; const b = r?.sujeito?.box; f.pe = f.cena.tipo === 'corpo' && b ? lim((b.y + b.h - f.q.y) / f.q.h, 0, 1) : 1; }
  } catch (e) { console.warn('Mirante, máscara:', e); }
  if (f.partes && f.fundo > 0.2 && f.partes.fundo != null) { f.partes.fundo = lim(f.partes.fundo + f.fundo * 0.5, 0, 1); f.nota = notaDe(f.partes, f.cena.tipo); } // o fundo saiu desfocado: já não atrapalha tanto
  f.aj = await medirLuz(f, f.base, bitmap); return f;
}

const CORTE_RUIM = 0.5; // acima disso o modelo não sabe onde a pessoa acaba: melhor não desfocar sozinho
/** Recorte da pessoa na imagem em pé: uma passada no quadro inteiro e outra só em volta dela, onde cada pixel do modelo vale mais. duvida: parte da borda em que o modelo não se decidiu. */
async function recortarPessoa(olho, bitmap, f) {
  const [ew, eh] = f.rot % 2 ? [f.oh, f.ow] : [f.ow, f.oh], k = 1024 / Math.max(ew, eh), w = Math.round(ew * k), h = Math.round(eh * k), a = new Float32Array(w * h);
  const cola = (m, r, pena) => { for (let y = Math.max(0, Math.ceil(r.y * h)); y < Math.min(h, (r.y + r.h) * h); y++) { const v0 = ((y + 0.5) / h - r.y) / r.h, v = lim(v0 * m.h - 0.5, 0, m.h - 1.001), j = v | 0, q = v - j; for (let x = Math.max(0, Math.ceil(r.x * w)); x < Math.min(w, (r.x + r.w) * w); x++) { const u0 = ((x + 0.5) / w - r.x) / r.w, u = lim(u0 * m.w - 0.5, 0, m.w - 1.001), i = u | 0, p = u - i, t = j * m.w + i, z = (m.a[t] * (1 - p) + m.a[t + 1] * p) * (1 - q) + (m.a[t + m.w] * (1 - p) + m.a[t + m.w + 1] * p) * q; if (!pena) a[y * w + x] = z; else { const b = Math.min(r.x > 0.001 ? u0 : 1, r.x + r.w < 0.999 ? 1 - u0 : 1, r.y > 0.001 ? v0 : 1, r.y + r.h < 0.999 ? 1 - v0 : 1), g = lim(b / 0.08, 0, 1); a[y * w + x] += (z - a[y * w + x]) * g; } } } };
  const g = await olho.mascara(emPe(bitmap, f.rot, f.espelho, 512).transferToImageBitmap()); cola(g, { x: 0, y: 0, w: 1, h: 1 }, false);
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (let y = 0; y < g.h; y += 2) for (let x = 0; x < g.w; x += 2) if (g.a[y * g.w + x] > 0.4) { const u = x / g.w, v = y / g.h; if (u < f.q.x || v < f.q.y || u > f.q.x + f.q.w || v > f.q.y + f.q.h) continue; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  if (x1 > x0 && (x1 - x0) * (y1 - y0) < 0.62) { const px = 0.12 * (x1 - x0) + 0.02, py = 0.1 * (y1 - y0) + 0.02, r = { x: Math.max(0, x0 - px), y: Math.max(0, y0 - py) }; r.w = Math.min(1, x1 + px) - r.x; r.h = Math.min(1, y1 + py) - r.y; const c = new OffscreenCanvas(...(r.w * ew > r.h * eh ? [512, Math.round(512 * r.h * eh / (r.w * ew))] : [Math.round(512 * r.w * ew / (r.h * eh)), 512])), x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'medium'; pintar(x, bitmap, matriz({ q: r, rot: f.rot, espelho: f.espelho }), 0, 0, c.width, c.height); cola(await olho.mascara(c.transferToImageBitmap()), r, true); }
  let s = 0, meio = 0, borda = 0; for (let y = 2; y < h - 2; y += 2) for (let x = 2; x < w - 2; x += 2) { const t = y * w + x, v = a[t]; s += v > 0.5; meio += v > 0.15 && v < 0.85; borda += (v > 0.5) !== (a[t + 2] > 0.5) || (v > 0.5) !== (a[t + 2 * w] > 0.5); } return { w, h, a, area: s * 4 / (w * h), duvida: lim(meio / (borda * 9 + 1), 0, 9) };
}

/** Junta duas fotos (meio quadro) num arquivo só. a e b: {f, bitmap}. */
export async function juntar(a, b, matrizDe) {
  const e = o => o.f.rot % 2 ? [o.f.oh, o.f.ow] : [o.f.ow, o.f.oh], px = o => { const [w, h] = e(o); return [o.f.q.w * w, o.f.q.h * h]; }, [wa, ha] = px(a), r = wa / ha, w = Math.round(lim(Math.min(wa, px(b)[0]), 1080, r > 1 ? 2400 : 1800)), h = Math.round(w / r), lado = r <= 1;
  const c = document.createElement('canvas'); c.width = lado ? w * 2 : w; c.height = lado ? h : h * 2; const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high';
  [a, b].forEach((o, i) => pintar(x, o.bitmap, matrizDe({ ...o.f, queda: 0 }), lado ? i * w : 0, lado ? 0 : i * h, w, h)); return c;
}
