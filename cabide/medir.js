'use strict';
// Mede a foto de corpo inteiro: acha o contorno da pessoa e lê as larguras em fração da altura.
// Tudo acontece no aparelho, e a foto não é guardada nem enviada.
{
  const PE = .028, CABELO = .008; // a ponta do pé e o cabelo passam um pouco da altura de verdade
  // só o maior pedaço ligado da máscara; também diz se há outra pessoa na foto
  function maior(m, W, H) {
    const marca = new Int32Array(W * H), tam = [0], pilha = new Int32Array(W * H); let k = 0;
    for (let s = 0; s < W * H; s++) { if (marca[s] || m[s] < .5) continue; let n = 0, t = 0; pilha[t++] = s; marca[s] = ++k; while (t) { const i = pilha[--t], x = i % W; n++; if (x && !marca[i - 1] && m[i - 1] >= .5) { marca[i - 1] = k; pilha[t++] = i - 1; } if (x < W - 1 && !marca[i + 1] && m[i + 1] >= .5) { marca[i + 1] = k; pilha[t++] = i + 1; } if (i >= W && !marca[i - W] && m[i - W] >= .5) { marca[i - W] = k; pilha[t++] = i - W; } if (i < W * (H - 1) && !marca[i + W] && m[i + W] >= .5) { marca[i + W] = k; pilha[t++] = i + W; } } tam.push(n); }
    let q = 0, r = 0; tam.forEach((n, i) => { if (n > tam[q]) { r = q; q = i; } else if (i !== q && n > tam[r]) r = i; }); return { marca, q, outro: r && tam[q] ? tam[r] / tam[q] : 0 };
  }
  // m: máscara de 0 a 1. Devolve { foto, linhas } ou { erro }
  function lerContorno(m, W, H) {
    const { marca, q, outro } = maior(m, W, H); if (!q) return { erro: 'nada' }; if (outro > .35) return { erro: 'duas' };
    const faixas = Array.from({ length: H }, (_, y) => { // trechos da pessoa em cada linha, com borda mais fina que o pixel
      const r = []; let a = -1; for (let x = 0; x <= W; x++) { const v = x < W && marca[y * W + x] === q; if (v && a < 0) { const p = x ? m[y * W + x - 1] : 0, c = m[y * W + x]; a = x - (x && p < .5 ? (c - .5) / (c - p || 1) - .5 : 0); } else if (!v && a >= 0) { const c = m[y * W + x - 1], n = x < W ? m[y * W + x] : 0; r.push([a, x - .5 + (n < .5 ? (c - .5) / (c - n || 1) - .5 + .5 : .5)]); a = -1; } } return r;
    }), larg = y => faixas[y]?.reduce((s, [a, b]) => s + b - a, 0) || 0;
    let y0 = 0, y1 = H - 1; while (y0 < H && larg(y0) < 2) y0++; while (y1 > y0 && larg(y1) < 2) y1--; const S = y1 - y0 + 1; if (S < 200) return { erro: 'longe' };
    const Hc = S * (1 - PE - CABELO), chao = y1 + 1 - PE * S, em = f => Math.round(chao - f * Hc), f = y => (chao - y) / Hc, linhas = (a, b) => { const r = []; for (let y = em(b); y <= em(a); y++) if (faixas[y]?.length) r.push(y); return r; }, meio = ([a, b]) => (a + b) / 2, med = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
    // eixo do corpo: do pescoço ao vão das pernas
    const maisLarga = y => faixas[y].reduce((p, c) => c[1] - c[0] > p[1] - p[0] ? c : p), pesc = linhas(.83, .88), xp = med(pesc.map(y => meio(maisLarga(y)))), yp = em(.855), tronco = linhas(.49, .54), xq = med(tronco.map(y => meio(maisLarga(y)))), yq = em(.515);
    let ax = y => xp + (xq - xp) * (y - yp) / (yq - yp), vao = null, seg = 0;
    for (let y = em(.56); y <= em(.36); y++) { const r = faixas[y], v = r.slice(1).map((b, i) => [r[i][1], b[0]]).find(v => Math.abs(meio(v) - ax(y)) < .05 * Hc && v[1] - v[0] >= 1); if (v) { if (++seg >= 4) { vao = { y: y - 3, x: meio(v) }; break; } } else seg = 0; }
    if (vao) { const xv = vao.x, yv = vao.y; ax = y => xp + (xv - xp) * (y - yp) / (yv - yp); }
    // corpo em cada linha: do lado de fora de uma perna ao da outra; "se" e "sd" dizem se o braço aparece solto de cada lado
    const lado = y => {
      const r = faixas[y] || [], x = ax(y); let i = r.findIndex(([a, b]) => x >= a - 1 && x <= b + 1), j = i; if (i < 0) { j = r.findIndex(([a]) => a > x); i = j - 1; if (i < 0 || r[j][0] - r[i][1] > .09 * Hc) return null; }
      const braco = l => l.some(([c, d]) => d - c > .012 * Hc); return { y, a: r[i][0], b: r[j][1], e: x - r[i][0], d: r[j][1] - x, se: braco(r.slice(0, i)), sd: braco(r.slice(j + 1)) };
    };
    // desce do tórax ao começo das coxas; a mão encostada faz a borda saltar, e aquele lado deixa de valer até soltar de novo
    const corpo = new Map(), ant = {}; for (let y = em(.73); y <= em(.45); y++) {
      const l = lado(y); if (!l) continue; for (const [k, s] of [['e', 'se'], ['d', 'sd']]) { const p = ant[k], salto = p && l[k] - p.v > .011 * Hc; if (l[s]) l['ok' + k] = true; else l['ok' + k] = !!p && p.ok && !salto; ant[k] = { v: l['ok' + k] || !p ? l[k] : p.v, ok: l['ok' + k] }; }
      if (l.oke || l.okd) { const w = l.oke && l.okd ? l.b - l.a : 2 * (l.oke ? l.e : l.d), a = l.oke ? l.a : l.b - w; corpo.set(y, { y, w, a, b: a + w, meia: !(l.oke && l.okd), outro: l.oke ? l.d : l.e, torto: Math.abs(l.e - l.d) / (l.e + l.d) }); }
    }
    // é mesmo um adulto em pé, de frente? O pescoço fica perto de 86% da altura e é mais fino que os ombros
    const toda = y => { const r = faixas[y]; return r?.length ? [r[0][0], r.at(-1)[1]] : [0, 0]; }, vao2 = y => { const [a, b] = toda(y); return (b - a) / Hc; };
    let np = 9, fp = 0; for (const y of linhas(.79, .92)) { const w = vao2(y); if (w < np) { np = w; fp = f(y); } } const omb = vao2(em(.80));
    if (fp < .825 || fp > .905 || np > .75 * omb) return { erro: 'pessoa' }; if (omb < .165) return { erro: 'lado' };
    const pega = (a, b, qual, n = .5) => { const t = linhas(a, b), v = t.map(y => corpo.get(y)).filter(Boolean); return v.length < t.length * n ? null : v.reduce((p, c) => qual(c.w, p.w) ? c : p); }, menor = (a, b) => a < b, maiorQ = (a, b) => a > b;
    const cint = pega(.578, .667, menor), umb = pega(.583, .589, menor), quad = pega(.47, .544, maiorQ), tor = [...corpo.values()].find(c => f(c.y) >= .69 && f(c.y) <= .728); if (!cint || !quad) return { erro: 'bracos' };
    for (const c of [cint, quad]) if (c.meia ? c.outro < c.w * .46 : c.torto > .22) return { erro: 'lado' }; // um lado bem maior que o outro: a pessoa está virada
    // pernas mais abertas ou mais fechadas que as do manequim mudam a largura do quadril
    const pe = linhas(.09, .15), pes = pe.map(y => faixas[y]).filter(r => r.length === 2).map(r => (meio(r[1]) - meio(r[0])) / Hc), abre = pes.length ? med(pes) : 0, kq = Math.min(1.03, Math.max(.94, 1.002 - .77 * (abre - .161))), v = x => +(x / Hc).toFixed(4), yo = em(.80); if (pes.length < pe.length * .6 || abre < .05 || abre > .4) return { erro: 'pernas' };
    const foto = { l_ombro: +(.042 + .926 * omb).toFixed(4), l_cintura: v(cint.w * .987), l_quadril: v(quad.w * kq) }; if (umb) foto.l_umbigo = v(umb.w * .984); if (tor) foto.l_torax = v(tor.w * .97); if (vao && f(vao.y) > .41) foto.gancho = +f(vao.y).toFixed(4);
    if (foto.l_cintura < .08 || foto.l_cintura > .36 || foto.l_quadril < .13 || foto.l_quadril > .38 || foto.l_ombro > .42) return { erro: 'pessoa' };
    const [oa, ob] = toda(yo); return { foto, y0, y1, linhas: [{ id: 'ombros', y: yo, a: oa, b: ob }, { id: 'cintura', ...cint }, { id: 'quadril', ...quad }].map(({ id, y, a, b }) => ({ id, y, a, b })), ligada: (x, y) => marca[y * W + x] === q };
  }
  // foto inteira -> acha a pessoa, aproxima e lê de novo, agora com mais detalhe
  async function foto(c) {
    const p = await Escaner.contorno(c); if (!p) return { erro: Escaner.semIA ? 'recorte' : 'nada' }; const { marca, q, outro } = maior(p.v, p.W, p.H); if (!q) return { erro: 'nada' }; if (outro > .35) return { erro: 'duas' };
    let x0 = p.W, y0 = p.H, x1 = 0, y1 = 0; for (let i = 0; i < marca.length; i++) if (marca[i] === q) { const x = i % p.W, y = i / p.W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (y1 >= p.H - 2) return { erro: 'pes' }; if (y0 <= 1) return { erro: 'cabeca' }; const k = c.width / p.W, h = (y1 - y0) * k, g = h * .06; if (h < 260) return { erro: 'longe' };
    const X = Math.max(0, x0 * k - g), Y = Math.max(0, y0 * k - g), w = Math.min(c.width, x1 * k + g) - X, a = Math.min(c.height, y1 * k + g) - Y, z = document.createElement('canvas'); z.width = Math.round(w); z.height = Math.round(a); z.getContext('2d').drawImage(c, -X, -Y);
    const n = await Escaner.contorno(z) || p, r = lerContorno(n.v, n.W, n.H); return r.erro ? r : { ...r, W: n.W, H: n.H };
  }
  const Medir = { lerContorno, foto };
  if (typeof module !== 'undefined') module.exports = Medir; else window.Medir = Medir;
}
