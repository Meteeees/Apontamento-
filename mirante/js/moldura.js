/* O que vai por cima da foto revelada: data de câmera antiga, moldura de foto instantânea, divisão das montagens e o recorte do carrossel. */

const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' };
/** Data em números de sete traços, como nas câmeras com relógio. */
export function carimbo(x, W, H, quando) {
  const d = new Date(quando), p = n => String(n).padStart(2, '0'), t = `${p(d.getDate())} ${p(d.getMonth() + 1)} '${p(d.getFullYear() % 100)}`, h = Math.min(W, H) * 0.036, w = h * 0.56, e = h * 0.13, passo = w * 1.42;
  let larg = 0; for (const c of t) larg += c === ' ' ? passo * 0.7 : c === "'" ? passo * 0.45 : passo;
  let X = W - larg - Math.min(W, H) * 0.055; const Y = H - h - Math.min(W, H) * 0.06; x.save(); x.lineCap = 'butt'; x.lineWidth = e;
  const traco = (a, b, c, f) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, f); x.stroke(); };
  for (const passada of [0, 1]) {
    let q = X; x.strokeStyle = passada ? '#ffb35c' : '#ff6a1f'; x.shadowColor = '#ff5a14'; x.shadowBlur = passada ? 0 : h * 0.45; x.globalAlpha = passada ? 0.95 : 0.7;
    for (const c of t) {
      if (c === ' ') { q += passo * 0.7; continue; } if (c === "'") { traco(q + w * 0.2, Y, q + w * 0.12, Y + h * 0.28); q += passo * 0.45; continue; }
      const i = w * 0.09, S = SEG[c], sk = y => -(y - Y) * 0.08; // leve inclinação
      const pt = (a, b) => [q + a + sk(b), b], L = (k, a, b, c2, f) => { if (S.includes(k)) traco(...pt(a, b), ...pt(c2, f)); };
      L('a', i, Y, w - i, Y); L('b', w, Y + i, w, Y + h / 2 - i); L('c', w, Y + h / 2 + i, w, Y + h - i); L('d', i, Y + h, w - i, Y + h); L('e', 0, Y + h / 2 + i, 0, Y + h - i); L('f', 0, Y + i, 0, Y + h / 2 - i); L('g', i, Y + h / 2, w - i, Y + h / 2); q += passo;
    }
  }
  x.restore();
}

/** Tamanho final do arquivo para uma foto revelada de w x h. */
export function tamanhoFinal(corpo, w, h) { return corpo.moldura === 'instante' ? { W: Math.round(w * 1.125), H: Math.round(w * 1.125 * 1.25) } : { W: w, H: h }; }

/** Monta a foto final num canvas 2D a partir da foto revelada. */
export function montar(foto, corpo, { quando, data = corpo.data, tela } = {}) {
  const w = foto.width, h = foto.height, { W, H } = tamanhoFinal(corpo, w, h), c = tela || document.createElement('canvas'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d', { alpha: false });
  if (corpo.moldura === 'instante') {
    x.fillStyle = '#f1eadb'; x.fillRect(0, 0, W, H); const m = Math.round((W - w) / 2); x.drawImage(foto, m, m); // papel creme, borda de baixo maior
    x.strokeStyle = 'rgba(60,40,30,.28)'; x.lineWidth = Math.max(1, W / 900); x.strokeRect(m, m, w, h); if (data) { x.save(); x.beginPath(); x.rect(m, m, w, h); x.clip(); x.translate(m, m); carimbo(x, w, h, quando); x.restore(); } return c;
  }
  x.drawImage(foto, 0, 0); const vao = Math.max(3, Math.round(Math.max(W, H) * 0.007)); x.fillStyle = corpo.modo === 'quatro' ? '#f1eadb' : '#0f0b13';
  if (corpo.modo === 'dupla') { if (W >= H) x.fillRect(Math.round(W / 2 - vao / 2), 0, vao, H); else x.fillRect(0, Math.round(H / 2 - vao / 2), W, vao); }
  if (corpo.modo === 'quatro') { x.fillRect(Math.round(W / 2 - vao / 2), 0, vao, H); x.fillRect(0, Math.round(H / 2 - vao / 2), W, vao); }
  if (data) carimbo(x, W, H, quando); return c;
}

/** Corta a panorâmica em telas 4:5 que se emendam no carrossel. */
export function fatiar(c, n = 3) { const h = c.height, w = Math.round(c.width / n); return Array.from({ length: n }, (_, i) => { const f = document.createElement('canvas'); f.width = 1080; f.height = 1350; const x = f.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high'; x.drawImage(c, i * w, 0, w, h, 0, 0, 1080, 1350); return f; }); }

/** Põe data e hora no arquivo JPEG, para a galeria do celular ordenar certo. Nada de posição nem de nome. */
export async function etiqueta(blob, quando) {
  const b = new Uint8Array(await blob.arrayBuffer()); if (b[0] !== 0xff || b[1] !== 0xd8) return blob;
  const d = new Date(quando), p = n => String(n).padStart(2, '0'), t = `${d.getFullYear()}:${p(d.getMonth() + 1)}:${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}\0`, app = 'Mirante\0';
  const T = new Uint8Array(8 + 2 + 4 * 12 + 4 + app.length + 20 + 2 + 2 * 12 + 4 + 20 + 20), v = new DataView(T.buffer), tx = (o, s) => { for (let i = 0; i < s.length; i++) T[o + i] = s.charCodeAt(i); };
  const e = (o, tag, tipo, n, val) => { v.setUint16(o, tag, true); v.setUint16(o + 2, tipo, true); v.setUint32(o + 4, n, true); if (tipo === 3) v.setUint16(o + 8, val, true); else v.setUint32(o + 8, val, true); };
  tx(0, 'II'); v.setUint16(2, 42, true); v.setUint32(4, 8, true); v.setUint16(8, 4, true); const oA = 8 + 2 + 48 + 4, oD = oA + app.length, oE = oD + 20, oO = oE + 2 + 24 + 4;
  e(10, 0x0112, 3, 1, 1); e(22, 0x0131, 2, app.length, oA); e(34, 0x0132, 2, 20, oD); e(46, 0x8769, 4, 1, oE); tx(oA, app); tx(oD, t); v.setUint16(oE, 2, true); e(oE + 2, 0x9003, 2, 20, oO); e(oE + 14, 0x9004, 2, 20, oO + 20); tx(oO, t); tx(oO + 20, t);
  const n = T.length + 8, cab = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, n >> 8, n & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]); return new Blob([cab, T, b.subarray(2)], { type: 'image/jpeg' });
}
