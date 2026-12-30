'use strict';
// Modelo 3D pixelado: transforma a figura de uma peça (foto recortada ou molde) em cubos coloridos com volume.
// A silhueta é inflada como tecido vestido e cada cubo leva a cor daquele ponto. Desenha em canvas comum, sem WebGL.
{
  // Quanto o volume é mais raso que redondo: tronco é achatado, perna é quase um tubo.
  const VOLUME = { cima: .62, baixo: .82, corpo: .64, camada: .66, pes: .74, acc: .5 };
  const VOL_TIPO = { chinelo: .3, short: .78, saia: .72, cinto: .4, relogio: .34, oculos: .3, joia: .5, bone: 1, bolsa: .62 };
  const LADO = { cima: 84, camada: 84, corpo: 96, baixo: 92, pes: 72, acc: 56 };
  const lim = (v, a, b) => v < a ? a : v > b ? b : v;
  const tela = (w, h) => { const d = document.createElement('canvas'); d.width = w; d.height = h; return d; };
  const acaso = (x, y) => { let n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 7, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 - .5; };
  function onda(x, y) { // ruído macio, para as dobras do tecido
    const a = Math.floor(x), b = Math.floor(y), s = t => t * t * (3 - 2 * t), u = s(x - a), v = s(y - b);
    return (acaso(a, b) * (1 - u) + acaso(a + 1, b) * u) * (1 - v) + (acaso(a, b + 1) * (1 - u) + acaso(a + 1, b + 1) * u) * v;
  }

  function amostrar(fonte, w, h, W, H) { // reduz pela média: cada cubo fica com a cor do pedaço que representa
    let c = tela(w, h); c.getContext('2d').drawImage(fonte, 0, 0, w, h);
    while (c.width > W * 2 && c.height > H * 2) { const d = tela(Math.ceil(c.width / 2), Math.ceil(c.height / 2)); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); c = d; }
    const d = tela(W, H), x = d.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
    return x.getImageData(0, 0, W, H).data;
  }
  function labRgb(L, a, b) {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    const g = v => lim(255 * (v <= .0031308 ? 12.92 * Math.max(0, v) : 1.055 * v ** (1 / 2.4) - .055), 0, 255);
    return [g(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), g(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), g(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)];
  }
  // Agrupa os tons em poucas cores e puxa cada cubo para a do seu grupo: blocos limpos, sem o chuvisco da foto.
  function paleta(L, idx, k, forca) {
    const ord = [...idx].sort((a, b) => L[a * 3] - L[b * 3]), cs = [], qual = new Map();
    for (let i = 0; i < k; i++) { const j = ord[Math.floor((i + .5) / k * ord.length)]; cs.push([L[j * 3], L[j * 3 + 1], L[j * 3 + 2], 0]); }
    for (let volta = 0; volta < 8; volta++) {
      const s = cs.map(() => [0, 0, 0, 0]);
      for (const i of idx) { let m = 0, md = 9; for (let q = 0; q < k; q++) { const a = L[i * 3] - cs[q][0], b = (L[i * 3 + 1] - cs[q][1]) * 1.8, c = (L[i * 3 + 2] - cs[q][2]) * 1.8, d = a * a + b * b + c * c; if (d < md) { md = d; m = q; } } qual.set(i, m); const t = s[m]; t[0] += L[i * 3]; t[1] += L[i * 3 + 1]; t[2] += L[i * 3 + 2]; t[3]++; }
      s.forEach((t, q) => { if (t[3]) cs[q] = [t[0] / t[3], t[1] / t[3], t[2] / t[3], t[3] / idx.length]; else cs[q][3] = 0; });
    }
    if (forca) for (const i of idx) { const c = cs[qual.get(i)]; for (let q = 0; q < 3; q++) L[i * 3 + q] += (c[q] - L[i * 3 + q]) * forca; }
    return cs;
  }

  // Bordas que são abertura (gola, cintura, barra, cano): ali o tecido não fecha, continua como tubo.
  function aberturas(dentro, W, H, tipo, vaga) {
    const topo = new Uint8Array(W * H), base = new Uint8Array(W * H); let sx = 0, sn = 0, yb = 0;
    for (let y = H >> 1; y < H; y++) for (let x = 0; x < W; x++) if (dentro[y * W + x]) { sx += x; sn++; }
    const cx = sn ? sx / sn : W / 2, perto = (x, f) => Math.abs(x - cx) < W * f;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (perto(x, .2) && dentro[y * W + x]) yb = y;
    const lado = W / H, calcado = ['tenis', 'sapato', 'bota'].includes(tipo) && lado > (tipo === 'bota' ? .8 : 1.35);
    const ehTopo = vaga === 'baixo' ? (x, y) => y < H * .08 : ['cima', 'camada', 'corpo'].includes(vaga) ? (x, y) => perto(x, .17) && y < H * (vaga === 'corpo' ? .16 : .26) : calcado ? (x, y) => y < H * .2 : () => false;
    const ehBase = vaga === 'baixo' ? (x, y) => y > H * .84 : ['cima', 'camada', 'corpo'].includes(vaga) ? (x, y) => perto(x, .34) && y > yb - H * .1 : tipo === 'bone' ? (x, y) => y > H * .6 : () => false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!dentro[i]) continue; if ((!y || !dentro[i - W]) && ehTopo(x, y)) topo[i] = 1; if ((y === H - 1 || !dentro[i + W]) && ehBase(x, y)) base[i] = 1; }
    return { topo, base };
  }

  // fonte: imagem ou canvas já recortado. op: { tipo, estampa, cor: tom exato da cor principal, prop: largura/altura, par, foto }
  function criar(fonte, op) {
    const vaga = TIPO[op.tipo]?.vaga || 'cima', fw = fonte.naturalWidth || fonte.width, fh = fonte.naturalHeight || fonte.height, prop = lim(op.prop || fw / fh, .2, 5);
    const N = LADO[vaga], W = Math.max(8, Math.round(prop >= 1 ? N : N * prop)), H = Math.max(8, Math.round(prop >= 1 ? N / prop : N)), n = W * H;
    const d = amostrar(fonte, fw, fh, W, H), dentro = new Uint8Array(n), L = new Float32Array(n * 3), idx = [];
    for (let i = 0; i < n; i++) dentro[i] = d[i * 4 + 3] > 118 ? 1 : 0;
    const viz = (a, i) => { const x = i % W; return (x ? a[i - 1] : 0) + (x < W - 1 ? a[i + 1] : 0) + (a[i - W] || 0) + (a[i + W] || 0); };
    for (let i = 0; i < n; i++) if (dentro[i] && !viz(dentro, i)) dentro[i] = 0;
    for (let i = 0; i < n; i++) if (dentro[i]) { const l = Motor.rgbLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); L[i * 3] = l[0]; L[i * 3 + 1] = l[1]; L[i * 3 + 2] = l[2]; idx.push(i); }
    if (!idx.length) return null;
    if (op.foto && op.estampa === 'lisa' && ['short', 'calca', 'jeans'].includes(op.tipo)) { // resto do fundo preso entre as pernas: sai pela cor, de baixo para cima
      const meio = q => { const v = idx.map(i => L[i * 3 + q]).sort((a, b) => a - b); return v[v.length >> 1]; }, [a, b, c] = [meio(0), meio(1), meio(2)], longe = i => Math.hypot((L[i * 3] - a) * .7, (L[i * 3 + 1] - b) * 1.5, (L[i * 3 + 2] - c) * 1.5) > .085, g = [], visto = new Uint8Array(n);
      const entra = i => { const x = i % W; if (i >= 0 && i < n && !visto[i] && dentro[i] && x > W * .28 && x < W * .72 && i > n * .3 && longe(i)) { visto[i] = 1; g.push(i); } };
      for (let i = 0; i < n; i++) if (dentro[i] && (i >= n - W || !dentro[i + W])) entra(i);
      for (let q = 0; q < g.length; q++) for (const j of [g[q] - 1, g[q] + 1, g[q] - W, g[q] + W]) entra(j);
      if (g.length < idx.length * .16) { for (const i of g) dentro[i] = 0; const v = idx.filter(i => dentro[i]); idx.length = 0; idx.push(...v); }
    }
    if (op.foto) { // furo minúsculo é falha do recorte: fecha com a cor de quem está em volta
      const visto = new Uint8Array(n), enche = s => { const g = [s]; visto[s] = 1; let fora = false; for (let q = 0; q < g.length; q++) { const i = g[q], x = i % W; if (!x || x === W - 1 || i < W || i >= n - W) fora = true; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !dentro[j] && !visto[j]) { visto[j] = 1; g.push(j); } } return fora ? null : g; }, lim1 = idx.length * .012;
      for (let i = 0; i < n; i++) if (!dentro[i] && !visto[i]) { const g = enche(i); if (!g || g.length > lim1) continue; let s = [0, 0, 0], q = 0; for (const j of g) for (const v of [j - 1, j + 1, j - W, j + W]) if (dentro[v]) { q++; for (let c = 0; c < 3; c++) s[c] += L[v * 3 + c]; } for (const j of g) { for (let c = 0; c < 3; c++) L[j * 3 + c] = s[c] / q; idx.push(j); } for (const j of g) dentro[j] = 1; }
      idx.sort((a, b) => a - b);
    }
    // borda da foto traz um resto do fundo: usa a cor do vizinho de dentro
    if (op.foto) { const o = L.slice(); for (const i of idx) if (viz(dentro, i) < 4) { const x = i % W; let s = [0, 0, 0], q = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const j = i + b * W + a; if (x + a < 0 || x + a >= W || !dentro[j] || viz(dentro, j) < 4) continue; q++; for (let c = 0; c < 3; c++) s[c] += o[j * 3 + c]; } if (q) for (let c = 0; c < 3; c++) L[i * 3 + c] = s[c] / q; } }

    // cor exata: leva o tom que domina a foto até o tom certo, sem perder dobra nem estampa
    const cs = paleta(L, idx, op.foto ? op.estampa === 'lisa' ? 7 : 12 : 6, op.foto ? .7 : 0), alvo = op.cor ? Motor.lab(op.cor) : null;
    const longe = c => alvo ? Math.hypot((c[0] - alvo[0]) * .6, (c[1] - alvo[1]) * 1.4, (c[2] - alvo[2]) * 1.4) : 0;
    const vivos = cs.filter(c => c[3] > .06), chefe = (vivos.length ? vivos : cs).slice().sort((a, b) => longe(a) - a[3] * .3 - longe(b) + b[3] * .3)[0];
    let fam = [0, 0, 0, 0]; for (const c of cs) if (c[3] && Math.hypot((c[0] - chefe[0]) * .5, c[1] - chefe[1], c[2] - chefe[2]) < .07) for (let q = 0; q < 4; q++) fam[q] += q < 3 ? c[q] * c[3] : c[3];
    const med = [fam[0] / fam[3], fam[1] / fam[3], fam[2] / fam[3]], fim = alvo && op.foto ? alvo : med;
    if (alvo && op.foto) for (const i of idx) { const p = Math.exp(-((L[i * 3 + 1] - med[1]) ** 2 + (L[i * 3 + 2] - med[2]) ** 2) / .009 - (L[i * 3] - med[0]) ** 2 / .12); for (let q = 0; q < 3; q++) L[i * 3 + q] += (alvo[q] - med[q]) * p; }

    // volume: membrana presa na silhueta; a raiz dá seção redonda em manga, tronco e perna
    const { topo, base } = aberturas(dentro, W, H, op.tipo, vaga), u = new Float32Array(n), k = VOL_TIPO[op.tipo] ?? VOLUME[vaga];
    for (let volta = 0; volta < 140; volta++) for (const i of idx) { const x = i % W, livre = topo[i] + base[i]; u[i] += 1.82 * (((x ? u[i - 1] : 0) + (x < W - 1 ? u[i + 1] : 0) + (topo[i] ? 0 : u[i - W] || 0) + (base[i] ? 0 : u[i + W] || 0) + 2) / (4 - livre) - u[i]); }
    const h = new Float32Array(n), z = new Uint8Array(n), jeans = op.tipo === 'jeans', trico = op.tipo === 'sueter', pano = vaga !== 'pes' && vaga !== 'acc'; let zm = 1;
    for (const i of idx) { h[i] = Math.sqrt(Math.max(0, u[i])) * k; z[i] = Math.max(1, Math.round(h[i])); if (z[i] > zm) zm = z[i]; if (pano) h[i] += (onda((i % W) / 7, (i / W | 0) / 13) * 1.5 + onda((i % W) / 3.4 + 40, (i / W | 0) / 5) * .5) * (op.foto ? .5 : 1) * Math.min(1, h[i] / 4); }
    const media = (a, voltas) => { for (let v = 0; v < voltas; v++) { const o = a.slice(); for (const i of idx) { const x = i % W; let s = o[i] * 2, q = 2; if (x && dentro[i - 1]) { s += o[i - 1]; q++; } if (x < W - 1 && dentro[i + 1]) { s += o[i + 1]; q++; } if (dentro[i - W]) { s += o[i - W]; q++; } if (dentro[i + W]) { s += o[i + W]; q++; } a[i] = s / q; } } return a; };
    const liso = media(h.slice(), 3), largo = media(h.slice(), 14), nx = new Float32Array(n), ny = new Float32Array(n), nz = new Float32Array(n), cor = new Float32Array(n * 3), tras = new Float32Array(n * 3);
    // sem costas na foto: atrás vai só o tecido, sem botão nem desenho
    const soTecido = pano && ['lisa', 'desenho'].includes(op.estampa || 'lisa');
    for (const i of idx) {
      const x = i % W, y = i / W | 0, ab = (j, ok) => ok && dentro[j] ? liso[j] : liso[i] * .55, gx = (ab(i - 1, x) - ab(i + 1, x < W - 1)) / 2, gy = ((topo[i] ? liso[i] : ab(i - W, y)) - (base[i] ? liso[i] : ab(i + W, y < H - 1))) / 2, m = Math.hypot(gx, gy, 1);
      nx[i] = gx / m; ny[i] = -gy / m; nz[i] = 1 / m;
      const vinco = lim((liso[i] - largo[i]) * .035, -.06, .03), fio = acaso(x, y) * (jeans ? .035 : pano ? .014 : .008) + (trico && pano ? ((x + (y >> 1)) % 3 ? .008 : -.016) : 0), l = L[i * 3] + vinco + fio;
      cor.set(labRgb(l, L[i * 3 + 1], L[i * 3 + 2]), i * 3);
      tras.set(soTecido ? labRgb(fim[0] + vinco + fio + lim(L[i * 3] - fim[0], -.05, .05) * .3, fim[1], fim[2]) : labRgb(l, L[i * 3 + 1], L[i * 3 + 2]), i * 3);
    }
    return { W, H, z, zm, dentro, topo, nx, ny, nz, cor, tras, par: !!op.par, oco: labRgb(fim[0] * .5, fim[1] * .6, fim[2] * .6), giro: vaga === 'pes' ? -30 : -24 };
  }

  const LUZ = (() => { const v = [-.42, .58, .7], m = Math.hypot(...v); return v.map(x => x / m); })();
  const fundo = m => m.zm * (m.par ? 4 : 2) + (m.par ? 3 : 0);
  // Maior lado do modelo em cubos: com ele a escala não muda enquanto gira.
  const raio = m => Math.hypot(m.W, fundo(m), m.H);
  // Tamanho do cubo, em px, para caber na tela nesse ângulo.
  function escala(m, cw, ch, giro, alto = 13) { const a = giro * Math.PI / 180, b = alto * Math.PI / 180, D = fundo(m), ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)); return Math.min(cw / (m.W * ca + D * sa + 1), ch / (m.H * Math.cos(b) + (D * ca + m.W * sa) * Math.sin(b) + 1)); }

  // Desenha o modelo virado em "giro" graus e visto um pouco de cima; "e" é o tamanho do cubo em px.
  function pintar(m, alvo, giro, alto = 13, e = escala(m, alvo.width, alvo.height, giro, alto)) {
    const { W, H, z, dentro, topo, nx, ny, nz, cor, tras, zm, oco } = m, cw = alvo.width, ch = alvo.height, ctx = alvo.getContext('2d');
    const a = giro * Math.PI / 180, b = alto * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const img = ctx.createImageData(cw, ch), px = new Uint32Array(img.data.buffer), prof = new Float32Array(cw * ch).fill(-1e9), borda = e >= 3.4;
    // eixos da peça na tela: [x, y, perto de quem olha]
    const X = [ca * e, -sa * sb * e, -sa * cb], Y = [0, -cb * e, sb], Z = [sa * e, ca * sb * e, ca * cb], BX = [0, cb * e, -sb];
    let R = 0, G = 0, B = 0, x0m = cw, x1m = 0, y0m = ch, y1m = 0;
    function face(ox, oy, oz, U, V) { // paralelogramo a partir do canto, com lados U e V
      const det = U[0] * V[1] - U[1] * V[0]; if (Math.abs(det) < 1e-3) return;
      const mx = Math.min(0, U[0], V[0], U[0] + V[0]), Mx = Math.max(0, U[0], V[0], U[0] + V[0]), my = Math.min(0, U[1], V[1], U[1] + V[1]), My = Math.max(0, U[1], V[1], U[1] + V[1]);
      const x0 = Math.max(0, Math.ceil(ox + mx - .5)), x1 = Math.min(cw - 1, Math.floor(ox + Mx + .5)), y0 = Math.max(0, Math.ceil(oy + my - .5)), y1 = Math.min(ch - 1, Math.floor(oy + My + .5));
      const cheio = 0xff000000 | B << 16 | G << 8 | R, fio = 0xff000000 | (B * .9) << 16 | (G * .9) << 8 | (R * .9), lu = Math.hypot(U[0], U[1]), lv = Math.hypot(V[0], V[1]);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x - ox, dy = y - oy, s = (dx * V[1] - dy * V[0]) / det, t = (U[0] * dy - U[1] * dx) / det;
        if (s < -.03 || t < -.03 || s > 1.03 || t > 1.03) continue;
        const q = oz + U[2] * s + V[2] * t, j = y * cw + x;
        if (q > prof[j]) { prof[j] = q; px[j] = borda && (s * lu < 1 || t * lv < 1) ? fio : cheio; if (x < x0m) x0m = x; if (x > x1m) x1m = x; if (y < y0m) y0m = y; if (y > y1m) y1m = y; }
      }
    }
    function luz(x, y, zz) { // normal da peça levada para a tela
      const v = 1 / (Math.hypot(x, y, zz) || 1), vx = (x * ca + zz * sa) * v, vz = (-x * sa + zz * ca) * v, vy = y * v * cb - vz * sb, d = Math.max(0, vx * LUZ[0] + vy * LUZ[1] + (y * v * sb + vz * cb) * LUZ[2]);
      return .55 + .6 * d + .1 * d ** 10;
    }
    const pinta = (c, i, l) => { const f = v => l <= 1 ? v * l : v + (255 - v) * (l - 1) * .7; R = f(c[i]) | 0; G = f(c[i + 1]) | 0; B = f(c[i + 2]) | 0; };
    const frente = Z[2] > 0, s = frente ? 1 : -1, c = frente ? cor : tras, lado = X[2] > 0 ? 1 : -1;
    for (const dz of m.par ? [-zm - 1.5, zm + 1.5] : [0]) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!dentro[i]) continue;
      const zi = z[i], gx = x - W / 2 + (m.par && dz < 0 ? 1.5 : 0), gy = H / 2 - y, bx = cw / 2 + X[0] * gx, by = ch / 2 + X[1] * gx + Y[1] * gy, bz = X[2] * gx + Y[2] * gy;
      const em = (dx, kz) => { kz += dz; face(bx + X[0] * dx + Z[0] * kz, by + X[1] * dx + Z[1] * kz, bz + X[2] * dx + Z[2] * kz, F1, F2); }; let F1, F2;
      pinta(c, i * 3, luz(nx[i], ny[i], s * nz[i])); F1 = X; F2 = BX; em(0, s * zi);
      // lado e topo: só o que passa do vizinho, cubo a cubo; a luz segue a curva da peça, com um toque da face
      const jl = i + lado, zl = (lado > 0 ? x < W - 1 : x > 0) && dentro[jl] ? z[jl] : 0, zt = y && dentro[i - W] ? z[i - W] : 0;
      for (const f of [1, -1]) {
        const t = f > 0 ? cor : tras;
        if (zi > zl) { pinta(t, i * 3, luz(nx[i] + lado * (zl ? .22 : .5), ny[i], f * nz[i] * (zl ? 1 : .5)) * .97); F1 = Z; F2 = BX; for (let q = zl; q < zi; q++) em(lado > 0 ? 1 : 0, f > 0 ? q : -q - 1); }
        if (zi > zt) for (let q = zt; q < zi; q++) { if (topo[i] && !zt && q < zi - 1.5) pinta(oco, 0, .62 + .3 * q / zi); else pinta(t, i * 3, luz(nx[i], ny[i] + (zt ? .16 : .55), f * nz[i] * (zt ? 1 : .5))); F1 = X; F2 = Z; em(0, f > 0 ? q : -q - 1); }
      }
    }
    ctx.putImageData(img, 0, 0);
    return { x: x0m, y: y0m, w: Math.max(1, x1m - x0m + 1), h: Math.max(1, y1m - y0m + 1), e };
  }
  // Figura pronta para as telas, justa na peça. Guarda onde fica o centro, para girar no mesmo lugar.
  function figura(m, tam = 600, giro = m.giro) {
    const t = tela(tam, tam), r = pintar(m, t, giro), o = tela(r.w, r.h); o.getContext('2d').drawImage(t, -r.x, -r.y);
    return { tela: o, w: r.w, h: r.h, cx: tam / 2 - r.x, cy: tam / 2 - r.y, e: r.e };
  }
  window.Modelo3D = { criar, pintar, figura, escala, raio };
}
