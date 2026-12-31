/* O laboratório: pega o original guardado e a receita, e devolve a foto pronta. */
import { Revelador, matriz, encaixar } from './revelar.js';
import { FILME, FILMES } from './filmes.js';
import { CORPO } from './objetos.js';
import { tamanho } from './enquadre.js';
import { ajusteAuto } from './receitas.js';
import { montar, etiqueta, tamanhoFinal } from './moldura.js';
import { original } from './banco.js';
import { paraJpeg } from './camera.js';

let R = null, atual = null, fila = Promise.resolve();
const emFila = f => { const p = fila.then(f, f); fila = p.catch(() => {}); return p; }; // uma revelação por vez: a placa de vídeo é uma só
export const espera = () => fila;

/** Largura e altura do original já em pé. */
export const emPe = f => f.rot % 2 ? { w: f.oh, h: f.ow } : { w: f.ow, h: f.oh };
export const matrizDe = f => matriz({ q: f.q, rot: f.rot, espelho: f.espelho, giro: f.giro || 0, queda: f.queda || 0, tanV: f.tanV, tanH: f.tanH });
/** Refaz o recorte dentro do que sobra depois de endireitar. */
export function assentar(f, q) { f.q = encaixar({ q, giro: f.giro || 0, queda: f.queda || 0, tanV: f.tanV, tanH: f.tanH }); return f; }

async function carregar(f, bmp) {
  if (!R || R.perdido) { R = new Revelador(document.createElement('canvas')); atual = null; }
  if (atual === f.id && !bmp) return; let b = bmp; if (!b) { const o = await original(f.id); if (!o) throw new Error('o original desta foto não está mais no celular'); b = await createImageBitmap(o); }
  let im = b; const mx = Math.min(R.max, 4096); if (Math.max(b.width, b.height) > mx) { const k = mx / Math.max(b.width, b.height); im = await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high' }); }
  R.fonte(im, im.width, im.height); atual = f.id; R.mascara(null); R.dona = null; if (im !== b) im.close(); if (!bmp) b.close();
}
function opcoes(f, W, H) {
  const c = CORPO[f.corpo] || CORPO.mirante, m = f.man || {}, a = f.aj || {}, fx = f.fx || {};
  const wb = a.wb || [1, 1, 1], q = (m.calor || 0) * 0.16, t = (m.tom || 0) * 0.08; // ajustes da pessoa somam aos automáticos
  return { W, H, M: matrizDe(f), filme: FILME[f.filme] || FILME.limpo, forca: f.forca ?? 1,
    aj: { ...a, ev: (a.ev || 0) + (m.luz || 0) * 1.4, wb: [wb[0] * (1 + q), wb[1] * (1 - t), wb[2] * (1 - q)], contraste: (a.contraste || 0) + (m.contraste || 0) * 0.6, sat: (a.sat ?? 1) * (1 + (m.cor || 0) * 0.6), sombras: Math.max(0, Math.min(0.85, (a.sombras || 0) + (m.sombras || 0) * 0.55)), clareza: Math.max(-0.5, (a.clareza || 0) + (m.clareza || 0) * 0.55) },
    lente: { ...fx, nevoa: Math.max(0, (fx.nevoa || 0) + (m.nevoa || 0)) }, fundo: f.masc && f.fundo > 0.02 ? { forca: f.fundo, pe: f.pe ?? 1 } : null, grao: f.graoX ?? 1, semente: f.semente ?? 0.4,
    vaza: f.vaza ? { forca: f.vaza, lado: (f.semente * 10 | 0) % 3 } : null, corpo: c };
}
/** Tamanho da foto revelada, antes da moldura. */
export function medida(f, larg) {
  const e = emPe(f), w = f.q.w * e.w, h = f.q.h * e.h, r = w / h; let W = larg || Math.max(1080, w); if (!larg && Math.max(W, W / r) > 4000) W = r > 1 ? 4000 : 4000 * r; W = Math.round(W / 2) * 2; return { W, H: Math.round(W / r / 2) * 2 };
}
/** Revela e devolve um canvas novo, com moldura. larg = largura da imagem sem moldura (vazio = o máximo que o original dá). */
export function revelar(f, { larg, bmp, molde = true, tela } = {}) {
  return emFila(async () => {
    await carregar(f, bmp); if (f.masc && f.fundo > 0.02 && R.dona !== f.id) { R.mascara(f.masc); R.dona = f.id; }
    const { W, H } = medida(f, larg), op = opcoes(f, W, H); R.desenhar(op); if (R.perdido) throw new Error('a placa de vídeo reiniciou, tente de novo');
    return molde ? montar(R.tela, op.corpo, { quando: f.quando, data: f.data, tela }) : copia(R.tela);
  });
}
const copia = t => { const c = document.createElement('canvas'); c.width = t.width; c.height = t.height; c.getContext('2d', { alpha: false }).drawImage(t, 0, 0); return c; };
/** Uma miniatura por filme, para escolher olhando. */
export function provas(f, ids, larg, cada, bmp) { return emFila(async () => { await carregar(f, bmp); for (const id of ids) { const { W, H } = medida(f, larg), op = opcoes({ ...f, filme: id, fundo: 0 }, W, H); R.desenhar(op); cada(id, copia(R.tela)); await new Promise(o => setTimeout(o)); } }); }
/** Ajuste automático de luz medido no recorte. */
export function medirLuz(f, base, bmp) { return emFila(async () => { await carregar(f, bmp); const e = f.q.w * emPe(f).w / (f.q.h * emPe(f).h), h = e > 1 ? 72 : 96, w = Math.round(h * e); return ajusteAuto(R.lerMini(matrizDe(f), w, h), f.cena, base); }); }
/** Arquivo final em JPEG, com data. para = 'instagram' sai com 1080 de largura, do jeito que o Instagram usa. */
export async function arquivo(f, para = 'galeria') {
  const corpo = CORPO[f.corpo] || CORPO.mirante, lado = tamanhoFinal(corpo, 1000, 1000).W / 1000, m = medida(f), larg = para === 'instagram' ? Math.round((m.W > m.H * 1.2 ? 1620 : 1080) / lado) : 0;
  const c = await revelar(f, { larg }), b = await etiqueta(await paraJpeg(c, para === 'instagram' ? 0.95 : 0.93), f.quando); c.width = c.height = 0; return b;
}
export const nomeArquivo = (f, n = '') => { const d = new Date(f.quando), p = v => String(v).padStart(2, '0'); return `Mirante_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${n}.jpg`; };
export async function miniatura(f, larg = 330) { return paraJpeg(await revelar(f, { larg }), 0.82); }
export { FILMES, tamanho };
