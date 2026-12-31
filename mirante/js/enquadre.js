/* Enquadramento: procura, dentro do que a lente vê, o recorte que um fotógrafo escolheria.
   Funções puras. Recorte e caixas em coordenadas 0..1 do quadro inteiro, já de pé. */

const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const sino = (d, s) => Math.exp(-(d * d) / (2 * s * s));
const cauda = (d, s) => 1 / (1 + (d * d) / (2.2 * s * s)); // cai devagar: longe do ideal ainda aponta o caminho
const PESSOA = new Set(['retrato', 'selfie', 'corpo', 'cenario']);
const ABERTAS = new Set(['paisagem', 'mar', 'por_do_sol']);

/** Tamanho do recorte: escala 1 é o maior que cabe na proporção pedida. prop = largura/altura do quadro inteiro; razao = largura/altura do recorte. */
export function tamanho(prop, razao, escala = 1) {
  const r = razao / prop; // razão em unidades normalizadas
  return r >= 1 ? { w: 1 / escala, h: 1 / r / escala } : { w: r / escala, h: 1 / escala };
}

/** Nota de composição de um recorte (0..1) e as partes que a formam. */
export function pontuar(C, c, v, esc = 1) {
  const rx = x => (x - C.x) / C.w, ry = y => (y - C.y) / C.h;
  if (PESSOA.has(c.tipo)) return pessoa(C, c, v, esc, rx, ry);
  if (c.tipo === 'grupo') return grupo(C, c, v, esc, rx, ry);
  if (ABERTAS.has(c.tipo)) return aberta(C, c, v, esc, rx, ry);
  if (c.tipo === 'predio' || c.tipo === 'interior' || c.tipo === 'show') return geometria(C, c, v, esc, rx, ry);
  return assunto(C, c, v, esc, rx, ry);
}

const TOPO_CABELO = 0.42; // o cabelo passa do topo do rosto detectado em ~40% da altura dele

function pessoa(C, c, v, esc, rx, ry) {
  const r = c.rostos[0], s = c.sujeito, b = s.box, f = s.foco;
  const fh = r ? r.box.h : Math.min(b.h * 0.13, 0.2), topo = Math.min(b.y, r ? r.box.y - fh * TOPO_CABELO : b.y);
  const ex = rx(f.x), ey = ry(f.y), ch = fh / C.h, topoR = ry(Math.max(0, topo)), baseR = ry(b.y + b.h);
  let tam, alt;
  if (c.tipo === 'corpo') {
    const ph = (b.y + b.h - topo) / C.h; tam = cauda(Math.log(ph / 0.76), 0.17); alt = sino(topoR - 0.11, 0.055) * 0.55 + sino(baseR - 0.92, 0.045) * 0.45;
  } else if (c.tipo === 'cenario') {
    const ph = b.h / C.h; tam = cauda(Math.log(ph / 0.3), 0.45); alt = Math.max(sino(ry(b.y + b.h / 2) - 0.64, 0.1), sino(ry(b.y + b.h / 2) - 0.5, 0.06) * 0.7);
  } else {
    // três jeitos clássicos: rosto, busto e meio corpo
    const J = c.tipo === 'selfie' ? [[0.42, 0.42], [0.3, 0.37]] : [[0.36, 0.40], [0.245, 0.36], [0.165, 0.30]];
    let m = -1; for (const [t, e] of J) { const n = sino(Math.log(ch / t), 0.17) + 0.8 * sino(ey - e, 0.05); if (n > m) { m = n; tam = cauda(Math.log(ch / t), 0.17); alt = Math.max(sino(ey - e, 0.05), 0.4 * cauda(ey - e, 0.12)); } }
  }
  // de lado: espaço para onde a pessoa olha
  const olha = r ? lim((r.olhaX || 0) * 1.6, -1, 1) : 0;
  const lados = Math.abs(olha) > 0.3 ? [0.5 - 0.13 * Math.sign(olha)] : c.tipo === 'cenario' ? [0.34, 0.66] : [0.5, 0.36, 0.64];
  let lado = 0; for (const [i, x] of lados.entries()) lado = Math.max(lado, sino(ex - x, 0.05) * (lados.length > 1 && i ? 0.94 : 1));
  if (Math.abs(olha) > 0.3) lado = Math.max(lado, sino(ex - 0.5, 0.05) * 0.72);
  // bordas: cabeça cortada, corte em junta, resto do corpo encostando
  let borda = 1; const colado = ch > 0.33;
  if (topoR < 0.02 && topo > 0.004) borda -= colado ? 0.12 : lim(0.25 + (0.02 - topoR) * 6);
  if (c.tipo !== 'corpo' && c.tipo !== 'cenario' && c.pose) for (const [i, p] of [[25, 0.3], [26, 0.3], [27, 0.4], [28, 0.4], [15, 0.14], [16, 0.14], [13, 0.1], [14, 0.1]]) { const j = c.pose[i]; if (j.v > 0.5 && Math.abs(ry(j.y) - 1) < 0.05 && rx(j.x) > 0 && rx(j.x) < 1) borda -= p; }
  if ((c.tipo === 'corpo' || c.tipo === 'cenario') && baseR > 0.985) borda -= 0.45;
  const mx0 = rx(b.x), mx1 = rx(b.x + b.w); if (c.tipo === 'corpo' || c.tipo === 'cenario') { if (mx0 < 0.02) borda -= 0.25; if (mx1 > 0.98) borda -= 0.25; }
  if (ex < 0.12 || ex > 0.88) borda -= 0.5;
  const semOlho = c.tipo === 'corpo' || c.tipo === 'cenario' ? lim((0.03 - topoR) * 12) : lim((0.14 - ey) * 9); // olho ou cabeça fora do quadro estraga a foto inteira
  for (const g of c.figurantes || []) { const x0 = rx(g.box.x), x1 = rx(g.box.x + g.box.w); if ((x0 < 0 && x1 > 0.02) || (x1 > 1 && x0 < 0.98)) borda -= 0.12; }
  borda = lim(borda);
  // horizonte cortando cabeça ou pescoço
  let linha = 1; if (v.horizonte.forca > 0.35) { const h = ry(v.horizonte.y), q0 = ry(topo), q1 = ry(f.y + fh * 0.95); if (h > q0 && h < q1) linha = 0.55; }
  const p = { tamanho: tam * (1 - 0.6 * semOlho), altura: alt * (1 - semOlho), lado: lado * (1 - 0.6 * semOlho), borda: borda * (1 - semOlho), linha };
  return junta(p, { tamanho: 0.3, altura: 0.26, lado: 0.2, borda: 0.2, linha: 0.04 }, esc, c.tipo === 'cenario' ? 0.05 : 0.02);
}

function grupo(C, c, v, esc, rx, ry) {
  const b = c.sujeito.box, x0 = rx(b.x), x1 = rx(b.x + b.w), ey = ry(c.sujeito.foco?.y ?? b.y + b.h * 0.15);
  const larg = x1 - x0, tam = cauda(Math.log(Math.max(larg / 0.82, 0.01)), 0.22), alt = Math.max(sino(ey - 0.36, 0.07), sino(ey - 0.28, 0.06) * 0.9), lado = sino((x0 + x1) / 2 - 0.5, 0.05);
  let borda = 1; if (x0 < 0.02) borda -= 0.4; if (x1 > 0.98) borda -= 0.4;
  for (const r of c.rostos) { const u = rx(r.cx), t = ry(r.box.y - r.box.h * 0.3); if (u < 0.07 || u > 0.93) borda -= 0.3; if (t < 0.01) borda -= ry(r.olhosY ?? r.box.y + r.box.h * 0.4) < 0.05 ? 0.8 : 0.25; }
  return junta({ tamanho: tam, altura: alt, lado, borda: lim(borda) }, { tamanho: 0.28, altura: 0.24, lado: 0.2, borda: 0.28 }, esc, 0.03);
}

const IDEAL = { comida: 0.84, pet: 0.66, detalhe: 0.6, objeto: 0.58, veiculo: 0.8, documento: 0.9, padrao: 1.6 };
function assunto(C, c, v, esc, rx, ry) {
  if (c.tipo === 'padrao') return junta({ tamanho: 1, altura: 1, lado: 1, borda: 1 }, { tamanho: 0.3, altura: 0.2, lado: 0.2, borda: 0.3 }, esc, 0.02);
  const s = c.sujeito, b = s.box, x0 = rx(b.x), x1 = rx(b.x + b.w), y0 = ry(b.y), y1 = ry(b.y + b.h), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const cheio = Math.max(x1 - x0, y1 - y0), tam = cauda(Math.log(Math.max(cheio, 0.01) / (IDEAL[c.tipo] || 0.6)), 0.26);
  let lado, alt;
  if (c.tipo === 'pet') { const fx = rx(s.foco.x), fy = ry(s.foco.y); alt = sino(fy - 0.38, 0.09); lado = Math.max(sino(fx - 0.5, 0.06), sino(fx - 0.36, 0.05) * 0.95, sino(fx - 0.64, 0.05) * 0.95); }
  else {
    // centro para prato e papel; terços também servem para objeto e flor
    const P = c.tipo === 'comida' || c.tipo === 'documento' ? [[0.5, 0.5, 1], [0.5, 0.55, 1]] : [[0.5, 0.5, 0.96], [0.36, 0.42, 1], [0.64, 0.42, 1], [0.36, 0.6, 0.98], [0.64, 0.6, 0.98], [0.5, 0.42, 0.96]];
    let m = -1; for (const [x, y, k] of P) { const a = sino(cx - x, 0.07) * k, e = sino(cy - y, 0.08) * k; if (a + e > m) { m = a + e; lado = a; alt = e; } }
  }
  // cortar o assunto só é defeito quando dava para não cortar
  let borda = 1; const corte = (d, livre) => livre ? lim((0.025 - d) * 7, 0, 0.3) : 0;
  borda -= corte(x0, b.x > 0.01) + corte(1 - x1, b.x + b.w < 0.99) + corte(y0, b.y > 0.01) + corte(1 - y1, b.y + b.h < 0.99);
  if (cheio > 1) borda -= lim((esc - 1) * 0.7, 0, 0.6); // já não cabe: aproximar só corta mais
  if (c.tipo === 'pet' && s.foco.tam) { const m = s.foco.tam * 0.55, a = rx(s.foco.x) - m / C.w * (v.prop ? 1 / v.prop : 1) * 0.6, z = 2 * rx(s.foco.x) - a; if (a < 0.02 || z > 0.98) borda -= 0.45; } // a cabeça não pode sair
  if (c.tipo === 'comida') borda = 0.45 + borda * 0.55; // prato cortado também é linguagem
  return junta({ tamanho: tam, altura: alt, lado, borda: lim(borda) }, { tamanho: 0.32, altura: 0.2, lado: 0.24, borda: 0.24 }, esc, 0.025);
}

const COISA = new Set(['boat', 'car', 'bus', 'truck', 'train', 'airplane', 'bicycle', 'motorcycle', 'person', 'dog', 'cat', 'horse', 'cow', 'sheep', 'bird', 'bench', 'umbrella', 'chair', 'surfboard', 'kite']);
/** Coisas reconhecidas na cena que o olho estranha ver pela metade: barco, carro, banco, bicho. */
export const coisas = v => (v.objetos || []).filter(o => COISA.has(o.nome) && o.conf >= (o.nome === 'person' ? 0.6 : 0.38) && o.box.w < 0.7 && o.box.w * o.box.h > 0.012 && o.box.w * o.box.h < 0.4);

function aberta(C, c, v, esc, rx, ry) {
  const hz = v.horizonte, m = v.massa; let alt = 0.7, lado = 0.75;
  if (hz.forca > 0.2) {
    const h = ry(hz.y), bonito = v.ceu.colorido > 0.4 || c.tipo === 'por_do_sol';
    const alvos = v.reflexo > 0.45 ? [[0.5, 1], [0.38, 0.8], [0.64, 0.8]] : bonito ? [[0.66, 1], [0.72, 0.95], [0.34, 0.75]] : [[0.36, 1], [0.3, 0.95], [0.66, 0.85]];
    alt = 0; for (const [y, k] of alvos) alt = Math.max(alt, sino(h - y, 0.055) * k);
    if (h < 0.06 || h > 0.94) alt = Math.min(alt, 0.3);
    alt = 0.7 * (1 - hz.forca) + alt * hz.forca;
  }
  if (v.fuga.forca > 0.45) { const x = rx(v.fuga.x); lado = Math.max(sino(x - 0.5, 0.06), sino(x - 0.36, 0.05) * 0.95, sino(x - 0.64, 0.05) * 0.95); }
  else if (v.simetria.forca > 0.6) lado = sino(rx(v.simetria.x) - 0.5, 0.06);
  else if (m.forca > 0.35 && m.area < 0.22) { const x = rx(m.cx); lado = Math.max(sino(x - 0.34, 0.06), sino(x - 0.66, 0.06), sino(x - 0.5, 0.06) * 0.72); lado = 0.7 * (1 - m.forca) + lado * m.forca; }
  let borda = 1 - pesoNaBorda(C, v) * 0.5;
  for (const { box: b } of coisas(v)) { const x0 = rx(b.x), x1 = rx(b.x + b.w), y0 = ry(b.y), y1 = ry(b.y + b.h); if (x1 > 0.02 && x0 < 0.98 && y1 > 0.02 && y0 < 0.98 && (x0 < -0.01 || x1 > 1.01 || y0 < -0.01 || y1 > 1.01)) borda -= 0.5; } // o recorte não corta o barco ao meio
  borda = lim(borda);
  return junta({ tamanho: 1, altura: alt, lado, borda }, { tamanho: 0.12, altura: 0.38, lado: 0.32, borda: 0.18 }, esc, 0.22);
}

function geometria(C, c, v, esc, rx, ry) {
  let lado = 0.6, alt = 0.75;
  const sim = v.simetria, fu = v.fuga, b = c.sujeito.box;
  if (sim.forca > 0.45) lado = 0.6 * (1 - sim.forca) + sino(rx(sim.x) - 0.5, 0.045) * sim.forca;
  if (fu.forca > 0.4) { const x = rx(fu.x), y = ry(fu.y); lado = Math.max(lado, sino(x - 0.5, 0.05), sino(x - 0.36, 0.05) * 0.92, sino(x - 0.64, 0.05) * 0.92); alt = Math.max(sino(y - 0.5, 0.1), sino(y - 0.38, 0.08), sino(y - 0.62, 0.08)); }
  if (sim.forca <= 0.45 && fu.forca <= 0.4) { const x = rx(b.x + b.w / 2), y = ry(b.y + b.h / 2); lado = Math.max(sino(x - 0.5, 0.07) * 0.95, sino(x - 0.36, 0.06), sino(x - 0.64, 0.06)); alt = Math.max(sino(y - 0.5, 0.12), sino(y - 0.4, 0.1)); }
  const topo = ry(b.y); let borda = 1; if (b.y > 0.015 && topo < 0.03) borda -= 0.35; borda -= pesoNaBorda(C, v) * 0.3;
  return junta({ tamanho: 1, altura: alt, lado, borda: lim(borda) }, { tamanho: 0.1, altura: 0.25, lado: 0.4, borda: 0.25 }, esc, 0.13);
}

/** Coisa chamativa encostada na borda do recorte rouba o olhar. */
function pesoNaBorda(C, v) {
  const GX = 24, GY = 32, S = v.sal; if (!S) return 0; let s = 0, n = 0;
  const x0 = Math.floor(C.x * GX), x1 = Math.min(GX - 1, Math.ceil((C.x + C.w) * GX) - 1), y0 = Math.floor(C.y * GY), y1 = Math.min(GY - 1, Math.ceil((C.y + C.h) * GY) - 1);
  for (let y = Math.max(0, y0); y <= y1; y++) { for (const x of [Math.max(0, x0), x1]) { s += Math.max(0, S[y * GX + x] - 0.45); n++; } }
  return lim(s / (n || 1) * 5);
}

/** Quanto do recorte é liso e sem cor (0..1). Com um assunto pequeno e claro, o vazio vira respiro e não conta. */
export function vazio(C, v) {
  const GX = 24, GY = 32, S = v.liso; if (!S) return 0; let s = 0, n = 0;
  for (let y = Math.max(0, Math.round(C.y * GY)); y < Math.min(GY, Math.round((C.y + C.h) * GY)); y++) for (let x = Math.max(0, Math.round(C.x * GX)); x < Math.min(GX, Math.round((C.x + C.w) * GX)); x++) { s += S[y * GX + x]; n++; }
  return s / (n || 1);
}

function junta(p, pesos, esc, custoZoom) {
  let s = 0, t = 0; for (const k in pesos) { s += (p[k] ?? 1) * pesos[k]; t += pesos[k]; }
  return { nota: lim(s / t - custoZoom * (esc - 1) - Math.max(0, esc - 2.2) * 0.15), partes: p };
}

/** Procura o melhor recorte.
    op: {prop, razao, escMin, escMax, folga, folgaY}. Com folga > 0 o recorte pode sair do quadro (serve para saber para onde mirar). */
export function melhorQuadro(c, v, op) {
  const { prop = 0.75, razao = 0.75, escMin = 1, escMax = 2.6, folga = 0, folgaY = folga, passos = 9 } = op;
  let mel = null; const escs = [];
  for (let e = escMin; e <= escMax + 1e-6; e *= 1.12) escs.push(e);
  if (escs[escs.length - 1] < escMax - 0.02) escs.push(escMax);
  const testa = (e, x, y) => {
    const t = tamanho(prop, razao, e), C = { x, y, w: t.w, h: t.h }, r = pontuar(C, c, v, e);
    const fora = folga > 0 ? 1 - Math.max(0, Math.min(1, x + t.w) - Math.max(0, x)) * Math.max(0, Math.min(1, y + t.h) - Math.max(0, y)) / (t.w * t.h) : 0; // o que a lente ainda não vê é aposta
    r.nota = Math.max(0, r.nota - 0.05 * Math.hypot(x + t.w / 2 - 0.5, y + t.h / 2 - 0.5) - 0.22 * fora); // no empate, fica perto do centro
    if (!mel || r.nota > mel.nota) mel = { ...C, escala: e, nota: r.nota, partes: r.partes };
  };
  for (const e of escs) {
    const t = tamanho(prop, razao, e), a = -folga, ay = -folgaY, bx = 1 - t.w + folga, by = 1 - t.h + folgaY;
    for (let i = 0; i < passos; i++) for (let j = 0; j < passos; j++) testa(e, bx - a < 1e-4 ? (1 - t.w) / 2 : a + (bx - a) * i / (passos - 1), by - ay < 1e-4 ? (1 - t.h) / 2 : ay + (by - ay) * j / (passos - 1));
  }
  // refina em volta do vencedor
  for (let d = 0.05; d > 0.004; d /= 2) for (const [dx, dy, de] of [[-d, 0, 0], [d, 0, 0], [0, -d, 0], [0, d, 0], [0, 0, -d], [0, 0, d]]) {
    const e = lim(mel.escala * (1 + de), escMin, escMax), t = tamanho(prop, razao, e), cx = mel.x + mel.w / 2 + dx, cy = mel.y + mel.h / 2 + dy;
    testa(e, lim(cx - t.w / 2, -folga, Math.max(-folga, 1 - t.w + folga)), lim(cy - t.h / 2, -folgaY, Math.max(-folgaY, 1 - t.h + folgaY)));
  }
  return mel;
}

/** Recorte parado no centro, para comparar ou quando o automático está desligado. */
export function quadroCentral(prop, razao, escala = 1) { const t = tamanho(prop, razao, escala); return { x: (1 - t.w) / 2, y: (1 - t.h) / 2, w: t.w, h: t.h, escala }; }
