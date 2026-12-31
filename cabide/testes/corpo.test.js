// node --test cabide/testes : corpo estimado e leitura do contorno da foto
const test = require('node:test'), assert = require('node:assert'), C = require('../corpo.js'), Medir = require('../medir.js');
const perto = (a, b, d, n) => assert(Math.abs(a - b) <= d, `${n}: ${a.toFixed(1)} em vez de ${b} (± ${d})`);

test('altura, peso e idade levam às médias de 507 adultos medidos', () => {
  const T = [ // corpo, altura, peso, idade, cintura, quadril, peito (homens), ombros: médias do conjunto bdims, todos e os quartos mais leve e mais pesado
    ['m', 177.7, 78.1, 31.7, 84.5, 97.8, 101, 41.2], ['m', 178.4, 68.2, 28.5, 76.6, 92.1, 94.2, 40.8], ['m', 176.7, 88.9, 35.2, 94.7, 104.1, 107.9, 41.8],
    ['f', 164.9, 60.6, 28.8, 69.8, 95.7, 0, 36.5], ['f', 165.3, 52.1, 27.7, 63.7, 89.3, 0, 35.7], ['f', 164.5, 72.1, 31.9, 79, 103.8, 0, 37.1]];
  for (const [corpo, altura, peso, idade, cin, qua, pei, omb] of T) { const m = C.estimar({ corpo, altura, peso, idade }).medidas, n = corpo + peso; perto(m.cintura, cin, 2.5, n + ' cintura'); perto(m.quadril, qua, 2.5, n + ' quadril'); if (pei) perto(m.peito, pei, 3, n + ' peito'); perto(m.ombros, omb, 1.5, n + ' ombros'); }
});
test('qualquer adulto dá um corpo possível, e mais peso dá mais cintura e quadril', () => {
  for (const corpo of ['m', 'f']) for (const altura of [145, 158, 170, 183, 200]) for (const idade of [18, 40, 80]) { let a = null;
    for (const imc of [17, 21, 25, 30, 36, 44]) {
      const peso = imc * (altura / 100) ** 2, e = C.estimar({ corpo, altura, peso, idade }), m = e.medidas, n = [corpo, altura, idade, imc].join(' '); for (const [k, v] of Object.entries({ ...m, ...e.vista, pernas: e.pernas })) assert(Number.isFinite(v) && v > 0, n + ' ' + k);
      assert(m.cintura > 45 && m.cintura < 190 && m.quadril > 65 && m.quadril < 190 && m.ombros > 27 && m.ombros < 55, n + JSON.stringify(m)); assert(e.pernas > .40 && e.pernas < .52, n + ' pernas ' + e.pernas); if (a) assert(m.cintura > a.cintura && m.quadril > a.quadril, n + ' encolheu com mais peso'); a = m;
    } }
  const s = C.estimar({ corpo: 'f', altura: 165, idade: 30 }); assert(s.semPeso && s.imc > 18 && s.imc < 30);
});
test('a fita métrica vale mais que a conta', () => {
  const md = { ombros: 39, peito: 99, cintura: 80, quadril: 111, entrepernas: 73 }, q = { corpo: 'f', altura: 163, peso: 74, idade: 41 }, e = C.estimar({ ...q, medidas: md }), s = C.estimar(q);
  for (const k in md) { assert.equal(e.medidas[k], md[k]); } assert(Math.abs(e.medidas.cintura - s.medidas.cintura) > 1); assert(e.vista.l_quadril > s.vista.l_quadril);
});
test('as larguras da foto trazem o corpo de volta', () => {
  for (const q of [{ corpo: 'f', altura: 162, peso: 60, idade: 28, medidas: { cintura: 66, quadril: 104 } }, { corpo: 'm', altura: 172, peso: 84, idade: 44, medidas: { cintura: 101, quadril: 99 } }]) {
    const real = C.estimar(q), { medidas, ...so } = q, foto = { roupa: 'justa' }; for (const k of ['l_ombro', 'l_torax', 'l_cintura', 'l_umbigo', 'l_quadril']) foto[k] = real.vista[k] / q.altura + (k === 'l_ombro' ? 0 : .008 * { l_torax: .5, l_cintura: 1, l_umbigo: 1, l_quadril: 1.1 }[k] / 1.8);
    const com = C.estimar({ ...so, foto }), sem = C.estimar(so), erro = e => Math.abs(e.medidas.cintura - real.medidas.cintura) + Math.abs(e.medidas.quadril - real.medidas.quadril); assert(erro(com) < erro(sem) * .7, `${erro(com).toFixed(1)} com foto, ${erro(sem).toFixed(1)} sem`);
  }
});
test('menor de 18 anos ou sem idade não conta como adulto', () => { assert(!C.adulto({ idade: 17 }) && !C.adulto({}) && !C.adulto({ idade: '' }) && C.adulto({ idade: 18 })); });

// boneco desenhado por conta: larguras em fração da altura, a partir do chão
const linha = (T, f) => { let i = T.findIndex(t => t[0] <= f); if (i <= 0) return T[i < 0 ? T.length - 1 : 0][1]; const [a, x] = T[i - 1], [b, y] = T[i]; return y + (x - y) * (f - b) / (a - b); };
const TRONCO = (cin, qua) => [[.90, .032], [.845, .034], [.815, .075], [.80, .125], [.77, .115], [.755, .098], [.71, Math.max(.088, cin / 2 + .003)], [.62, cin / 2], [.55, (cin + qua) / 4 + .004], [.50, qua / 2], [.45, qua / 2]];
function boneco({ cin = .165, qua = .205, alto = 800, W = 700, H = 900, x0 = 350, chao = 850, braco = .055, pe = .16, largo = 1, em = null } = {}) {
  const m = em || new Float32Array(W * H), T = TRONCO(cin, qua), poe = (y, a, b) => { for (let x = Math.max(0, Math.floor(a)); x <= Math.min(W - 1, b); x++) { const v = Math.min(1, x + 1 - a, b - x); if (v > 0) m[y * W + x] = Math.max(m[y * W + x], v); } };
  for (let y = 0; y < H; y++) { const f = (chao - y) / alto; if (f < 0 || f > 1) continue; const k = alto * largo;
    if (f > .87) { const r = Math.sqrt(Math.max(0, 1 - ((f - .935) / .066) ** 2)) * .047; poe(y, x0 - r * k, x0 + r * k); }
    if (f <= .90 && f >= .465) { const w = linha(T, f); poe(y, x0 - w * k, x0 + w * k); }
    if (f < .80 && f > .43) for (const s of [-1, 1]) { const u = (.80 - f) / .36, c = .108 + u * (braco + .045), w = .022 - u * .008; poe(y, x0 + (s * c - w) * k, x0 + (s * c + w) * k); }
    if (f < .47) for (const s of [-1, 1]) { const u = (.47 - f) / .47, c = qua / 4 + .002 + u * (pe / 2 - qua / 4 - .002), w = f < .025 ? .024 : (qua / 4 - .002) * (1 - u) + .019 * u; poe(y, x0 + (s * c - w) * k, x0 + (s * c + w) * k); }
  } return m;
}
const ler = o => Medir.lerContorno(boneco(o), 700, 900);
test('lê ombros, cintura e quadril no contorno', () => { // o app desconta 3,6% da altura (ponta do pé e cabelo), que o boneco não tem
  for (const [cin, qua] of [[.150, .200], [.165, .205], [.190, .215], [.215, .225]]) for (const alto of [420, 800]) { const r = ler({ cin, qua, alto }); assert(!r.erro, `${cin} ${qua} ${alto}: ${r.erro}`); const c = r.foto.l_cintura * .964, u = r.foto.l_quadril * .964; assert(Math.abs(c - cin) < .007, `cintura ${c} em vez de ${cin}`); assert(Math.abs(u - Math.max(qua, (cin + qua) / 2 + .008)) < .007, `quadril ${u} em vez de ${qua}`); assert.deepEqual(r.linhas.map(l => l.id), ['ombros', 'cintura', 'quadril']); for (const l of r.linhas) assert(l.b > l.a && l.y > r.y0 && l.y < r.y1); }
});
test('recusa a foto que não serve, com o motivo certo', () => {
  const erro = (o, e) => assert.equal(ler(o).erro, e, JSON.stringify(o)); assert.equal(Medir.lerContorno(new Float32Array(700 * 900), 700, 900).erro, 'nada'); erro({ alto: 180 }, 'longe'); erro({ largo: .5 }, 'lado'); erro({ pe: .03 }, 'pernas');
  const dois = boneco({ alto: 700, x0: 190 }); boneco({ alto: 700, x0: 520, em: dois }); assert.equal(Medir.lerContorno(dois, 700, 900).erro, 'duas');
  const caixa = new Float32Array(700 * 900); for (let y = 60; y < 850; y++) caixa.fill(1, y * 700 + 230, y * 700 + 470); assert.equal(Medir.lerContorno(caixa, 700, 900).erro, 'pessoa');
});
