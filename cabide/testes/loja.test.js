const test = require('node:test'), assert = require('assert'), vm = require('vm'), fs = require('fs');
const c = vm.createContext({ URL, console }); c.window = c;
for (const f of ['dados.js', 'motor.js', 'loja.js']) vm.runInContext(fs.readFileSync(__dirname + '/../' + f, 'utf8').replace(/^if \(typeof module.*$/m, ''), c);
const L = c.Loja, igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

test('código de barras confere o dígito final', () => {
  assert(L.eanOk('7891000315507')); assert(L.eanOk('96385074')); assert(L.eanOk('036000291452'));
  assert(!L.eanOk('7891000315508')); assert(!L.eanOk('123')); assert(!L.eanOk(''));
});
test('separa endereço, código de barras e referência', () => {
  igual(L.entender('DD1391-100'), { codigo: 'DD1391-100' }); igual(L.entender('7891000315507'), { ean: '7891000315507' });
  igual(L.entender('www.lojasrenner.com.br/p/camisa'), { link: 'https://www.lojasrenner.com.br/p/camisa' }); igual(L.entender('5536/312'), { codigo: '5536/312' });
  igual(L.entender('javascript:alert(1)'), { codigo: 'javascript:alert(1)' }); igual(L.entender('96385074'), { codigo: '96385074' });
});
test('achado da web só passa com valores conhecidos', () => {
  const a = L.limparAchado({ produto: 'Camisa', cores: ['marinho', 'xadrez', 'marinho'], hex: 'red', tipo: 'nave', modelagem: 'slim', manga: 'longa', certeza: 'total', link: 'http://x.com', medidas: [{ nome: 'Tórax', cm: '106' }, { nome: 'Peso', cm: 9999 }, null] });
  igual([a.cores, a.hex, a.tipo, a.modelagem, a.manga, a.certeza, a.link, a.medidas], [['marinho'], '', '', '', 'longa', 'baixa', '', [{ nome: 'Tórax', cm: 106 }]]);
  assert.equal(L.limparAchado({ marca: 'x' }), null); assert.equal(L.limparAchado(null), null);
});
test('etiqueta vazia não vira nada e número errado some', () => {
  assert.equal(L.limparEtiqueta({ marca: '', codigo: '', ean: '7891000315508' }), null); assert.equal(L.limparEtiqueta(null), null);
  assert.equal(L.limparEtiqueta({ marca: 'Hering', ean: '789 1000 31550 7' }).ean, '7891000315507');
});
