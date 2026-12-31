'use strict';
// Corpo da pessoa: estima as medidas a partir de altura, peso, idade, fita métrica e foto, e leva manequim e roupas para esse corpo.
// Roda inteiro no aparelho.
{
  const T = typeof module !== 'undefined' ? require('./medidas.js') : window.CORPO, ALT = 1.8;
  const idadeW = a => Math.min(1, Math.max(0, (a - 28) / 62)) * .75, vezes = (M, v) => M.map(l => l.reduce((s, x, i) => s + x * v[i], 0)), ponto = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  function resolver(A, b) { // sistema pequeno, por eliminação
    const n = b.length, M = A.map((l, i) => [...l, b[i]]);
    for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; if (f) for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } }
    const x = Array(n); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; } return x;
  }
  // o que a fita mede -> nome na tabela; precisão em cm
  const FITA = { ombros: ['acromio', 1], peito: ['peito', .8], cintura: ['cintura', .8], quadril: ['quadril', .8], entrepernas: ['gancho', 1] };
  // larguras vistas na foto, em fração da altura: [quanto a roupa engorda, precisão]
  const FOTO = { l_ombro: [.2, .020], l_torax: [.5, .016], l_cintura: [1, .013], l_umbigo: [1, .013], l_quadril: [1.1, .013], gancho: [0, .03] };
  const FOLGA = { justa: [.008, .008], normal: [.032, .014], larga: [.07, .03] }; // quanto a roupa da foto engorda a cintura, em metros
  const VIES_GANCHO = { m: 0, f: -2 }; // a virilha do manequim feminino é um pouco mais baixa que a das pessoas
  const adulto = p => +p.idade >= 18, cache = new Map();
  // { corpo: 'm' | 'f', altura (cm), peso (kg), idade, medidas: { ombros, peito, cintura, quadril, entrepernas }, foto: { l_ombro... } }
  function estimar(p) {
    const s = p.corpo === 'f' ? 'f' : 'm', t = T[s], alt = Math.min(215, Math.max(135, +p.altura || t.alt0 * 100)) / 100, idade = Math.min(95, Math.max(18, +p.idade || 32)), e = ALT / alt, md = p.medidas || {}, ft = p.foto || {}, fr = FOLGA[ft.roupa] || FOLGA.normal, ch = JSON.stringify([s, alt, p.peso || 0, idade, md, ft]); if (cache.has(ch)) return cache.get(ch);
    const n = t.K.length, kid = t.K.indexOf('idade'), kg = +p.peso ? Math.min(58, Math.max(13.5, p.peso / alt ** 2)) * alt ** 2 : 0, imc0 = kg ? kg / alt ** 2 : s === 'm' ? 24.6 : 23.8, iq = Math.min(imc0, 42), x = [1, (iq - 23) / 5, Math.max(iq - 23, 0) ** 2 / 100, (idade - 30) / 20, (alt - t.alt0) / .1], w0 = t.K.map((_, k) => x.reduce((a, v, i) => a + v * t.B[i][k], 0)); w0[kid] = idadeW(idade); w0[t.K.indexOf('cheio')] += (imc0 - iq) * .11;
    let P = t.P; if (!kg) { const d = t.B[1].map((v, k) => k === kid ? 0 : v * .85), Pd = vezes(P, d), q = 1 + ponto(d, Pd); P = P.map((l, i) => l.map((v, j) => v - Pd[i] * Pd[j] / q)); } // sem peso: aceita do magro ao forte
    // cada linha: coeficientes das alavancas + folga da roupa na foto (última), valor e precisão, num corpo de 1,80 m
    const L = [], linha = (q, y, sg, roupa = 0) => { const i = t.nomes.indexOf(q); L.push([[...t.A[i].map((v, k) => k === kid ? 0 : v), roupa], y - t.m0[i] - t.A[i][kid] * w0[kid], sg]); };
    for (const [k, [q, sg]] of Object.entries(FITA)) if (+md[k] > 0) linha(q, (+md[k] + (q === 'gancho' ? VIES_GANCHO[s] : t.vies[q] || 0)) / 100 * e, sg / 100 * e);
    for (const [k, [r, sg]] of Object.entries(FOTO)) if (+ft[k] > 0) linha(k, ft[k] * ALT, sg, r); if (Object.keys(ft).length) L.push([[...Array(n).fill(0), 1], ...fr]);
    const vz = kg ? (kg / 1.055 / 1000 + .0031 * (alt / 1.75) ** 3) * e ** 3 : 0; let w = w0.slice(), r = fr[0];
    for (let g = 0; g < 6; g++) {
      const M = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i < n && j < n ? P[i][j] : i === j ? 1 : 0)), b = Array.from({ length: n + 1 }, (_, i) => i < n ? P[i].reduce((a, v, k) => a + v * (k === kid ? 0 : w0[k]), 0) : r), soma = (c, y, sg) => { const q = 1 / sg ** 2; for (let i = 0; i <= n; i++) if (c[i]) { b[i] += c[i] * y * q; for (let j = 0; j <= n; j++) M[i][j] += c[i] * c[j] * q; } };
      for (const l of L) soma(...l); if (vz) { const Hw = vezes(t.H, w), v = t.v0 + ponto(t.gv, w) + ponto(w, Hw) / 2, d = t.gv.map((v, k) => k === kid ? 0 : v + Hw[k]); soma([...d, 0], vz - v + ponto(d, w), .012 * vz); }
      M[kid] = Array(n + 1).fill(0); for (const l of M) l[kid] = 0; M[kid][kid] = 1; b[kid] = 0; const z = resolver(M, b); r = z.pop(); w = z.map((v, k) => k === kid ? w0[kid] : Math.min(5, Math.max(-3, v))); if (!vz) break;
    }
    const cru = Object.fromEntries(t.nomes.map((q, i) => [q, (t.m0[i] + ponto(t.A[i], w)) / e * 100])), m = Object.fromEntries(Object.entries(cru).map(([q, v]) => [q, v - (q === 'gancho' ? VIES_GANCHO[s] : t.vies[q] || 0)])), Hw = vezes(t.H, w), vol = (t.v0 + ponto(t.gv, w) + ponto(w, Hw) / 2) / e ** 3, pesoEst = (vol - .0031 * (alt / 1.75) ** 3) * 1055;
    const fita = Object.fromEntries(Object.entries(FITA).map(([k, [q]]) => [k, +md[k] > 0 ? +md[k] : m[q]])), o = { sexo: s, w, altura: alt * 100, idade, peso: kg || pesoEst, imc: (kg || pesoEst) / alt ** 2, semPeso: !kg, medidas: { ...fita, barriga: m.umbigo, coxa: m.coxa, braco: m.braco, pescoco: m.pescoco }, vista: cru, pernas: fita.entrepernas / alt / 100, erro: t.erro, chave: ch };
    if (cache.size > 40) cache.delete(cache.keys().next().value); cache.set(ch, o); return o;
  }

  // ---------- campos: levam cada ponto do corpo padrão para o corpo da pessoa ----------
  const arq = {}, campos = new Map();
  function abrir(s) { // arquivo com as alavancas de um sexo e a troca que traz o corpo padrão do outro
    return arq[s] ||= Roupa3D.pacote('corpo-' + s).then(({ K, O, H, N, e, b }) => { const nz = N[2], q = new Int8Array(b.length); for (let i = 0, v = 0; i < b.length; i++) { if (i % nz === 0) v = 0; v += b[i] >>> 1 ^ -(b[i] & 1); q[i] = v; } return { K, O, H, N, e, q }; }).catch(x => { delete arq[s]; throw x; });
  }
  function juntar(a, w) { // soma as alavancas numa grade só
    const [nx, ny, nz] = a.N, t = nx * ny * nz, d = new Float32Array(t * 4); w.forEach((p, k) => { if (Math.abs(p) < 1e-4) return; for (let c = 0; c < 3; c++) { const f = p * a.e[k * 3 + c] / 127, o = (k * 3 + c) * t; for (let x = 0, i = o; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++, i++) d[((z * ny + y) * nx + x) * 4 + c] += a.q[i] * f; } });
    return { n: a.N, o: a.O, h: a.H, d };
  }
  // O tecido não gruda na pele: cai do ponto mais saliente (busto, barriga, quadril) e passa reto pelas reentrâncias, sempre por fora do corpo.
  function soltar(c, { topo, cai, borda, perna, lado, ate = -1 }) {
    const { n: [nx, ny, nz], o, h, d } = c;
    if (lado) { const q = Math.round(.19 / h), y1 = Math.round((lado - o[1]) / h); for (let z = 0; z < nz; z++) for (let y = 0; y < y1; y++) { const a = ((z * ny + y) * nx + q) * 4; for (let x = q + 1; x < nx; x++) for (let k = 0; k < 3; k++) d[a + (x - q) * 4 + k] = d[a + k]; } } // saia não segue o braço que passa ao lado
    const cru = d.slice(), P = [4, nx * 4, nx * ny * 4], M = [nx, ny, nz], X = Math.round(borda / h), Y = Math.min(ny - 1, Math.round((topo - o[1]) / h)), em = (x, y, z) => ((z * ny + y) * nx + x) * 4, fr = Array.from({ length: nz }, (_, z) => o[2] + z * h >= .01);
    const kx = x => perna ? Math.min(1, Math.max(0, (x * h - .10) / .05)) : 1; // por dentro da perna o pano não pode sair do lugar
    const baixo = Math.max(0, Math.ceil((ate - o[1]) / h)); // camisa por dentro da calça: abaixo do cós fica rente
    const fora = (i, x, z, v) => { const k = Math.min(1, Math.max(0, (X + 1.5 - x) / 2)), a = fr[z] ? Math.max(cru[i + 2], v[2]) : Math.min(cru[i + 2], v[2]), b = Math.max(cru[i], v[0]); d[i + 2] = cru[i + 2] + (a - cru[i + 2]) * k; d[i] = x ? cru[i] + (b - cru[i]) * k * kx(x) : 0; }; // perto do braço (longe do meio) vale o corpo puro
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) for (let y = Y - 1; y >= baixo; y--) { const i = em(x, y, z), a = i + P[1]; fora(i, x, z, [d[a] > 0 ? d[a] - cai * h : d[i], 0, (fr[z] ? d[a + 2] > 0 : d[a + 2] < 0) ? d[a + 2] + (fr[z] ? -cai : cai) * h : d[i + 2]]); }
    const t = new Float32Array(d.length); for (let r = 0; r < 4; r++) for (let e = 0; e < 3; e++) { t.set(d); for (let z = 0; z < nz; z++) for (let y = baixo; y < Y; y++) for (let x = 0; x < nx; x++) { const i = em(x, y, z), q = [x, y, z][e], a = q ? i - P[e] : e ? i : i + 4, b = q < M[e] - 1 ? i + P[e] : i, sa = !e && !q ? -1 : 1, v0 = (t[a] * sa + 2 * t[i] + t[b]) / 4, v2 = (t[a + 2] + 2 * t[i + 2] + t[b + 2]) / 4; if (r < 3) fora(i, x, z, [v0, 0, v2]); else { const k = Math.min(1, Math.max(0, (X + 1.5 - x) / 2)); d[i] += (v0 - d[i]) * k * kx(x); d[i + 2] += (v2 - d[i + 2]) * k; } } }
    return c;
  }
  function alisar(c, vezes = 2) { // a pele do manequim sai lisa: tira o serrilhado da grade
    const { n: [a, b, z], d } = c, P = [4, a * 4, a * b * 4], M = [a, b, z], t = new Float32Array(d.length);
    for (let r = 0; r < vezes; r++) for (let e = 0; e < 3; e++) { t.set(d); for (let k = 0; k < z; k++) for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { const i = ((k * b + y) * a + x) * 4, q = [x, y, k][e], u = q ? i - P[e] : e ? i : i + 4, v = q < M[e] - 1 ? i + P[e] : i; for (let j = 0; j < 3; j++) d[i + j] = (t[u + j] * (!j && !e && !q ? -1 : 1) + 2 * t[i + j] + t[v + j]) / 4; } }
    return c;
  }
  const CAIMENTO = { solta: { topo: 1.40, cai: .16, borda: .20 }, reta: { topo: .98, cai: .15, borda: .30, perna: true }, saia: { topo: 1.40, cai: .10, borda: .60, lado: 1.22 }, dentro: { topo: 1.40, cai: .16, borda: .20, ate: 1.09 } };
  // de: corpo em que a peça foi feita ('m' ou 'f'); cai: 'solta' (camiseta, casaco), 'dentro' (camisa para dentro da calça), 'saia' (e vestido), 'reta' (calça e short), 'pele' (manequim) ou nada (acessório)
  async function campo(est, de, cai) {
    const ch = est.chave + de + (cai || ''), fim = c => cai === 'pele' ? alisar(c) : cai ? soltar(c, CAIMENTO[cai]) : c; if (campos.has(ch)) return campos.get(ch); if (campos.size > 12) { const [k, v] = campos.entries().next().value; campos.delete(k); v.then(c => c.gl && c.gl === Roupa3D.gl && c.gl.deleteTexture(c.t)).catch(() => {}); }
    const p = (async () => {
      const a = await abrir(est.sexo), K = est.w.length, c = juntar(a, est.w); if (de !== est.sexo) { const v = juntar(a, [...Array(K).fill(0), 1]), [nx, ny, nz] = a.N; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = ((z * ny + y) * nx + x) * 4, q = [a.O[0] + x * a.H + v.d[i], a.O[1] + y * a.H + v.d[i + 1], a.O[2] + z * a.H + v.d[i + 2]], g = Roupa3D.levar(c, Math.max(0, q[0]), q[1], q[2]); for (let k = 0; k < 3; k++) v.d[i + k] += g[k]; } return fim(v); }
      return fim(c);
    })(); campos.set(ch, p); p.catch(() => campos.delete(ch)); return p;
  }
  const Corpo = { estimar, adulto, campo, FITA, FOTO };
  if (typeof module !== 'undefined') module.exports = Corpo; else window.Corpo = Corpo;
}
