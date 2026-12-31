'use strict';
// Escolhe o modelo realista de cada peça, pinta com a cor e a estampa dela e veste o look inteiro num corpo invisível.
(() => {
  const sem = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), vagaDe = p => TIPO[p.tipo]?.vaga;
  const texto = p => sem([p.nome, p.ficha?.produto, p.ficha?.tecido].filter(Boolean).join(' '));

  // ---------- qual modelo ----------
  function modeloDe(p) {
    const f = p.ficha || {}, n = texto(p), tem = r => r.test(n), larga = f.modelagem === 'larga' || f.modelagem === 'oversized', esporte = !!p.estilos?.includes('esportivo') && !p.estilos.includes('social'), jeans = ['jeans', 'jeansescuro'].includes(p.cores[0]?.id) || tem(/jeans|denim/);
    switch (p.tipo) {
      case 'camiseta': return f.manga === 'sem' || tem(/regata|sem manga/) ? 'regata' : f.manga === 'longa' || tem(/manga (longa|comprida)|segunda pele/) ? 'camisetalonga' : larga || tem(/oversized|boxy/) ? 'camisetaover' : f.modelagem === 'justa' || tem(/baby ?look|slim|cropped/) ? 'camisetajusta' : 'camiseta';
      case 'camisa': return f.manga === 'curta' || f.manga === 'sem' || tem(/manga curta/) ? 'camisacurta' : 'camisa';
      case 'calca': return tem(/moletom|jogger|agasalho|tactel|legging/) ? 'jogger' : larga || tem(/pantalona|wide|pantacourt|cargo larga/) ? 'calcalarga' : p.estilos?.includes('social') && !p.estilos.includes('casual') || p.formal >= 3.6 || tem(/social|alfaiataria/) ? 'social' : 'calca';
      case 'jeans': return larga || tem(/wide|pantalona|baggy|mom|flare/) ? 'jeanslargo' : 'jeans';
      case 'short': return jeans || tem(/bermuda|sarja|alfaiataria|cargo/) ? 'bermuda' : esporte || p.formal <= 1 || tem(/treino|corrida|tactel|praia|banho|moletom|elastico/) ? 'short' : 'bermuda';
      case 'jaqueta': return tem(/sobretudo|trench|casaco de la|overcoat/) ? 'blazer' : jeans && !tem(/couro|nylon|puffer|corta/) ? 'jaquetajeans' : 'jaqueta';
      case 'tenis': return p.estilos?.[0] === 'esportivo' || p.formal <= 1 || tem(/corrida|running|treino|academia|caminhada/) ? 'corrida' : 'tenis';
      case 'bolsa': return tem(/mochila/) ? 'mochila' : 'bolsa';
      case 'joia': return tem(/pulseira|bracelete/) ? 'pulseira' : 'corrente';
      default: return p.tipo;
    }
  }
  // tecido dito no nome ou na ficha troca só a trama do modelo
  const TRAMAS = [[/jeans|denim/, 'jeans'], [/couro|courino|leather/, 'couro'], [/moletom|fleece|plush/, 'moletom'], [/trico|croche/, 'trico'], [/cetim|seda|satin|viscose/, 'fluido'], [/\bla\b|tweed|veludo/, 'la'], [/nylon|tactel|corta.?vento|dry.?fit|poliamida/, 'nylon'], [/linho|tricoline|popeline/, 'tricoline'], [/sarja|brim/, 'sarja'], [/piquet?\b/, 'pique']];
  const tecidoDe = p => { if (['pes', 'acc'].includes(vagaDe(p)) || p.tipo === 'jeans') return ''; const n = texto(p), jeans = p.tipo === 'short' && ['jeans', 'jeansescuro'].includes(p.cores[0]?.id); return TRAMAS.find(([r]) => r.test(n))?.[1] || (jeans ? 'jeans' : ''); };

  // ---------- estampas sem foto ----------
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, cx = c => c.getContext('2d', { willReadFrequently: true });
  const sorte = s => () => { s = s * 16807 % 2147483647; return s / 2147483647; };
  function ladrilho(p, modelo) {
    const h = p.cores.map(c => c.hex), a = h[0], b = h[1] || (Motor.lab(a)[0] > .6 ? '#2b2b30' : '#f4f3ef'), c = h[2] || b, pronto = (t, L) => ({ dados: cx(t).getImageData(0, 0, t.width, t.height).data, w: t.width, h: t.height, L });
    if (p.estampa === 'listras') {
      if (/^(camisa|camisacurta|calca|social|calcalarga|blazer|jogger)$/.test(modelo)) { const t = tela(64, 4), x = cx(t); x.fillStyle = a; x.fillRect(0, 0, 64, 4); x.fillStyle = b; x.fillRect(20, 0, 13, 4); if (h[2]) { x.fillStyle = c; x.fillRect(48, 0, 6, 4); } return pronto(t, [.013, .013]); }
      const t = tela(4, 128), x = cx(t); x.fillStyle = a; x.fillRect(0, 0, 4, 128); x.fillStyle = b; x.fillRect(0, 34, 4, 46); if (h[2]) { x.fillStyle = c; x.fillRect(0, 98, 4, 12); } const L = /sueter|moletom|vestido|saia|over/.test(modelo) ? .066 : .034; return pronto(t, [L, L]);
    }
    if (p.estampa === 'xadrez') {
      const t = tela(256, 256), x = cx(t), faixa = (cor, al, y, l) => { x.globalAlpha = al; x.fillStyle = cor; x.fillRect(0, y, 256, l); x.fillRect(y, 0, l, 256); }; x.fillStyle = a; x.fillRect(0, 0, 256, 256); faixa(b, .52, 14, 74); faixa(b, .52, 108, 16); faixa(c, .85, 178, 8); if (h[2]) faixa(c, .6, 214, 5);
      const L = /^(blazer|social|calca|calcalarga)$/.test(modelo) ? .060 : .082; return pronto(t, [L, L]);
    }
    if (p.estampa === 'poa') { const t = tela(128, 128), x = cx(t); x.fillStyle = a; x.fillRect(0, 0, 128, 128); x.fillStyle = b; for (const [u, v] of [[32, 32], [96, 96]]) { x.beginPath(); x.arc(u, v, 15, 0, 7); x.fill(); } return pronto(t, [.034, .034]); }
    if (p.estampa === 'floral') {
      const t = tela(512, 512), x = cx(t), r = sorte(11), folha = h[2] || Motor.lab(a)[0] > .5 ? '#4c6b45' : '#8fae86'; x.fillStyle = a; x.fillRect(0, 0, 512, 512); const flor = [];
      for (let i = 0; i < 400 && flor.length < 17; i++) { const f = [r() * 512, r() * 512, 26 + r() * 26, r() * 7]; if (flor.every(g => { const d = [0, 1].map(k => { const v = Math.abs(f[k] - g[k]); return Math.min(v, 512 - v); }); return Math.hypot(...d) > f[2] + g[2] + 14; })) flor.push(f); }
      const em9 = (u, v, f) => { for (const i of [-512, 0, 512]) for (const j of [-512, 0, 512]) { x.save(); x.translate(u + i, v + j); f(); x.restore(); } };
      for (const [u, v, s, g] of flor) { em9(u, v, () => { x.rotate(g); x.fillStyle = folha; for (const q of [.5, 2.6, 4.4]) { x.save(); x.rotate(q); x.beginPath(); x.ellipse(s * 1.15, 0, s * .62, s * .24, 0, 0, 7); x.fill(); x.restore(); } }); }
      flor.forEach(([u, v, s, g], n) => em9(u, v, () => { x.rotate(g); x.fillStyle = n % 3 ? b : c; for (let q = 0; q < 5; q++) { x.save(); x.rotate(q * 1.2566); x.beginPath(); x.ellipse(s * .52, 0, s * .46, s * .36, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = n % 3 ? c === b ? '#e9c46a' : c : '#e9c46a'; x.beginPath(); x.arc(0, 0, s * .2, 0, 7); x.fill(); }));
      return pronto(t, [.20, .20]);
    }
    return null;
  }
  function emblema(p, m) { // "desenho" sem foto: um sol com faixas no peito, na segunda cor
    const pl = planoDe(m), W = pl.x1 - pl.x0, H = pl.y1 - pl.y0, k = 640 / W, t = tela(Math.round(W * k), Math.round(H * k)), x = cx(t), b = p.cores[1]?.hex || (Motor.lab(p.cores[0].hex)[0] > .6 ? '#2b2b30' : '#f4f3ef'), u = (pl.cx - pl.x0) * k, v = (pl.y1 - pl.barra - (pl.topo - pl.barra) * .66) * k, r = pl.larg * .15 * k;
    x.fillStyle = b; x.beginPath(); x.arc(u, v, r, Math.PI, 0); x.fill(); for (let i = 0; i < 4; i++) x.fillRect(u - r * (1 - i * .16), v + r * (.12 + i * .22), 2 * r * (1 - i * .16), r * .12);
    const d = cx(t).getImageData(0, 0, t.width, t.height).data, [R, G, B] = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); for (let i = 0; i < d.length; i += 4) { d[i] = R; d[i + 1] = G; d[i + 2] = B; } return { dados: d, w: t.width, h: t.height, q: pl.q };
  }

  // ---------- estampa que vem da foto ----------
  // mede a peça estendida: eixo, largura do corpo, topo, barra e inclinação. Vale para a foto e para o molde
  function medir({ w, h, d }, baixo) {
    const linhas = []; for (let y = 0; y < h; y++) { const r = []; for (let x = 0; x < w;) { while (x < w && !d[y * w + x]) x++; if (x >= w) break; const a = x; while (x < w && d[y * w + x]) x++; if (x - a > 2) r.push([a, x]); } linhas.push(r); }
    const cheia = linhas.map(r => r.reduce((s, [a, b]) => s + b - a, 0)), min = w * .03, topo = cheia.findIndex(v => v > min), barra = cheia.length - 1 - [...cheia].reverse().findIndex(v => v > min), alt = barra - topo; if (topo < 0 || alt < 12) return null;
    const faixa = (a, b) => linhas.map((r, i) => [r, i]).slice(Math.round(topo + alt * a), Math.round(topo + alt * b)).filter(([r]) => r.length); let s = 0, n = 0; for (const [r] of faixa(...(baixo ? [.06, .28] : [.70, .95]))) for (const [a, b] of r) { s += (a + b) / 2 * (b - a); n += b - a; } if (!n) return null; const eixo = s / n;
    const L = []; for (const [r, y] of faixa(...(baixo ? [.06, .28] : [.56, .93]))) { const c = baixo ? [r[0][0], r.at(-1)[1]] : r.find(([a, b]) => a <= eixo && b >= eixo); if (c) L.push([y, ...c]); } if (L.length < 4) return null;
    const med = l => l.sort((a, b) => a - b)[l.length >> 1], larg = med(L.map(q => q[2] - q[1])), bons = L.filter(q => Math.abs(q[2] - q[1] - larg) < larg * .2), my = bons.reduce((a, q) => a + q[0], 0) / bons.length, mx = bons.reduce((a, q) => a + (q[1] + q[2]) / 2, 0) / bons.length, inc = bons.reduce((a, q) => a + (q[0] - my) * ((q[1] + q[2]) / 2 - mx), 0) / Math.max(1, bons.reduce((a, q) => a + (q[0] - my) ** 2, 0));
    let esq = w, dir = 0; for (const r of linhas) if (r.length) { esq = Math.min(esq, r[0][0]); dir = Math.max(dir, r.at(-1)[1]); } return { cx: mx, larg, topo, barra: barra + 1, esq, dir, inc };
  }
  function planoDe(m, baixo) { // o molde do modelo, estendido e visto de frente, em metros; pesponto e botão ficam de fora
    if (m.plano) return m.plano; const { f, i: I, m: M } = m.b, pano = m.mats.map(k => k.est !== 0 && !k.hex && !/^(linha|borracha|liso|metal|ziper)$/.test(k.t)), T = []; let u0 = 65535, v0 = 65535, u1 = 0, v1 = 0;
    for (let i = 0; i < I.length; i += 3) { if (!pano[M[I[i] * 4]] || (M[I[i] * 4 + 2] | M[I[i + 1] * 4 + 2] | M[I[i + 2] * 4 + 2]) & 3) continue; T.push(i); for (let k = 0; k < 3; k++) { const v = I[i + k] * 2; u0 = Math.min(u0, f[v]); u1 = Math.max(u1, f[v]); v0 = Math.min(v0, f[v + 1]); v1 = Math.max(v1, f[v + 1]); } }
    const mx = v => m.flo[0] + v / 65535 * (m.fhi[0] - m.flo[0]), my = v => m.flo[1] + v / 65535 * (m.fhi[1] - m.flo[1]), x0 = mx(u0), x1 = mx(u1), y0 = my(v0), y1 = my(v1), e = 300 / Math.max(x1 - x0, y1 - y0), w = Math.ceil((x1 - x0) * e) + 2, h = Math.ceil((y1 - y0) * e) + 2, c = tela(w, h), x = cx(c); x.beginPath();
    for (const i of T) { for (let k = 0; k < 3; k++) { const v = I[i + k] * 2, u = 1 + (mx(f[v]) - x0) * e, y = 1 + (y1 - my(f[v + 1])) * e; k ? x.lineTo(u, y) : x.moveTo(u, y); } x.closePath(); }
    x.fill(); x.lineWidth = 1.5; x.stroke(); const a = x.getImageData(0, 0, w, h).data, d = Uint8Array.from({ length: w * h }, (_, i) => a[i * 4 + 3] > 100 ? 1 : 0), g = medir({ w, h, d }, baixo), X = v => x0 + (v - 1) / e, Y = v => y1 - (v - 1) / e, perfil = new Float32Array(41), soma = new Float32Array(41), P = m.b.p, meio = (x0 + x1) / 2, comum = { x0, x1, y0, y1, e, w, h, d, perfil, q: [u0 / 65535, v0 / 65535, 65535 / (u1 - u0), 65535 / (v1 - v0)] };
    // perfil: em que altura fica cada linha do molde com a peça no corpo (0 = barra, 1 = gola)
    for (const i of T) for (let k = 0; k < 3; k++) { const v = I[i + k], z = Math.round((my(f[v * 2 + 1]) - y0) / (y1 - y0) * 40); if (Math.abs(mx(f[v * 2]) - meio) < .2) { perfil[z] += P[v * 3 + 1] / 65535; soma[z]++; } } for (let i = 0, u = 0; i < 41; i++) u = perfil[i] = soma[i] ? Math.max(u, perfil[i] / soma[i]) : u;
    return m.plano = g ? { cx: X(g.cx), larg: g.larg / e, topo: Y(g.topo), barra: Y(g.barra), esq: X(g.esq), dir: X(g.dir), ...comum } : { cx: (x0 + x1) / 2, larg: x1 - x0, topo: y1, barra: y0, esq: x0, dir: x1, ...comum };
  }
  const LIN = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4), srgb = v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
  const lab = (r, g, b) => { const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const liso = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  function media(a, w, h, r) { const t = new Float32Array(w * h), o = new Float32Array(w * h); for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w; x++) { if (x + r < w) s += a[y * w + x + r]; if (x - r - 1 >= 0) s -= a[y * w + x - r - 1]; if (x >= 0) t[y * w + x] = s; } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += t[(y + r) * w + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0) o[y * w + x] = s; } } return o; }
  function preparar(img, m, baixo) { // endireita a foto e liga cada ponto do molde a um ponto dela
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(1, 900 / Math.max(iw, ih)); let t = tela(Math.round(iw * k), Math.round(ih * k)); cx(t).drawImage(img, 0, 0, t.width, t.height);
    const ler = t => { const d = cx(t).getImageData(0, 0, t.width, t.height).data; return { w: t.width, h: t.height, px: d, d: Uint8Array.from({ length: t.width * t.height }, (_, i) => d[i * 4 + 3] > 120 ? 1 : 0) }; }; let F = ler(t), g = medir(F, baixo); if (!g) return null;
    if (Math.abs(g.inc) > .02 && Math.abs(g.inc) < .35) { const a = Math.atan(g.inc), D = Math.ceil(Math.hypot(t.width, t.height)), n = tela(D, D), x = cx(n); x.translate(D / 2, D / 2); x.rotate(a); x.drawImage(t, -t.width / 2, -t.height / 2); const F2 = ler(n), g2 = medir(F2, baixo); if (g2 && Math.abs(g2.inc) < Math.abs(g.inc)) { F = F2; g = g2; } }
    const pl = planoDe(m, baixo), kv = (g.barra - g.topo) / (pl.topo - pl.barra); let larg = g.larg; if (larg > pl.larg * kv * 1.42) larg = pl.larg * kv; // manga colada no corpo: vale a proporção do molde
    const lado = (s, a, b) => { const x = Math.abs(a - (g.cx + s * larg / 2)), y = Math.abs(b - (pl.cx + s * pl.larg / 2)); return y < pl.larg * .08 || x < larg * .05 ? larg / pl.larg : x / y; }, ke = lado(-1, g.esq, pl.esq), kd = lado(1, g.dir, pl.dir), hw = pl.larg / 2;
    const r = larg / (pl.larg * kv), corpo = liso(.98, .80, r); let arco = 0, fim = 1.5; if (r < .985) for (let i = 0; i < 20; i++) { const a = (arco + fim) / 2; Math.sin(a) / a > r ? arco = a : fim = a; } // foto no corpo ou no cabide: o pano dá a volta e aperta dos lados
    const X = v => { const u = v - pl.cx; return g.cx + (Math.abs(u) <= hw ? (arco ? larg / 2 * Math.sin(arco * u / hw) / Math.sin(arco) : u * larg / pl.larg) : u < 0 ? -larg / 2 + (u + hw) * ke : larg / 2 + (u - hw) * kd); }, Y = v => { const z = Math.min(39.999, Math.max(0, (v - pl.y0) / (pl.y1 - pl.y0) * 40)), i = z | 0, w = pl.perfil[i] + (pl.perfil[i + 1] - pl.perfil[i]) * (z - i); return g.topo + (pl.topo - v) * kv * (1 - corpo) + (1 - w) * (g.barra - g.topo) * corpo; };
    const amostrar = (xs, ys) => { // cor linear e cobertura em cada ponto da grade
      const n = xs.length, q = ys.length, o = new Float32Array(n * q * 4), { w, h, px } = F, U = xs.map(v => X(v) - .5), V = ys.map(v => Y(v) - .5);
      for (let j = 0; j < q; j++) { const y0 = Math.floor(V[j]), fy = V[j] - y0; for (let i = 0; i < n; i++) { const x0 = Math.floor(U[i]), fx = U[i] - x0; let r = 0, g = 0, b = 0, s = 0; for (let a = 0; a < 4; a++) { const x = x0 + (a & 1), y = y0 + (a >> 1); if (x < 0 || y < 0 || x >= w || y >= h) continue; const c = (y * w + x) * 4, p = (a & 1 ? fx : 1 - fx) * (a >> 1 ? fy : 1 - fy) * px[c + 3] / 255; r += LIN[px[c]] * p; g += LIN[px[c + 1]] * p; b += LIN[px[c + 2]] * p; s += p; } const z = (j * n + i) * 4; if (s > .01) { o[z] = r / s; o[z + 1] = g / s; o[z + 2] = b / s; } o[z + 3] = s; } } return o;
    }; return { pl, amostrar, meia: f => Math.sign(f) * hw * (arco ? Math.asin(Math.abs(f) * 2 * Math.sin(arco)) / arco : Math.abs(f) * 2) };
  }
  const grade = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * (i + .5) / n);
  function corDoPano(S, n, h, vale) { // cor mais comum do tecido, como saiu na foto
    const c = new Map(), T = []; for (let i = 0; i < n * h; i += 3) { if (S[i * 4 + 3] < .97 || !vale(i)) continue; const q = lab(S[i * 4], S[i * 4 + 1], S[i * 4 + 2]); T.push(q); const k = Math.round(q[0] / .06) * 10000 + Math.round(q[1] / .025 + 40) * 100 + Math.round(q[2] / .025 + 40), v = c.get(k); if (v) { v[0]++; } else c.set(k, [1, q]); }
    if (T.length < 200) return null; let o = [...c.values()].sort((a, b) => b[0] - a[0])[0][1]; for (let r = 0; r < 4; r++) { const s = [0, 0, 0]; let m = 0; for (const q of T) if (Math.hypot((q[0] - o[0]) * .8, q[1] - o[1], q[2] - o[2]) < .06) { for (let k = 0; k < 3; k++) s[k] += q[k]; m++; } if (!m) break; o = s.map(v => v / m); } return o;
  }
  const deLab = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => Math.max(v, 1e-4)); };
  const acerto = (alvo, visto) => { const v = deLab(visto), a = [1, 3, 5].map(i => LIN[parseInt(alvo.slice(i, i + 2), 16)]); return Math.min(...v) < .16 ? [1, 1, 1] : a.map((x, i) => Math.min(1.35, Math.max(.75, x / v[i]))); }; // luz amarelada ou escura da foto, medida no próprio tecido claro
  function estampaLocal(P, m, p) { // desenho, frase ou logotipo: só o que difere do tecido, já sem as sombras das dobras
    const { pl } = P, W = pl.x1 - pl.x0, H = pl.y1 - pl.y0, k = Math.min(1000, 980 / W, 900 / H), n = Math.round(W * k), h = Math.round(H * k), xs = grade(pl.x0, pl.x1, n), ys = grade(pl.y1, pl.y0, h), S = P.amostrar(xs, ys);
    const dentro = new Uint8Array(n * h), r0 = Math.max(1, Math.round(.013 * k)), M = new Float32Array(n * h); for (let j = 0; j < h; j++) { const y = Math.round((pl.y1 - ys[j]) * pl.e + 1); for (let i = 0; i < n; i++) M[j * n + i] = pl.d[y * pl.w + Math.round((xs[i] - pl.x0) * pl.e + 1)] && S[(j * n + i) * 4 + 3] > .9 ? 1 : 0; } { const q = media(M, n, h, r0), t = (2 * r0 + 1) ** 2 * .985; for (let i = 0; i < n * h; i++) dentro[i] = q[i] > t ? 1 : 0; }
    const beira = i => { const u = Math.abs(xs[i % n] - pl.cx) / pl.larg; return dentro[i] && (u > .30 || i % 2); }, o = corDoPano(S, n, h, beira); if (!o) return null; const oo = o[0] ** 2 + o[1] ** 2 + o[2] ** 2, tam = Math.sqrt(oo);
    const K = new Float32Array(n * h), R = new Float32Array(n * h), pn = new Float32Array(n * h), pk = new Float32Array(n * h); let area = 0; for (let i = 0; i < n * h; i++) { if (!dentro[i]) continue; area++; const q = lab(S[i * 4], S[i * 4 + 1], S[i * 4 + 2]), v = (q[0] * o[0] + q[1] * o[1] + q[2] * o[2]) / oo; K[i] = v; R[i] = Math.hypot(q[0] - v * o[0], q[1] - v * o[1], q[2] - v * o[2]); if (R[i] < .045 && Math.abs(v - 1) * tam < .15) { pn[i] = 1; pk[i] = v; } }
    if (area < 2000) return null; const rr = Math.round(.035 * k), a1 = media(pn, n, h, rr), b1 = media(pk, n, h, rr), al = new Float32Array(n * h), luz = new Float32Array(n * h); for (let i = 0; i < n * h; i++) { luz[i] = a1[i] > (2 * rr + 1) ** 2 * .04 ? b1[i] / a1[i] : 1; if (dentro[i]) al[i] = liso(.045, .105, Math.hypot(R[i] * 1.25, Math.max(0, Math.abs(K[i] - luz[i]) * tam - .05))); }
    // tira manchas pequenas, riscos de costura e o que encosta na beirada
    const marca = new Int32Array(n * h), solta = p.estampa !== 'desenho', fica = [0]; let id = 0, total = 0; for (let s = 0; s < n * h; s++) { if (marca[s] || al[s] < .3) continue; const pilha = [s]; marca[s] = ++id; let q = 0, x0 = n, x1 = 0, y0 = h, y1 = 0, toca = 0, cor = 0, tom = 0; while (pilha.length) { const i = pilha.pop(), x = i % n, y = i / n | 0; q++; cor += R[i]; tom += K[i] - luz[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const j of [i - 1, i + 1, i - n, i + n]) { if (j < 0 || j >= n * h) continue; if (!dentro[j]) { toca++; continue; } if (!marca[j] && al[j] >= .3) { marca[j] = id; pilha.push(j); } } }
      const maior = Math.max(x1 - x0, y1 - y0) + 1, sombra = tom < 0 && cor / q < .05, bom = q > area * (solta ? .0005 : .00012) && q / maior ** 2 > (solta ? .05 : .012) && !(solta && toca > maior * (sombra ? .25 : .6)) && !(toca > maior * 1.2 && q / maior ** 2 < .2) && !(sombra && toca && q < area * .012); fica.push(bom ? 1 : 0); if (bom) total += q; }
    if (total < area * .0006) return null; const g = acerto(p.cores[0].hex, o), D = new Uint8Array(n * h * 4), perto = new Float32Array(n * h); for (let i = 0; i < n * h; i++) perto[i] = fica[marca[i]] && marca[i] ? 1 : 0; const viz = media(perto, n, h, 2);
    for (let i = 0; i < n * h; i++) { const l = Math.min(3, Math.max(.35, luz[i] ** 3)); for (let c = 0; c < 3; c++) D[i * 4 + c] = srgb(S[i * 4 + c] / l * g[c]); D[i * 4 + 3] = viz[i] > 0 ? 255 * al[i] : 0; } return { dados: D, w: n, h, q: pl.q, area: total / area };
  }
  function estampaCorrida(P, m, p) { // listra, xadrez, floral, bolinha: um pedaço do tecido da foto, repetido em espelho na peça toda
    const { pl } = P, alt = pl.topo - pl.barra, v = vagaDe(p), cantos = ([x0, x1, y0, y1]) => [pl.cx + P.meia(x0), pl.cx + P.meia(x1), pl.barra + y0 * alt, pl.barra + y1 * alt], cheio = ([a, b, c, d]) => { const s = P.amostrar(grade(a, b, 20), grade(c, d, 20)); let n = 0; for (let i = 3; i < s.length; i += 4) n += s[i] > .8; return n > 376; },
      areas = (v === 'baixo' && p.tipo !== 'saia' ? [[.07, .44, .40, .84], [.10, .40, .45, .80]] : /^camisa/.test(p.tipo) || v === 'camada' ? [[.07, .44, .07, .62], [.09, .38, .10, .55]] : ['saia', 'vestido'].includes(p.tipo) ? [[-.44, .44, .06, .30], [-.40, .40, .08, .42], [-.32, .32, .10, .86], [-.30, .30, .08, .60], [-.22, .22, .08, .80]] : [[-.42, .42, .06, .60], [-.34, .34, .08, .55]]).map(cantos).filter(cheio); // o maior pedaço que cabe inteiro na foto
    if (!areas.length) return null; const [a, b, c, d] = areas.sort((p, q) => (q[1] - q[0]) * (q[3] - q[2]) - (p[1] - p[0]) * (p[3] - p[2]))[0], k = 1000, n = Math.min(512, Math.round((b - a) * k)), h = Math.min(512, Math.round((d - c) * k)), S = P.amostrar(grade(a, b, n), grade(c, d, h));
    for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, j = (y * n + n - 1 - x) * 4; if (S[i + 3] < .9) { const f = S[j + 3] >= .9 ? j : y ? i - n * 4 : x ? i - 4 : i; for (let e = 0; e < 4; e++) S[i + e] = S[f + e]; } } // canto fora da peça: usa o outro lado ou a linha vizinha
    let furo = 0; const Y = new Float32Array(n * h); let soma = 0; for (let i = 0; i < n * h; i++) { if (S[i * 4 + 3] < .8) furo++; soma += Y[i] = Math.cbrt(.21 * S[i * 4] + .72 * S[i * 4 + 1] + .07 * S[i * 4 + 2] + 1e-4); } if (furo > n * h * .02) return null; const r = Math.round(Math.min(n, h) * .16), um = new Float32Array(n * h).fill(1), q = media(Y, n, h, r), z = media(um, n, h, r), md = soma / (n * h);
    // corta onde o desenho é simétrico, para a emenda do espelho não aparecer
    const corte = (N, M, at) => { const melhor = (a, b) => { let m = 1e9, c = a; for (let i = a; i <= b; i++) { const K = Math.min(56, i, N - i); let s = 0; for (let k = 0; k < K; k++) for (let j = 3; j < M; j += 9) s += Math.abs(at(i + k, j) - at(i - 1 - k, j)); s = s / K + (a < N / 2 ? i - a : b - i) * M * 1e-5; if (s < m) { m = s; c = i; } } return c; }; return [melhor(Math.min(20, N >> 3), Math.round(N * .3)), melhor(Math.round(N * .7), N - Math.min(20, N >> 3))]; };
    const livre = p.estampa === 'floral', [l0, l1] = livre ? [0, n] : corte(n, h, (i, j) => Y[j * n + i]), [t0, t1] = livre ? [0, h] : corte(h, n, (i, j) => Y[i * n + j]), nn = l1 - l0, hh = t1 - t0, px = (b - a) / n, py = (d - c) / h;
    const o = corDoPano(S, n, h, () => true), g = o && Motor.dist(o, Motor.lab(p.cores[0].hex)) < .2 ? acerto(p.cores[0].hex, o) : [1, 1, 1], D = new Uint8Array(nn * hh * 4); for (let y = 0; y < hh; y++) for (let x = 0; x < nn; x++) { const i = (y + t0) * n + x + l0, w = (y * nn + x) * 4, l = Math.min(1.8, Math.max(.55, (md * z[i] / q[i]) ** 3)); for (let e = 0; e < 3; e++) D[w + e] = srgb(S[i * 4 + e] * l * g[e]); D[w + 3] = 255; } return { dados: D, w: nn, h: hh, L: [nn * px, hh * py], o: [a + l0 * px, c + t0 * py], espelho: true };
  }
  const CORRIDAS = ['listras', 'xadrez', 'floral', 'poa'], peles = new Map();
  // cor, tecido e estampa prontos para o desenhador; "foto" é o endereço da peça recortada, se houver
  async function peleDe(p, m, foto) {
    const k = [m.nome, p.estampa, foto, p.tipo, ...p.cores.map(c => c.hex)].join('|'), tec = tecidoDe(p), cores = p.cores.map(c => c.hex); let r = peles.get(k);
    if (!r) {
      if (peles.size > 60) for (const c of [...peles.keys()].slice(0, 20)) peles.delete(c);
      r = {}; if (!['pes', 'acc'].includes(vagaDe(p))) {
        if (foto) try { const i = new Image(); i.src = foto; await i.decode(); const baixo = vagaDe(p) === 'baixo' && p.tipo !== 'saia', P = preparar(i, m, baixo); if (P) { if (CORRIDAS.includes(p.estampa)) r.est = estampaCorrida(P, m, p); else if (p.estampa === 'desenho' || vagaDe(p) !== 'camada') r.foto = estampaLocal(P, m, p); } } catch (e) { console.warn('estampa da foto', e); }
        if (CORRIDAS.includes(p.estampa)) r.est ||= ladrilho(p, m.nome); else if (p.estampa === 'desenho' && !foto) r.foto = emblema(p, m);
      } peles.set(k, r);
    } return { cores, tec, ...r };
  }

  // ---------- vestir ----------
  // Os modelos já nascem no lugar certo de um mesmo corpo. Aqui entram os ajustes entre camadas (metros).
  const VISTA = { pes: { giro: 62, alto: 16 }, bone: { giro: 32, alto: 8 }, cinto: { giro: 16, alto: 22 }, relogio: { giro: 48, alto: 14 }, oculos: { giro: 26, alto: 8 }, bolsa: { giro: 20, alto: 8 }, joia: { giro: 0, alto: 8 } };
  const vistaDe = (p, m) => m?.cam ? { giro: m.cam.giro, alto: m.cam.alto } : VISTA[vagaDe(p)] || VISTA[p.tipo] || { giro: vagaDe(p) === 'baixo' ? 14 : 18, alto: 5 };
  async function abrir(p, foto) { const nome = modeloDe(p), m = await Roupa3D.carregar(nome); return { p, m, pele: await peleDe(p, m, foto) }; }
  async function peca(p, foto) { const i = await abrir(p, foto), v = vistaDe(p, i.m), centro = i.m.lo.map((x, k) => (x + i.m.hi[k]) / 2); return { itens: [i], vista: v, centro }; }
  // câmera que deixa a cena inteira dentro do quadro; com "roda", vale para qualquer ângulo
  function camera({ itens, vista, centro }, w, h, { giro = vista.giro, folga = 1.06, roda } = {}) {
    let r = Roupa3D.extensao(itens, giro, vista.alto, centro); if (roda) for (const g of [0, 45, 90, 135]) { const e = Roupa3D.extensao(itens, g, vista.alto, centro), m = Math.max(-e[0], e[2]); r = [Math.min(r[0], -m), Math.min(r[1], e[1]), Math.max(r[2], m), Math.max(r[3], e[3])]; }
    const { x, y } = Roupa3D.eixos(giro, vista.alto), u = roda ? 0 : (r[0] + r[2]) / 2, v = (r[1] + r[3]) / 2; return { giro, alto: vista.alto, centro: centro.map((c, k) => c + x[k] * u + y[k] * v), altura: Math.max(r[3] - r[1], (r[2] - r[0]) * h / w) * folga };
  }
  const MANGA_LONGA = /^(camisa|camisetalonga|sueter|moletom|jaqueta|jaquetajeans|blazer)$/;
  const FEM = /^(vestido|saia|manequimf)$/, K18 = 1.8 / 1.72, SAIAS = /^(vestido|saia)$/, SOLTAS = /^(camis|regata|polo|sueter|moletom|jaqueta|blazer)/, RETAS = /^(calca|jeans|social|bermuda|short)/; // moldes feitos no corpo feminino de 1,72 m; e como cada peça cai
  // "est": corpo estimado da pessoa (Corpo.estimar); sem ele, veste o manequim padrão
  async function look(l, foto = () => '', est) {
    const lista = [['corpo', l.corpo], ['baixo', l.baixo], ['cima', l.cima], ['camada', l.camada], ['pes', l.pes], ...(l.acc || []).map(p => ['acc', p])].filter(x => x[1]), itens = await Promise.all(lista.map(async ([vaga, p]) => ({ vaga, ...await abrir(p, foto(p)) }))), um = v => itens.find(i => i.vaga === v), { corpo, baixo, cima, camada, pes } = Object.fromEntries(['corpo', 'baixo', 'cima', 'camada', 'pes'].map(v => [v, um(v)]));
    const acc = t => itens.find(i => i.vaga === 'acc' && i.p.tipo === t), cinto = acc('cinto'), saia = baixo?.m.nome === 'saia', grosso = /^(moletom|sueter)$/.test(cima?.m.nome), comPassante = baixo && !['saia', 'short', 'jogger'].includes(baixo.m.nome);
    const porDentro = cima && !grosso && (saia || comPassante && (cinto || /^camisa(curta)?$/.test(cima.m.nome) && (camada?.m.nome === 'blazer' || baixo.m.nome === 'social')));
    const igual = { piv: [0, 0, 0], esc: [K18, K18, K18], mov: [0, 0, 0] };
    if (corpo) Object.assign(corpo, est ? igual : { piv: [0, 1, 0], esc: [1.05, 1.05, 1.05], mov: [0, .05, 0] });
    if (saia) Object.assign(baixo, est ? igual : { piv: [0, 1, 0], esc: [1.03, 1, 1.03], mov: [0, .035, 0] });
    // quem está por baixo encolhe um pouco e perde a disputa de profundidade; "so" faz a sombra da peça de cima
    const cobre = cima || corpo; if (camada && cobre) { cobre.semManga = true; cobre.aj = [0, grosso ? .040 : .022]; { const e = grosso ? .93 : .97, k = cobre.esc || [1, 1, 1]; cobre.piv = cobre.piv || [0, 1.2, .01]; cobre.esc = [k[0] * e, k[1], k[2] * e]; const m = cobre.mov || [0, 0, 0]; cobre.mov = [m[0], m[1] - .004, m[2]]; } cobre.so = [0, 0, 1, .42]; }
    if (cima && baixo) { const z = cima.aj?.[1] || 0; if (porDentro) { cima.poe = saia ? [1.20, 1.03, .78] : [1.24, 1.035, .80]; cima.aj = [0, z + .008]; baixo.aj = [0, camada ? .004 : 0]; } else { baixo.aj = [0, z + (saia ? .060 : .014)]; baixo.so = [cima.m.lo[1] + .015, .40, .07, 0]; } }
    if (pes && baixo && !['saia', 'short', 'bermuda'].includes(baixo.m.nome)) { pes.aj = [0, (baixo.aj?.[1] || 0) + (pes.m.nome === 'bota' ? .034 : .010)]; pes.so = [baixo.m.lo[1] + .05, .45, .05, 0]; }
    if (cinto) { if (porDentro && !saia && camada?.m.nome !== 'blazer') cinto.aj = [0, camada ? .004 : -.006]; else { cinto.piv = [0, 1.05, .02]; cinto.esc = [.9, .9, .9]; cinto.mov = acc('bolsa') ? [-.60, -.62, 0] : [.47, -1.055, .04]; /* não aparece no corpo: fica no chão, ao lado */ } }
    const longa = MANGA_LONGA.test((camada || cima)?.m.nome), rel = acc('relogio'), joia = acc('joia'); if (longa) for (const i of [rel, joia]) if (i && i.m.nome !== 'corrente') i.mov = [i === rel ? .014 : -.014, -.062, .013];
    if (acc('bolsa')) acc('bolsa').mov = [-.05, 0, 0];
    if (pes?.m.nome === 'chinelo') pes.aj = [0, -.016];
    if (joia?.m.nome === 'corrente') joia.aj = [0, -.014];
    // manequim de vitrine por trás das roupas; a cabeça só entra com boné, óculos ou corpo de uma pessoa
    const fem = est ? est.sexo === 'f' : !!corpo, corpoM = await Roupa3D.carregar(fem ? 'manequimf' : 'manequim'), pe = pes ? { bota: .17, chinelo: 0 }[pes.m.nome] ?? .085 : 0;
    itens.push({ p: {}, vaga: '', m: corpoM, pele: { cores: ['#cdaedd', '#a883bd'] }, aj: [0, Math.max(saia ? .022 : 0, ...itens.filter(i => ['corpo', 'cima', 'baixo'].includes(i.vaga)).map(i => i.aj?.[1] || 0)) + .013], semManga: !est && !acc('bone') && !acc('oculos'), ...(fem ? est ? igual : { piv: corpo.piv, esc: corpo.esc, mov: corpo.mov } : {}), ...(pe ? { poe: [2, pe, 1] } : {}) });
    if (est) await Promise.all(itens.map(async i => { // tudo toma a forma do corpo da pessoa; sapato e o que fica no chão só acompanham
      const n = i.m.nome, c = await Corpo.campo(est, FEM.test(n) ? 'f' : 'm', SAIAS.test(n) ? 'saia' : SOLTAS.test(n) ? i.poe ? 'dentro' : 'solta' : RETAS.test(n) ? 'reta' : ''), noChao = i === cinto && cinto.piv || n === 'bolsa' || n === 'mochila';
      if (i !== pes && !noChao) { i.campo = c; return; } const e = i === pes ? [.155, .07, -.02] : i.m.lo.map((x, k) => (x + i.m.hi[k]) / 2 + (i.mov?.[k] || 0)), d = Roupa3D.levar(c, ...e); if (e[0] < 0) d[0] = -d[0];
      if (i === pes && est.sexo === 'f') { i.piv = [0, 0, -.02]; i.esc = [.93, .93, .93]; d[0] += .011; } i.rig = i === pes ? [d[0], 0, d[2]] : [d[0], 0, 0];
    }));
    return { itens, vista: { giro: 14, alto: 4 }, centro: [0, .78, 0] };
  }

  window.Vestir = { modeloDe, tecidoDe, peleDe, planoDe, peca, look, camera };
})();
