/* O clique. Escolhe como captar (foto cheia, melhor de alguns quadros, pilha de quadros, quatro momentos), confere o que saiu e monta a ficha da foto. */
import { comum, conferir, paraJpeg } from './camera.js';
import { Pilha } from './empilhar.js';
import { matriz, encaixar, aplica } from './revelar.js';
import { quadroCentral } from './enquadre.js';
import { GENTE, receita } from './receitas.js';
import { CORPO, LENTE } from './objetos.js';
import { medirLuz } from './laboratorio.js';
import { notaDe } from './fotografo.js';

const dorme = ms => new Promise(o => setTimeout(o, ms));
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
let pilha = null;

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
/** Máscara feita na imagem em pé, devolvida para a posição do arquivo de origem. */
export function girarMascara(m, rot, espelho) {
  const { w, h, a } = m, r = ((rot % 4) + 4) % 4, W = r % 2 ? h : w, H = r % 2 ? w : h, o = new Uint8Array(w * h), M = matriz({ rot: r, espelho });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [u, v] = aplica(M, (x + 0.5) / w, (y + 0.5) / h), i = Math.min(H - 1, v * H | 0) * W + Math.min(W - 1, u * W | 0); o[i] = lim(a[y * w + x] * 255, 0, 255); } return { w: W, h: H, a: o };
}

function proximoQuadro(v) { return new Promise(o => { let f = false; const t = setTimeout(() => { if (!f) { f = true; o(); } }, 220); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => { if (!f) { f = true; clearTimeout(t); o(); } }); else requestAnimationFrame(() => { if (!f) { f = true; clearTimeout(t); o(); } }); }); }

/** Soma quadros do vídeo. Devolve canvas ou null se a mão mexeu demais. */
async function empilhar(cam, luz, passo, n = 12, prazo = 2200) {
  const v = cam.v, W = v.videoWidth, H = v.videoHeight, p = pilha ||= new Pilha(), t0 = performance.now(); p.n = 0; p.ref = null; let perdidos = 0;
  for (let i = 0; i < n && performance.now() - t0 < prazo; i++) { await proximoQuadro(v); if (!p.somar(v, W, H)) { if (++perdidos > 4) break; } passo?.((i + 1) / n); }
  if (p.n < 4) return null; const c = p.claridade(), ganho = luz === 'contraluz' ? lim(0.17 / c, 1, 1.9) : lim(0.085 / c, 1, 2.6); const tela = p.fechar({ ganho, nitidez: 0.45 }); return { tela, n: p.n, ms: Math.round(performance.now() - t0) };
}

/** Faz a foto. ctx: {cam, sens, rec, visao, olho, pref, q, corpo, passo, aoCaptar} · Devolve {f, blob}. */
export async function fotografar(ctx) {
  const { cam, sens, rec, visao, olho, pref, passo } = ctx, corpo = CORPO[pref.corpo] || CORPO.mirante, v = cam.v, frontal = cam.frontal, solta = frontal && pref.espelho === false; // selfie sai como no visor (espelhada), salvo se a pessoa pedir o contrário
  const s = { pitch: sens.pitch, roll: sens.roll, quarto: sens.quarto, tem: sens.tem, giro: sens.giro }, pv = s.quarto % 2 ? v.videoHeight / v.videoWidth : v.videoWidth / v.videoHeight, q0 = ctx.q || quadroCentral(pv, corpo.razao, 1), quando = Date.now(), volta = frontal ? -s.quarto : s.quarto, deitada = pv > 1;
  let modo = rec.modo; if (rec.ev < -0.25 && modo !== 'quatro') { const antes = cam.evAgora || 0, agora = await cam.ev((pref.ev || 0) + rec.ev); if (Math.abs(agora - antes) > 0.2) await dorme(400); } // segura o céu antes de estourar
  const visor = emPe(v, 0, false, 480); let blob, bitmap, origem, conf = { rot: 0, espelho: false, claridade: 1 }, n = 1, nota = {};
  if (modo === 'pilha') {
    const luz = visao?.cena?.luz?.tipo; let ok = null;
    try { ok = await empilhar(cam, luz, passo); } catch (e) { console.warn('Mirante, pilha:', e); }
    if (ok) { ctx.aoCaptar?.(); blob = await paraJpeg(ok.tela, 0.95); bitmap = await createImageBitmap(ok.tela); origem = 'pilha'; n = ok.n; nota.msPilha = ok.ms; } else modo = GENTE.has(visao?.cena?.tipo) ? 'rajada' : 'cheia';
  }
  if (modo === 'quatro') {
    const qs = []; for (let i = 0; i < 4; i++) { if (i) await dorme(260); qs.push(await cam.quadro()); passo?.((i + 1) / 4); if (!i) ctx.aoCaptar?.(); }
    const [w, h] = deitada ? [1440, 1080] : [1080, 1440], c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high'; const M = matriz({ q: solta ? { ...q0, x: 1 - q0.x - q0.w } : q0, rot: volta, espelho: frontal && !solta });
    qs.forEach((b, i) => { pintar(x, b, M, (i % 2) * w, (i >> 1) * h, w, h); b.close(); }); blob = await paraJpeg(c, 0.94); bitmap = await createImageBitmap(c); return { f: ficha({ pronta: true }), blob, bitmap };
  }
  if (modo === 'cheia' || modo === 'rajada') {
    const zero = modo === 'rajada' ? await cam.quadro().catch(() => null) : null; const r = await cam.foto({ flash: ctx.flash }); ctx.aoCaptar?.(); ({ blob, bitmap, origem } = r);
    if (origem === 'foto') conf = conferir(bitmap, visor); nota.conf = { rot: conf.rot, esp: conf.espelho, r: +conf.r?.toFixed(2), luz: +conf.claridade.toFixed(2) };
    if (zero && origem === 'foto' && olho?.modelos.has('malha')) { // olho fechado ou tremida: tenta salvar com os quadros do vídeo
      try {
        const mini = b => emPe(b, 0, false, 640).transferToImageBitmap(), [a, z] = await olho.escolher([emPe(bitmap, conf.rot, conf.espelho, 640).transferToImageBitmap(), mini(zero)], visao?.sujeito?.foco); nota.rajada = [a, z].map(o => +o.pontos.toFixed(2));
        if ((a.olhos < 0.55 || a.foco < z.foco * 0.45) && !conf.duvida) {
          const mais = [zero]; if (z.olhos < 0.55) for (let i = 0; i < 5; i++) { await dorme(110); mais.push(await cam.quadro()); }
          const r2 = mais.length > 1 ? await olho.escolher(mais.map(mini), visao?.sujeito?.foco) : [z], i = r2.reduce((m, o, k) => o.pontos > r2[m].pontos ? k : m, 0);
          if (r2[i].olhos > a.olhos + 0.2 || r2[i].foco > a.foco * 2) { bitmap.close(); bitmap = mais[i]; blob = await paraJpeg(bitmap, 0.95); origem = 'video'; conf = { rot: 0, espelho: false, claridade: 1 }; nota.trocou = r2[i].olhos > a.olhos + 0.2 ? 'olhos' : 'tremida'; n = mais.length; mais.forEach((b, k) => k !== i && b.close()); } else mais.forEach(b => b !== zero && b.close());
        }
      } catch (e) { console.warn('Mirante, rajada:', e); }
    }
    if (origem === 'foto' && !ctx.flash && conf.claridade < 0.42 && zero) { bitmap.close(); bitmap = zero; blob = await paraJpeg(zero, 0.95); origem = 'video'; conf = { rot: 0, espelho: false, claridade: 1 }; nota.trocou = 'escura'; } else if (zero && zero !== bitmap) zero.close();
  }
  if ((cam.evAgora || 0) !== (pref.ev || 0)) cam.ev(pref.ev || 0);
  return { f: ficha({}), blob, bitmap };

  function ficha({ pronta }) {
    const espelho = pronta ? false : conf.espelho !== frontal, rot = pronta ? 0 : (((conf.rot + (conf.espelho ? -volta : volta)) % 4) + 4) % 4, ow = bitmap.width, oh = bitmap.height, pf = rot % 2 ? oh / ow : ow / oh, ab = cam.abertura, l = Math.max(ab.tanV, ab.tanH), c = l * Math.min(ow, oh) / Math.max(ow, oh);
    const f = { id: quando, quando, ow, oh, rot, espelho, tanV: pf <= 1 ? l : c, tanH: pf <= 1 ? c : l, giro: 0, queda: 0, corpo: corpo.id, lente: rec.lente, escala: q0.escala || 1, uw: cam.uw, frontal, filme: rec.filme, filmes: rec.filmes, forca: 1, fx: rec.fx, fundo: 0, base: rec.base, data: !!corpo.data, vaza: corpo.vaza ? +(corpo.vaza * (0.4 + 0.6 * Math.random())).toFixed(2) : 0, semente: Math.random(), modo, origem, n, capta: nota, sens: s.tem ? { pitch: +s.pitch.toFixed(1), roll: +s.roll.toFixed(1), quarto: s.quarto } : null, cena: visao?.cena || null, nota: visao?.nota ?? null, partes: visao?.partes || null };
    let q = pronta ? { x: 0, y: 0, w: 1, h: 1 } : converter(q0, pv, pf); if (!pronta) endireitar(f, s, visao); f.q = f.giro || f.queda ? encaixar({ q, giro: f.giro, queda: f.queda, tanV: f.tanV, tanH: f.tanH }) : { x: q.x, y: q.y, w: q.w, h: q.h }; if (pronta) f.pronta = true; else if (solta) { f.espelho = !f.espelho; f.giro = -f.giro; f.q.x = 1 - f.q.x - f.q.w; } return f;
  }
}
/** Quanto endireitar: tomba até 7 graus pelo sensor; em prédio e interior, também tira a fuga das paredes. */
export function endireitar(f, s, v) {
  const t = v?.cena?.tipo; f.giro = 0; f.queda = 0; if (t === 'padrao') return;
  if (s?.tem && Math.abs(s.pitch) < 55) { if (Math.abs(s.roll) > 0.35 && Math.abs(s.roll) <= 7) f.giro = +s.roll.toFixed(2); if (['predio', 'interior', 'documento'].includes(t) && Math.abs(s.pitch) > 1.2 && Math.abs(s.pitch) <= 15) f.queda = +(s.pitch * 0.92).toFixed(2); }
  else if (!s?.tem && v) { const h = v.horizonte, p = v.prumo; if (h?.forca > 0.75 && Math.abs(h.ang) >= 1 && Math.abs(h.ang) <= 6 && ['mar', 'paisagem', 'por_do_sol'].includes(t)) f.giro = -h.ang; else if (p?.forca > 0.6 && Math.abs(p.ang) >= 1 && Math.abs(p.ang) <= 5 && ['predio', 'interior'].includes(t)) f.giro = -p.ang; }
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
    f.cena = r.cena; f.nota = r.nota; f.partes = r.partes; f.critica = r.critica;
  } catch (e) { console.warn('Mirante, análise da foto:', e); }
  const rec = receita(f.cena, { ...pref, filme: f.filme, lente: f.lente, corpo: f.corpo }, {}); f.quanto = L.id === 'auto' ? rec.fundo : L.fundo || 0; // desfoque sugerido
  if (olho && f.cena && GENTE.has(f.cena.tipo) && !f.pronta) try {
    const m = await olho.mascara(emPe(bitmap, f.rot, f.espelho, 512).transferToImageBitmap()); let s = 0; for (const x of m.a) s += x > 0.5; s /= m.a.length;
    if (s > 0.02 && s < 0.92) { f.masc = girarMascara(m, f.rot, f.espelho); if (f.cena.tipo !== 'grupo' && f.cena.tipo !== 'cenario') f.fundo = f.quanto; const b = r?.sujeito?.box; f.pe = f.cena.tipo === 'corpo' && b ? lim((b.y + b.h - f.q.y) / f.q.h, 0, 1) : 1; }
  } catch (e) { console.warn('Mirante, máscara:', e); }
  if (f.partes && f.fundo > 0.2 && f.partes.fundo != null) { f.partes.fundo = lim(f.partes.fundo + f.fundo * 0.5, 0, 1); f.nota = notaDe(f.partes, f.cena.tipo); } // o fundo saiu desfocado: já não atrapalha tanto
  f.aj = await medirLuz(f, f.base, bitmap); return f;
}

/** Junta duas fotos (meio quadro) num arquivo só. a e b: {f, bitmap}. */
export async function juntar(a, b, matrizDe) {
  const e = o => o.f.rot % 2 ? [o.f.oh, o.f.ow] : [o.f.ow, o.f.oh], px = o => { const [w, h] = e(o); return [o.f.q.w * w, o.f.q.h * h]; }, [wa, ha] = px(a), r = wa / ha, w = Math.round(lim(Math.min(wa, px(b)[0]), 1080, r > 1 ? 2400 : 1800)), h = Math.round(w / r), lado = r <= 1;
  const c = document.createElement('canvas'); c.width = lado ? w * 2 : w; c.height = lado ? h : h * 2; const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high';
  [a, b].forEach((o, i) => pintar(x, o.bitmap, matrizDe({ ...o.f, queda: 0 }), lado ? i * w : 0, lado ? 0 : i * h, w, h)); return c;
}
