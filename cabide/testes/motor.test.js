// node --test cabide/testes
const test = require('node:test'), assert = require('node:assert');
const D = require('../dados.js'), M = require('../motor.js');
const hoje = '2026-12-30', ctx = (momento, clima, mais) => ({ momento, clima, hoje, ...mais });
const nomes = l => M.pecasDe(l).map(p => p.nome).join(' + ');
const p = (id, tipo, cor, mais) => ({ ...D.EXEMPLOS.find(e => e.tipo === tipo), id, nome: id, cores: [{ id: cor, hex: D.COR[cor].hex, p: 1 }], estampa: 'lisa', ...mais });

test('todo momento e clima dá looks completos, sem repetir', () => {
  for (const m of D.MOMENTOS) for (const c of D.CLIMAS) for (const chuva of [false, true]) {
    const ls = M.montar(D.EXEMPLOS, ctx(m.id, c.id, { chuva }));
    assert(ls.length >= 5, m.id + c.id);
    assert.equal(new Set(ls.map(M.chave)).size, ls.length);
    for (const l of ls) { assert((l.cima && l.baixo) || l.corpo); assert(l.pes); assert(l.total >= 0 && l.total <= 1); assert(M.motivos(l, ctx(m.id, c.id)).length); }
  }
});
test('o melhor de cada momento respeita o momento', () => {
  const t = (m, c = 'calor') => M.montar(D.EXEMPLOS, ctx(m, c))[0];
  const f = t('formal'); assert.equal(f.camada?.tipo, 'blazer', nomes(f)); assert.equal(f.pes.tipo, 'sapato'); assert.equal(f.cima.tipo, 'camisa');
  const g = t('treino'); assert(g.pes.estilos.includes('esportivo') && g.baixo.tipo === 'short', nomes(g));
  const w = t('trabalho'); assert(!['short', 'chinelo', 'regata'].some(x => M.pecasDe(w).some(q => q.tipo === x)), nomes(w));
  const b = t('praia'); assert.equal(b.baixo.tipo, 'short', nomes(b));
  const fr = t('dia', 'frio'); assert(fr.camada || fr.cima.calor === 3, nomes(fr)); assert.notEqual(fr.baixo.tipo, 'short');
  assert(!t('dia', 'calor').camada);
});
test('regras de cor', () => {
  const s = (a, b, ea, eb) => M.pontuar({ cima: p('a', 'camiseta', a, { estampa: ea || 'lisa' }), baixo: p('b', 'jeans', b, { estampa: eb || 'lisa' }), pes: p('c', 'tenis', 'branco'), acc: [] }, ctx('dia', 'calor')).partes.cor;
  assert(s('vinho', 'bege') > s('vermelho', 'verde'));
  assert(s('branco', 'jeansescuro') > s('preto', 'marinho'));
  assert(s('azul', 'bege') > s('pink', 'laranja') || s('azul', 'bege') > .9);
  assert(s('creme', 'preto') > s('creme', 'preto', 'listras', 'xadrez'));
  assert(s('jeans', 'jeansescuro') < s('branco', 'jeansescuro'));
});
test('peça na lavagem não entra; peça fixada entra', () => {
  const g = D.EXEMPLOS.map(x => x.id === 'ex-1' ? { ...x, lavando: true } : x);
  assert(M.montar(g, ctx('dia', 'calor')).every(l => l.cima?.id !== 'ex-1'));
  const f = M.montar(D.EXEMPLOS, ctx('dia', 'calor', { fixas: ['ex-7', 'ex-22'] }));
  assert(f.length && f.every(l => l.cima.id === 'ex-7' && l.acc.some(a => a.id === 'ex-22')));
  const j = M.montar(D.EXEMPLOS, ctx('dia', 'calor', { fixas: ['ex-14'] }));
  assert(j.every(l => l.camada?.id === 'ex-14'));
});
test('usada ontem perde a vez, e o que a pessoa rejeita cai', () => {
  const a = M.montar(D.EXEMPLOS, ctx('dia', 'calor'))[0];
  const g = D.EXEMPLOS.map(x => x.id === a.cima.id ? { ...x, ultimo: '2026-12-29' } : x);
  assert.notEqual(M.montar(g, ctx('dia', 'calor'))[0].cima.id, a.cima.id);
  const b = M.montar(D.EXEMPLOS, ctx('dia', 'calor', { gosto: { [M.parPeca(a)]: -1, [M.parCor(a)]: -1 } }))[0];
  assert.notEqual(M.chave(b), M.chave(a));
});
test('guarda-roupa incompleto não quebra', () => {
  assert.deepEqual(M.montar([], ctx('dia', 'calor')), []);
  assert.deepEqual(M.montar(D.EXEMPLOS.filter(x => M.vagaDe(x) === 'cima'), ctx('dia', 'calor')), []);
  const s = M.montar(D.EXEMPLOS.filter(x => ['cima', 'baixo'].includes(M.vagaDe(x))), ctx('noite', 'frio'));
  assert(s.length && !s[0].pes);
});
test('300 peças em menos de 1,5 s', () => {
  const g = []; for (let i = 0; i < 300; i++) g.push({ ...D.EXEMPLOS[i % 22], id: 'x' + i, cores: [{ ...D.CORES[(i * 7) % D.CORES.length], p: 1 }] });
  const t = Date.now(); M.montar(g, ctx('dia', 'ameno')); const d = Date.now() - t; console.log(d + ' ms'); assert(d < 1500);
});
test('cor mais perto acerta as próprias cores', () => { for (const c of D.CORES) assert.equal(M.corMaisPerto(M.lab(c.hex)).id, c.id); });

test('volume: larga com reta equilibra, larga com larga perde ponto no trabalho', () => {
  const p = (id, m) => ({ ...D.EXEMPLOS.find(x => x.id === 'ex-' + id), ficha: { modelagem: m } }), c = momento => ({ momento, clima: 'ameno', hoje: '2026-12-30' });
  const nota = (a, b, m) => M.pontuar({ cima: p(4, a), baixo: D.EXEMPLOS.filter(x => x.tipo === 'calca').map(x => ({ ...x, ficha: { modelagem: b } }))[0], acc: [] }, c(m));
  assert(nota('larga', 'reta', 'trabalho').total > nota('reta', 'reta', 'trabalho').total - 1e-9); assert(nota('oversized', 'larga', 'trabalho').total < nota('reta', 'reta', 'trabalho').total);
  assert(M.motivos(nota('larga', 'reta', 'trabalho'), c('trabalho')).some(x => /volume/.test(x))); assert(!M.motivos(nota('reta', 'reta', 'trabalho'), c('trabalho')).some(x => /volume/.test(x)));
});
