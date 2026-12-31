/* Leitura dos pixels: o que um fotógrafo mede com o olho antes de clicar.
   Funções puras, sem DOM: recebem uma miniatura RGBA já de pé (o "para cima" da cena no topo).
   Coordenadas de saída vão de 0 a 1 (x para a direita, y para baixo). */

export const LARG = 96, ALT = 128;         // miniatura usada nas medidas
export const GX = 24, GY = 32;             // grade de células (4x4 px cada na miniatura em pé)
const N = GX * GY;

const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
const raiz3 = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;

/** Mede a miniatura. px: RGBA de w x h. Devolve luz, horizonte, linhas, simetria, céu, interesse e ponto de interesse. */
export function ler(px, w, h) {
  const n = w * h, Y = new Float32Array(n);
  const hist = new Uint32Array(256);
  let soma = 0, soma2 = 0, altas = 0, baixas = 0, sR = 0, sB = 0, sG = 0, rg1 = 0, rg2 = 0, yb1 = 0, yb2 = 0, satS = 0;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = px[j], g = px[j + 1], b = px[j + 2], y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    Y[i] = y / 255; hist[y | 0]++;
    soma += y; soma2 += y * y;
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b), mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
    if (mx >= 252 && mn >= 235) altas++;
    if (mx <= 12) baixas++;
    sR += LIN[r]; sG += LIN[g]; sB += LIN[b];
    satS += mx ? (mx - mn) / mx : 0;
    const rg = r - g, yb = (r + g) / 2 - b;
    rg1 += rg; rg2 += rg * rg; yb1 += yb; yb2 += yb * yb;
  }
  const media = soma / n / 255, desv = Math.sqrt(Math.max(0, soma2 / n - (soma / n) ** 2)) / 255;
  const pct = p => { let a = 0; const t = p * n; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= t) return i / 255; } return 1; };
  const dv = (a, b) => Math.sqrt(Math.max(0, b / n - (a / n) ** 2));
  const cor = (Math.hypot(dv(rg1, rg2), dv(yb1, yb2)) + 0.3 * Math.hypot(rg1 / n, yb1 / n)) / 110; // Hasler-Süsstrunk, 0..~1
  const luz = {
    media, desv, p1: pct(0.01), p5: pct(0.05), p25: pct(0.25), p50: pct(0.5), p75: pct(0.75), p95: pct(0.95), p99: pct(0.99),
    altas: altas / n, baixas: baixas / n, cor: lim(cor), sat: satS / n,
    calor: Math.log2((sR + 1e-4 * n) / (sB + 1e-4 * n)) // >0 puxa para o quente
  };

  // gradiente (Sobel)
  const gx = new Float32Array(n), gy = new Float32Array(n), mag = new Float32Array(n);
  let sm = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, a = Y[i - w - 1], b = Y[i - w], c = Y[i - w + 1], d = Y[i - 1], f = Y[i + 1], g = Y[i + w - 1], k = Y[i + w], l = Y[i + w + 1];
    const u = (c + 2 * f + l - a - 2 * d - g) / 4, v = (g + 2 * k + l - a - 2 * b - c) / 4;
    gx[i] = u; gy[i] = v; sm += mag[i] = Math.hypot(u, v);
  }
  const mgm = sm / n, corte = Math.max(0.03, mgm * 1.4);

  const grade = celulas(px, mag, w, h);
  const interesse = saliencia(grade);
  const horizonte = acharHorizonte(gx, gy, Y, w, h, corte);
  return {
    luz, horizonte,
    prumo: acharPrumo(gx, gy, w, h, corte),
    fuga: acharFuga(gx, gy, mag, w, h, corte),
    simetria: medirSimetria(grade), reflexo: medirReflexo(grade, horizonte),
    ceu: acharCeu(grade, luz), verde: fracao(grade, (L, A, B) => L > 12 && A < -6 && B > 4), brasa: brasa(grade, horizonte),
    borda: mgm, textura: medirTextura(grade), corta: { topo: topoCortado(grade), lado: ladoCortado(grade) },
    sal: interesse, detalhe: grade.det, liso: grade.L.map((_, i) => grade.det[i] < 0.022 && Math.hypot(grade.A[i], grade.B[i]) < 12 ? 1 : 0), // liso e sem cor: céu branco, parede
    massa: acharMassa(interesse)
  };
}

/** Média de cor (Lab), detalhe e brilho por célula. */
function celulas(px, mag, w, h) {
  const L = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N), det = new Float32Array(N), sat = new Float32Array(N), verde = new Float32Array(N), azul = new Float32Array(N);
  const cw = w / GX, ch = h / GY;
  for (let cy = 0; cy < GY; cy++) for (let cx = 0; cx < GX; cx++) {
    let r = 0, g = 0, b = 0, m = 0, k = 0;
    const x0 = Math.floor(cx * cw), x1 = Math.max(x0 + 1, Math.floor((cx + 1) * cw)), y0 = Math.floor(cy * ch), y1 = Math.max(y0 + 1, Math.floor((cy + 1) * ch));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x, j = i * 4; r += LIN[px[j]]; g += LIN[px[j + 1]]; b += LIN[px[j + 2]]; m += mag[i]; k++; }
    r /= k; g /= k; b /= k;
    const X = raiz3((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), V = raiz3(0.2126 * r + 0.7152 * g + 0.0722 * b), Z = raiz3((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    const c = cy * GX + cx;
    L[c] = 116 * V - 16; A[c] = 500 * (X - V); B[c] = 200 * (V - Z); det[c] = m / k;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sat[c] = mx > 0.002 ? (mx - mn) / mx : 0; verde[c] = g - Math.max(r, b); azul[c] = b - r;
  }
  return { L, A, B, det, sat, verde, azul, alt: new Uint8Array(GX) }; // alt: quantas células de céu em cada coluna
}

/** Mapa de interesse: cor que se destaca do resto e está concentrada, somada a detalhe local e à diferença para as bordas do quadro. */
function saliencia({ L, A, B, det }) {
  const U = new Float32Array(N), D = new Float32Array(N), S = new Float32Array(N);
  let mxU = 1e-6, mxD = 1e-6;
  for (let i = 0; i < N; i++) {
    const xi = (i % GX) / GX, yi = ((i / GX) | 0) / GY * 1.333;
    let u = 0, sw = 0, mx = 0, my = 0, m2 = 0, sc = 0;
    for (let j = 0; j < N; j++) {
      const xj = (j % GX) / GX, yj = ((j / GX) | 0) / GY * 1.333;
      const dl = L[i] - L[j], da = A[i] - A[j], db = B[i] - B[j], dc = 0.55 * dl * dl + da * da + db * db;
      const dp = (xi - xj) ** 2 + (yi - yj) ** 2, wp = 1 / (1 + dp * 9);
      u += dc * wp; sw += wp;
      const wc = 1 / (1 + dc / 90); sc += wc; mx += wc * xj; my += wc * yj; m2 += wc * (xj * xj + yj * yj);
    }
    U[i] = Math.sqrt(u / sw); D[i] = Math.max(0, m2 / sc - (mx / sc) ** 2 - (my / sc) ** 2);
    if (U[i] > mxU) mxU = U[i]; if (D[i] > mxD) mxD = D[i];
  }
  // diferença para as bordas do quadro (o fundo costuma tocar as bordas)
  const bordas = [];
  for (let x = 0; x < GX; x += 2) bordas.push(x, (GY - 1) * GX + x);
  for (let y = 1; y < GY - 1; y += 2) bordas.push(y * GX, y * GX + GX - 1);
  let mxB = 1e-6; const Bd = new Float32Array(N);
  const ds = new Float32Array(bordas.length);
  for (let i = 0; i < N; i++) {
    bordas.forEach((b, k) => { ds[k] = Math.sqrt(0.55 * (L[i] - L[b]) ** 2 + (A[i] - A[b]) ** 2 + (B[i] - B[b]) ** 2); });
    ds.sort(); let s = 0; const q = Math.max(4, bordas.length >> 2); for (let k = 0; k < q; k++) s += ds[k];
    Bd[i] = s / q; if (Bd[i] > mxB) mxB = Bd[i];
  }
  let mxDet = 1e-6; for (let i = 0; i < N; i++) if (det[i] > mxDet) mxDet = det[i];
  const bruto = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const cx = ((i % GX) + 0.5) / GX - 0.5, cy = (((i / GX) | 0) + 0.5) / GY - 0.5;
    const centro = Math.exp(-(cx * cx + cy * cy) / 0.32);
    bruto[i] = (0.45 * (U[i] / mxU) * Math.exp(-2.2 * D[i] / mxD) + 0.35 * Bd[i] / mxB + 0.2 * Math.sqrt(det[i] / mxDet)) * (0.45 + 0.55 * centro);
  }
  let mx = 1e-6, mn = 1;
  for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
    let s = 0, k = 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = x + u, b = y + v; if (a < 0 || b < 0 || a >= GX || b >= GY) continue; const p = u || v ? 1 : 2; s += bruto[b * GX + a] * p; k += p; }
    const o = s / k; S[y * GX + x] = o; if (o > mx) mx = o; if (o < mn) mn = o;
  }
  for (let i = 0; i < N; i++) S[i] = (S[i] - mn) / (mx - mn + 1e-6);
  return S;
}

/** Maior mancha de interesse: caixa, centro e quanto ela concentra do interesse total. */
function acharMassa(S) {
  let m = 0, v = 0; for (let i = 0; i < N; i++) m += S[i]; m /= N; for (let i = 0; i < N; i++) v += (S[i] - m) ** 2;
  const t = Math.min(0.72, m + 1.05 * Math.sqrt(v / N)), vis = new Uint8Array(N); let melhor = null, total = 0;
  for (let i = 0; i < N; i++) total += Math.max(0, S[i] - m);
  for (let i = 0; i < N; i++) {
    if (vis[i] || S[i] < t) continue;
    const pilha = [i]; vis[i] = 1; let s = 0, sx = 0, sy = 0, x0 = GX, x1 = 0, y0 = GY, y1 = 0, q = 0;
    while (pilha.length) {
      const c = pilha.pop(), x = c % GX, y = (c / GX) | 0, p = S[c] - m; s += p; sx += p * (x + 0.5); sy += p * (y + 0.5); q++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (a < 0 || b < 0 || a >= GX || b >= GY) continue; const k = b * GX + a; if (!vis[k] && S[k] >= t) { vis[k] = 1; pilha.push(k); } }
    }
    if (!melhor || s > melhor.s) melhor = { s, q, cx: sx / s / GX, cy: sy / s / GY, x: x0 / GX, y: y0 / GY, w: (x1 - x0 + 1) / GX, h: (y1 - y0 + 1) / GY };
  }
  if (!melhor) return { x: 0.3, y: 0.3, w: 0.4, h: 0.4, cx: 0.5, cy: 0.5, forca: 0, area: 0.16 };
  const { s, q, ...r } = melhor; return { ...r, forca: lim(s / (total + 1e-6)), area: q / N };
}

/** Linha do horizonte: a reta quase deitada com mais apoio de ponta a ponta. ang em graus (+ = cai para a direita). */
function acharHorizonte(gx, gy, Y, w, h, corte) {
  const P = [];
  for (let y = 2; y < h - 2; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, v = Math.abs(gy[i]); if (v > corte * 0.7 && Math.abs(gx[i]) < v * 0.75) P.push(x, y, Math.min(v, corte * 3)); }
  if (P.length < w) return { y: 0.5, ang: 0, forca: 0, contraste: 0 };
  let mel = 0, ma = 0, mr = 0; const H = new Float32Array(h * 2);
  for (let a = -14; a <= 14; a++) {
    H.fill(0); const t = Math.tan(a * Math.PI / 180), c = w / 2;
    for (let k = 0; k < P.length; k += 3) { const r = P[k + 1] - (P[k] - c) * t + h / 2; const i = r | 0; if (i > 0 && i < 2 * h - 1) { const f = r - i; H[i] += P[k + 2] * (1 - f); H[i + 1] += P[k + 2] * f; } }
    for (let i = Math.ceil(h * 0.5 + h * 0.08); i < h * 1.5 - h * 0.08; i++) { const s = H[i] + 0.5 * (H[i - 1] + H[i + 1]); if (s > mel) { mel = s; ma = a; mr = i - h / 2; } }
  }
  const t = Math.tan(ma * Math.PI / 180), col = new Uint8Array(w);
  for (let k = 0; k < P.length; k += 3) if (Math.abs(P[k + 1] - mr - (P[k] - w / 2) * t) <= 1.6) col[P[k]] = 1;
  let apoio = 0; for (const c of col) apoio += c; apoio /= w - 2;
  // o que está logo acima e logo abaixo precisa ser diferente
  let ac = 0, ab = 0, k = 0;
  for (let x = 2; x < w - 2; x += 3) { const y = mr + (x - w / 2) * t; for (const d of [4, 7, 10]) { const u = Math.round(y - d), v = Math.round(y + d); if (u >= 0 && v < h) { ac += Y[u * w + x]; ab += Y[v * w + x]; k++; } } }
  const contraste = k ? Math.abs(ac - ab) / k : 0;
  return { y: (mr + 0.5) / h, ang: ma, forca: lim((apoio - 0.35) / 0.5) * lim(0.35 + contraste * 4), contraste };
}

/** Inclinação das linhas de pé (paredes, postes): graus, + = tombando para a direita no topo. */
function acharPrumo(gx, gy, w, h, corte) {
  const H = new Float32Array(41); let tot = 0;
  for (let y = 1; y < h - 1; y++) for (let x = (w * 0.12) | 0; x < w * 0.88; x++) {
    const i = y * w + x, u = Math.abs(gx[i]); if (u < corte || Math.abs(gy[i]) > u * 0.38) continue;
    const a = Math.atan2(gy[i] * Math.sign(gx[i]), u) * 180 / Math.PI, p = Math.min(u, corte * 3); // 0 = parede reta
    const k = Math.round(a) + 20; if (k >= 0 && k < 41) { H[k] += p; tot += p; }
  }
  if (tot < corte * h * 1.5) return { ang: 0, forca: 0 };
  let m = 0, mk = 20; for (let k = 1; k < 40; k++) { const s = H[k - 1] * 0.6 + H[k] + H[k + 1] * 0.6; if (s > m) { m = s; mk = k; } }
  let a = 0, b = 0; for (let k = Math.max(0, mk - 2); k <= Math.min(40, mk + 2); k++) { a += H[k] * (k - 20); b += H[k]; }
  return { ang: b ? a / b : 0, forca: lim(m / tot * 2.2 - 0.25) };
}

/** Ponto de fuga: para onde correm as linhas em diagonal (estrada, corredor, píer). */
function acharFuga(gx, gy, mag, w, h, corte) {
  const P = [];
  for (let y = 2; y < h - 2; y += 1) for (let x = 2; x < w - 2; x += 1) {
    const i = y * w + x; if (mag[i] < corte * 1.3) continue;
    const u = Math.abs(gx[i]), v = Math.abs(gy[i]); if (u < v * 0.3 || v < u * 0.3) continue;
    P.push(x, y, gx[i] / mag[i], gy[i] / mag[i], Math.min(mag[i], corte * 3));
  }
  if (P.length < 5 * 60) return { x: 0.5, y: 0.5, forca: 0 };
  const passo = Math.max(1, Math.round(P.length / 5 / 700)) * 5, V = []; let soma = 0;
  for (let r = 1; r < 12; r++) for (let c = 1; c < 10; c++) {
    const vx = c / 10 * w, vy = r / 12 * h; let s = 0, e = 0, d = 0, pe = 0;
    for (let k = 0; k < P.length; k += passo) {
      const dx = vx - P[k], dy = vy - P[k + 1], di = Math.hypot(dx, dy); if (di < 9) continue;
      const q = Math.abs(dx * P[k + 2] + dy * P[k + 3]) / di; // seno do ângulo entre a linha e a direção do ponto
      if (q < 0.09) { const g = P[k + 4] * (1 - q / 0.09); s += g; if (dx > 0) e += g; else d += g; }
      pe += P[k + 4];
    }
    const eq = Math.min(e, d) / (Math.max(e, d) + 1e-6); // precisa vir dos dois lados
    const t = s / (pe + 1e-6) * (0.35 + 0.65 * eq); V.push([t, vx / w, vy / h]); soma += t;
  }
  V.sort((a, b) => b[0] - a[0]); const med = soma / V.length, [t, x, y] = V[0];
  return { x, y, forca: lim((t / (med + 1e-6) - 1.7) / 1.6) * lim(t * 4) };
}

/** Simetria esquerda/direita, já descontando o que só muda de cima para baixo (céu claro, chão escuro). */
function medirSimetria({ L, det }) {
  const mel = { x: 0.5, forca: 0 }; let en = 0;
  const F = new Float32Array(N);
  for (let y = 0; y < GY; y++) { let m = 0, k = 0; for (let x = 0; x < GX; x++) { m += L[y * GX + x]; k += det[y * GX + x]; } m /= GX; k /= GX; for (let x = 0; x < GX; x++) { const i = y * GX + x; F[i] = (L[i] - m) + (det[i] - k) * 180; en += F[i] * F[i]; } }
  en = Math.sqrt(en / N);
  for (let e = GX - 9; e <= GX + 7; e++) { // eixo em meias células
    let ab = 0, aa = 0, bb = 0, k = 0;
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const o = e - x; if (o <= x || o >= GX || o < 0) continue; const a = F[y * GX + x], b = F[y * GX + o]; ab += a * b; aa += a * a; bb += b * b; k++; }
    if (k < N * 0.28) continue;
    const c = ab / Math.sqrt(aa * bb + 1e-6); if (c > mel.forca) { mel.forca = c; mel.x = (e / 2 + 0.5) / GX; }
  }
  mel.forca = lim((mel.forca - 0.35) / 0.45) * lim((en - 4) / 8); return mel;
}

/** Reflexo na água: o que está abaixo do horizonte espelha o que está acima. */
function medirReflexo({ L, det }, hz) {
  if (hz.forca < 0.2) return 0;
  const e = Math.round(hz.y * GY * 2) - 1; let ab = 0, aa = 0, bb = 0, k = 0, ma = 0, mb = 0;
  const F = i => det[i] * 100 + L[i] * 0.25, par = [];
  for (let y = 0; y < GY; y++) { const o = e - y; if (o <= y || o >= GY || o < 0) continue; for (let x = 0; x < GX; x++) { const a = F(y * GX + x), b = F(o * GX + x); par.push(a, b); ma += a; mb += b; k++; } }
  if (k < N * 0.2) return 0; ma /= k; mb /= k;
  for (let i = 0; i < par.length; i += 2) { const a = par[i] - ma, b = par[i + 1] - mb; ab += a * b; aa += a * a; bb += b * b; }
  return lim((ab / Math.sqrt(aa * bb + 1e-6) - 0.35) / 0.45);
}

/** Topo cortado: o céu aparece só em parte da borda de cima e, no resto, algo mais escuro passa por ela (pico, torre, copa). */
function topoCortado({ L, det, alt }) {
  const ceu = []; let sl = 0, n = 0; for (let x = 0; x < GX; x++) if (alt[x] >= 4) { ceu.push(x); for (let y = 0; y < alt[x]; y++) { sl += L[y * GX + x]; n++; } }
  if (ceu.length < 4) return null; sl /= n;
  let a = -1, m = [0, 0]; for (let x = 0; x <= GX; x++) { const t = x < GX && alt[x] < 2; if (t && a < 0) a = x; if (!t && a >= 0) { if (x - a > m[1] - m[0]) m = [a, x]; a = -1; } }
  const larg = m[1] - m[0]; if (larg < 3 || larg > GX * 0.82) return null;
  const fundo = Math.min(Math.round(GY * 0.6), Math.max(...ceu.map(x => alt[x]))); let le = 0, vao = 0, k = 0;
  for (let x = m[0]; x < m[1]; x++) { for (let y = 0; y < 3; y++) le += L[y * GX + x]; for (let y = 3; y < fundo; y++) { k++; if (Math.abs(L[y * GX + x] - sl) < 8 && det[y * GX + x] < 0.045) vao++; } }
  if (sl - le / larg / 3 < 10 || vao / (k || 1) > 0.25) return null; // nuvem é clara; galho pendurado deixa ver céu embaixo
  return { x: (m[0] + m[1]) / 2 / GX, larg: larg / GX };
}

/** Lado cortado: faixa de outra cor colada numa das bordas, mais alta que larga e de quina reta (farol, tronco, poste, gente de costas). */
function ladoCortado({ L, A, B, alt }) {
  const dE = (i, j) => Math.hypot(0.8 * (L[i] - L[j]), A[i] - A[j], B[i] - B[j]);
  const ve = s => {
    const X = k => s > 0 ? GX - 1 - k : k, W = new Uint8Array(GY);
    for (let y = 0; y < GY; y++) { const b = y * GX + X(0); let k = 1; while (k < 12 && dE(b, y * GX + X(k)) < 8) k++; const d = dE(b, y * GX + X(k + 1)); if (k <= 9 && d > 11 && dE(y * GX + X(Math.max(0, k - 2)), y * GX + X(k + 1)) > d * 0.7) W[y] = k; } // salto de uma vez: céu em degradê não conta
    let mel = null; for (let y = 0; y < GY; y++) { if (!W[y]) continue; let f = y, q = 0, mi = W[y], ma = W[y], so = 0, n = 0, falha = 0; for (; f < GY; f++) { const w = W[f]; if (!w || w > ma + 3 || w + 3 < mi || (f > y && W[f - 1] && dE(f * GX + X(0), (f - 1) * GX + X(0)) > 24)) { if (++falha > 2) break; continue; } if (Math.max(ma, w) - Math.min(mi, w) > 3) break; mi = Math.min(mi, w); ma = Math.max(ma, w); so += w; n++; falha = 0; q = f; } if (n && (!mel || n > mel.n)) mel = { n, y0: y / GY, y1: (q + 1) / GY, larg: so / n / GX }; }
    if (!mel || mel.n < 11 || mel.larg < 0.12 || mel.larg > 0.36 || mel.y0 >= 0.42) return null;
    const ceu = k => alt[X(k)] / GY - mel.y0 >= (mel.y1 - mel.y0) * 0.5, depois = Math.round(mel.larg * GX) + 2; // se a faixa é céu e o vizinho não, o cortado é o vizinho; céu com céu de outra cor é parede lisa contra o céu
    return ceu(0) && !ceu(depois) ? null : { ...mel, lado: s };
  }, e = ve(-1), d = ve(1); return e && d ? null : e || d; // dos dois lados é moldura, não defeito
}

/** Céu: região lisa e clara que desce do topo. */
function acharCeu({ L, A, B, det, sat, verde, azul, alt }, luz) {
  let tot = 0, cel = 0, sC = 0, sC2 = 0, sL = 0, est = 0, ca = 0, cb = 0, ca2 = 0, cb2 = 0, colunas = 0;
  for (let x = 0; x < GX; x++) {
    let y = 0, pl = L[x];
    for (; y < GY * 0.85; y++) {
      const i = y * GX + x;
      const liso = det[i] < 0.045 + 0.02 * (y < 3), plausivel = verde[i] < 0.02 + 0.05 * Math.max(0, azul[i]) && L[i] > Math.max(14, luz.p50 * 60);
      if (!liso || !plausivel || Math.abs(L[i] - pl) > 16) break; pl = L[i];
      cel++; sL += L[i]; const c = Math.hypot(A[i], B[i]); sC += c; sC2 += c * c; ca += A[i]; cb += B[i]; ca2 += A[i] ** 2; cb2 += B[i] ** 2; if (L[i] > 97) est++;
    }
    tot += y; alt[x] = y; if (y > 2) colunas++;
  }
  const frac = tot / N;
  if (cel < 24 || colunas < GX * 0.45) return { frac: colunas < GX * 0.45 ? 0 : frac, colorido: 0, estouro: 0, quente: 0, L: 0 };
  const varia = Math.sqrt(Math.max(0, ca2 / cel - (ca / cel) ** 2) + Math.max(0, cb2 / cel - (cb / cel) ** 2));
  return { frac, L: sL / cel / 100, colorido: lim((sC / cel - 6) / 30) * 0.65 + lim(varia / 12) * 0.35, estouro: est / cel, quente: cb / cel };
}

function fracao({ L, A, B }, f) { let n = 0; for (let i = 0; i < N; i++) if (f(L[i], A[i], B[i])) n++; return n / N; }
/** Laranja e rosa de fim de tarde perto do horizonte ou no alto do quadro. */
function brasa({ L, A, B, det }, hz) {
  const y0 = hz.forca > 0.25 ? Math.max(0, Math.round(hz.y * GY) - 9) : 0, y1 = hz.forca > 0.25 ? Math.min(GY, Math.round(hz.y * GY) + 1) : Math.round(GY * 0.45); let n = 0;
  for (let y = y0; y < y1; y++) for (let x = 0; x < GX; x++) { const i = y * GX + x; if (L[i] > 28 && A[i] > 9 && B[i] > 6 && det[i] < 0.07) n++; }
  return n / N;
}

/** Quão uniforme é a textura do quadro inteiro (parede de azulejo, grama, tecido). */
function medirTextura({ det }) {
  let m = 0, v = 0; for (let i = 0; i < N; i++) m += det[i]; m /= N; for (let i = 0; i < N; i++) v += (det[i] - m) ** 2;
  return lim((m - 0.03) / 0.06) * lim(1.25 - Math.sqrt(v / N) / (m + 1e-6));
}

/** Nitidez e ruído de um recorte em resolução nativa (RGBA). */
export function nitidez(px, w, h) {
  const n = w * h, Y = new Float32Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) Y[i] = 0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2];
  const B = 8, blocos = []; let lv = 0, q = 0, m = 0, v = 0;
  for (let i = 0; i < n; i++) m += Y[i]; m /= n; for (let i = 0; i < n; i++) v += (Y[i] - m) ** 2; v /= n;
  for (let by = 1; by + B < h; by += B) for (let bx = 1; bx + B < w; bx += B) {
    let s = 0, k = 0; for (let y = by; y < by + B; y++) for (let x = bx; x < bx + B; x++) { const i = y * w + x, l = 4 * Y[i] - Y[i - 1] - Y[i + 1] - Y[i - w] - Y[i + w]; s += l * l; k++; }
    blocos.push(s / k); lv += s; q += k;
  }
  blocos.sort((a, b) => a - b); const liso = blocos[(blocos.length * 0.1) | 0] || 0;
  const ruido = Math.sqrt(liso / 20); // o Laplaciano soma 20 vezes a variância do ruído
  const lap = Math.max(0, lv / q - liso);
  return { ruido: ruido / 255, foco: Math.sqrt(lap / (v + 20)) }; // ~0,1 borrado, >0,35 nítido
}

/** Luz de um rosto: metade esquerda e direita da imagem, média, estouro e dureza. px já recortado no rosto. */
export function luzRosto(px, w, h) {
  let e = 0, d = 0, ne = 0, nd = 0, est = 0, s = 0, s2 = 0, n = 0, topo = 0, nt = 0, meio = 0, nm = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w - 0.5, v = (y + 0.5) / h - 0.5; if (u * u / 0.17 + v * v / 0.22 > 1) continue; // elipse do rosto
    const j = (y * w + x) * 4, Yv = (0.2126 * LIN[px[j]] + 0.7152 * LIN[px[j + 1]] + 0.0722 * LIN[px[j + 2]]);
    if (u < -0.06) { e += Yv; ne++; } else if (u > 0.06) { d += Yv; nd++; }
    if (px[j] > 250 && px[j + 1] > 240) est++;
    if (v < -0.18) { topo += Yv; nt++; } else if (v > -0.12 && v < 0.02) { meio += Yv; nm++; }
    const g = Math.sqrt(Yv); s += g; s2 += g * g; n++;
  }
  e /= ne || 1; d /= nd || 1; const m = s / (n || 1);
  return { media: m, esq: e, dir: d, razao: (Math.max(e, d) + 0.004) / (Math.min(e, d) + 0.004), lado: e > d ? -1 : 1, estouro: est / (n || 1), dureza: Math.sqrt(Math.max(0, s2 / (n || 1) - m * m)) / (m + 0.02), testa: (topo / (nt || 1) + 0.004) / (meio / (nm || 1) + 0.004) };
}

/** Algo em pé saindo da cabeça (poste, galho, quina): procura uma borda vertical contínua no trecho logo acima dela. */
export function colunaAcima(px, w, h) {
  const Y = new Float32Array(w * h); for (let i = 0, j = 0; i < Y.length; i++, j += 4) Y[i] = (0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2]) / 255;
  let m = 0; for (let x = Math.round(w * 0.28); x < w * 0.72; x++) {
    let s = 0, n = 0; for (let y = 1; y < h - 1; y++) { const g = Y[y * w + x + 1] - Y[y * w + x - 1]; s += g; if (Math.abs(g) > 0.05) n++; }
    const c = Math.abs(s) / (h - 2) * (n / (h - 2)); if (c > m) m = c; // precisa ir de cima a baixo, sempre para o mesmo lado
  }
  return lim((m - 0.05) / 0.09);
}
