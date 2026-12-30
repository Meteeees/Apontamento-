'use strict';
// Listas fixas do app: cores, tipos de peça, estampas, momentos e climas.
// "neutro": 1 combina com tudo; 0.6 é terroso; 0 é cor de verdade.
const CORES = [
  { id: 'branco', nome: 'branco', hex: '#f4f3ef', neutro: 1 },
  { id: 'creme', nome: 'creme', hex: '#eee3cd', neutro: 1 },
  { id: 'bege', nome: 'bege', hex: '#d3bd9b', neutro: 1 },
  { id: 'caqui', nome: 'cáqui', hex: '#b0986c', neutro: 1 },
  { id: 'caramelo', nome: 'caramelo', hex: '#b1703a', neutro: 0.6 },
  { id: 'marrom', nome: 'marrom', hex: '#64442f', neutro: 1 },
  { id: 'cinzaclaro', nome: 'cinza-claro', hex: '#c3c5c8', neutro: 1 },
  { id: 'cinza', nome: 'cinza', hex: '#84878b', neutro: 1 },
  { id: 'grafite', nome: 'grafite', hex: '#46494e', neutro: 1 },
  { id: 'preto', nome: 'preto', hex: '#19191b', neutro: 1 },
  { id: 'marinho', nome: 'azul-marinho', hex: '#1f2b47', neutro: 1 },
  { id: 'jeansescuro', nome: 'jeans escuro', hex: '#34496a', neutro: 1 },
  { id: 'jeans', nome: 'jeans', hex: '#5d7c9f', neutro: 1 },
  { id: 'azul', nome: 'azul', hex: '#2b63c6', neutro: 0 },
  { id: 'azulclaro', nome: 'azul-claro', hex: '#a3c6e6', neutro: 0.4 },
  { id: 'turquesa', nome: 'turquesa', hex: '#2aa7a5', neutro: 0 },
  { id: 'verde', nome: 'verde', hex: '#2c8649', neutro: 0 },
  { id: 'militar', nome: 'verde-militar', hex: '#5a623f', neutro: 0.6 },
  { id: 'verdeclaro', nome: 'verde-claro', hex: '#a9cf9d', neutro: 0 },
  { id: 'amarelo', nome: 'amarelo', hex: '#efca3f', neutro: 0 },
  { id: 'mostarda', nome: 'mostarda', hex: '#c6932c', neutro: 0 },
  { id: 'laranja', nome: 'laranja', hex: '#e4782f', neutro: 0 },
  { id: 'terracota', nome: 'terracota', hex: '#b4563b', neutro: 0 },
  { id: 'vermelho', nome: 'vermelho', hex: '#c6272f', neutro: 0 },
  { id: 'vinho', nome: 'vinho', hex: '#6a2030', neutro: 0.6 },
  { id: 'rosa', nome: 'rosa', hex: '#eaa9ba', neutro: 0 },
  { id: 'pink', nome: 'pink', hex: '#d63a7a', neutro: 0 },
  { id: 'lilas', nome: 'lilás', hex: '#b9a3d6', neutro: 0 },
  { id: 'roxo', nome: 'roxo', hex: '#673c94', neutro: 0 },
];
const COR = Object.fromEntries(CORES.map(c => [c.id, c]));

// vaga: onde a peça entra no look. formal 1 (treino) a 5 (terno). calor 1 (leve) a 3 (quente).
const VAGAS = [
  { id: 'cima', nome: 'Parte de cima' },
  { id: 'baixo', nome: 'Parte de baixo' },
  { id: 'corpo', nome: 'Peça inteira' },
  { id: 'camada', nome: 'Por cima' },
  { id: 'pes', nome: 'Calçados' },
  { id: 'acc', nome: 'Acessórios' },
];
const TIPOS = [
  { id: 'camiseta', nome: 'Camiseta', vaga: 'cima', formal: 2, calor: 1, estilos: ['casual', 'street'], f: 1 },
  { id: 'camisa', nome: 'Camisa', vaga: 'cima', formal: 3.5, calor: 1, estilos: ['social', 'classico', 'casual'], f: 1 },
  { id: 'polo', nome: 'Polo', vaga: 'cima', formal: 3, calor: 1, estilos: ['classico', 'casual'], f: 1 },
  { id: 'regata', nome: 'Regata', vaga: 'cima', formal: 1, calor: 1, estilos: ['esportivo', 'praia', 'casual'], f: 1 },
  { id: 'sueter', nome: 'Suéter', vaga: 'cima', formal: 3, calor: 3, estilos: ['classico', 'casual'] },
  { id: 'moletom', nome: 'Moletom', vaga: 'cima', formal: 1.5, calor: 3, estilos: ['street', 'casual', 'esportivo'] },
  { id: 'calca', nome: 'Calça', vaga: 'baixo', formal: 3, calor: 2, estilos: ['casual', 'classico', 'social'], f: 1 },
  { id: 'jeans', nome: 'Calça jeans', vaga: 'baixo', formal: 2.5, calor: 2, estilos: ['casual', 'street', 'classico'], f: 1 },
  { id: 'short', nome: 'Short ou bermuda', vaga: 'baixo', formal: 1.5, calor: 1, estilos: ['casual', 'praia', 'street'] },
  { id: 'saia', nome: 'Saia', vaga: 'baixo', formal: 2.5, calor: 1, estilos: ['casual', 'classico', 'noite'], f: 1 },
  { id: 'vestido', nome: 'Vestido ou macacão', vaga: 'corpo', formal: 3, calor: 1, estilos: ['casual', 'classico', 'noite'] },
  { id: 'jaqueta', nome: 'Jaqueta ou casaco', vaga: 'camada', formal: 2.5, calor: 3, estilos: ['casual', 'street', 'noite'], f: 1 },
  { id: 'blazer', nome: 'Blazer', vaga: 'camada', formal: 4, calor: 2, estilos: ['social', 'classico', 'noite'] },
  { id: 'tenis', nome: 'Tênis', vaga: 'pes', formal: 2, calor: 1, estilos: ['casual', 'street', 'esportivo'] },
  { id: 'sapato', nome: 'Sapato', vaga: 'pes', formal: 4, calor: 1, estilos: ['social', 'classico', 'noite'] },
  { id: 'bota', nome: 'Bota', vaga: 'pes', formal: 3, calor: 3, estilos: ['street', 'classico', 'noite'], f: 1 },
  { id: 'chinelo', nome: 'Chinelo ou sandália', vaga: 'pes', formal: 1, calor: 1, estilos: ['praia', 'casual'] },
  { id: 'bone', nome: 'Boné ou chapéu', vaga: 'acc', formal: 1.5, calor: 1, estilos: ['street', 'casual', 'esportivo', 'praia'] },
  { id: 'cinto', nome: 'Cinto', vaga: 'acc', formal: 3.5, calor: 1, estilos: ['social', 'classico', 'casual'] },
  { id: 'relogio', nome: 'Relógio', vaga: 'acc', formal: 3, calor: 1, estilos: ['classico', 'social', 'casual', 'noite', 'esportivo'] },
  { id: 'oculos', nome: 'Óculos', vaga: 'acc', formal: 2.5, calor: 1, estilos: ['casual', 'praia', 'street', 'classico'] },
  { id: 'bolsa', nome: 'Bolsa ou mochila', vaga: 'acc', formal: 2.5, calor: 1, estilos: ['casual', 'street', 'classico'], f: 1 },
  { id: 'joia', nome: 'Colar ou pulseira', vaga: 'acc', formal: 3, calor: 1, estilos: ['casual', 'noite', 'classico', 'street'] },
];
const TIPO = Object.fromEntries(TIPOS.map(t => [t.id, t]));

const ESTAMPAS = [
  { id: 'lisa', nome: 'Lisa' }, { id: 'listras', nome: 'Listras' }, { id: 'xadrez', nome: 'Xadrez' },
  { id: 'floral', nome: 'Floral' }, { id: 'poa', nome: 'Bolinhas' }, { id: 'desenho', nome: 'Desenho ou frase' },
];
const ESTILOS = [
  { id: 'casual', nome: 'Casual' }, { id: 'street', nome: 'Street' }, { id: 'esportivo', nome: 'Esportivo' },
  { id: 'classico', nome: 'Clássico' }, { id: 'social', nome: 'Social' }, { id: 'praia', nome: 'Praia' }, { id: 'noite', nome: 'Noite' },
];
const MODELAGENS = [{ id: 'justa', nome: 'Justa' }, { id: 'reta', nome: 'Reta' }, { id: 'larga', nome: 'Larga' }, { id: 'oversized', nome: 'Oversized' }];
const MANGAS = [{ id: 'sem', nome: 'Sem manga' }, { id: 'curta', nome: 'Curta' }, { id: 'media', nome: 'Três quartos' }, { id: 'longa', nome: 'Longa' }];
const LOJAS = ['Adidas', 'Aramis', 'C&A', 'Calvin Klein', 'Centauro', 'Converse', 'Dafiti', 'Decathlon', 'Fila', 'Havaianas', 'Hering', 'Insider', 'Lacoste', "Levi's", 'Marisa', 'Mizuno', 'Netshoes', 'New Balance', 'Nike', 'Olympikus', 'Osklen', 'Pernambucanas', 'Polo Wear', 'Puma', 'Renner', 'Reserva', 'Riachuelo', 'Shein', 'Tommy Hilfiger', 'Vans', 'Youcom', 'Zara'];
const FORMAIS = ['Treino', 'Casual', 'Arrumado', 'Social', 'Gala'];
const CALORES = ['Leve', 'Média', 'Quente'];

// formal: faixa que fica boa. estilo: quanto cada estilo serve. evita: nota do tipo nesse momento.
const MOMENTOS = [
  { id: 'dia', nome: 'Dia a dia', formal: [1.5, 3], estilo: { casual: 1, street: .95, classico: .8, esportivo: .6, praia: .5, social: .5, noite: .4 }, evita: { sapato: .5, blazer: .5 } },
  { id: 'trabalho', nome: 'Trabalho', formal: [3, 4], estilo: { social: 1, classico: 1, casual: .7, street: .4, noite: .5, esportivo: .1, praia: 0 }, evita: { short: .05, regata: .05, chinelo: .02, bone: .1, moletom: .3 } },
  { id: 'encontro', nome: 'Encontro', formal: [2.5, 3.7], estilo: { classico: 1, noite: 1, casual: .85, social: .8, street: .75, esportivo: .2, praia: .2 }, evita: { regata: .25, chinelo: .1, short: .5, bone: .4, moletom: .5 } },
  { id: 'noite', nome: 'Festa', formal: [2.5, 4], estilo: { noite: 1, street: .85, classico: .8, social: .75, casual: .75, esportivo: .2, praia: .15 }, evita: { chinelo: .1, regata: .35, short: .4, moletom: .5, bone: .6, oculos: .2 }, escuro: 1 },
  { id: 'formal', nome: 'Evento formal', formal: [4, 5], estilo: { social: 1, classico: .8, noite: .8, casual: .2, street: .1, esportivo: 0, praia: 0 }, evita: { short: 0, regata: 0, chinelo: 0, bone: 0, moletom: .02, camiseta: .1, jeans: .25, tenis: .15, polo: .35, oculos: .3 }, quer: 'blazer' },
  { id: 'treino', nome: 'Treino', formal: [1, 1.6], estilo: { esportivo: 1, casual: .35, street: .4, praia: .4, classico: .05, social: 0, noite: 0 }, evita: { jeans: 0, camisa: 0, sapato: 0, blazer: 0, sueter: .1, bota: .02, chinelo: .1, cinto: 0, joia: .2, oculos: .4, polo: .2, saia: .1, vestido: .05 } },
  { id: 'praia', nome: 'Praia', formal: [1, 2], estilo: { praia: 1, casual: .75, esportivo: .7, street: .6, classico: .3, social: .05, noite: .1 }, evita: { jeans: .2, calca: .3, sapato: 0, blazer: 0, sueter: .1, moletom: .2, bota: 0, cinto: .1, jaqueta: .1, tenis: .55 } },
  { id: 'viagem', nome: 'Viagem', formal: [1.5, 2.7], estilo: { casual: 1, street: .95, esportivo: .85, classico: .7, praia: .5, social: .3, noite: .3 }, evita: { sapato: .3, blazer: .4, chinelo: .5, regata: .5 } },
];
const MOMENTO = Object.fromEntries(MOMENTOS.map(m => [m.id, m]));
const CLIMAS = [{ id: 'calor', nome: 'Calor' }, { id: 'ameno', nome: 'Ameno' }, { id: 'frio', nome: 'Frio' }];

// Guarda-roupa de exemplo: só aparece enquanto não há peça cadastrada e nunca é salvo.
const ex = (id, tipo, nome, cores, mais) => {
  const t = TIPO[tipo];
  return { id: 'ex-' + id, tipo, nome, cores: cores.split(' ').map((c, i, l) => ({ id: c, hex: COR[c].hex, p: i ? .3 / (l.length - 1) : (l.length > 1 ? .7 : 1) })),
    estampa: 'lisa', formal: t.formal, calor: t.calor, estilos: t.estilos, usos: 0, exemplo: true, ...mais };
};
const EXEMPLOS = [
  ex(1, 'camiseta', 'Camiseta branca', 'branco'),
  ex(2, 'camiseta', 'Camiseta vinho', 'vinho'),
  ex(3, 'camiseta', 'Camiseta listrada', 'creme marinho', { estampa: 'listras' }),
  ex(4, 'camisa', 'Camisa azul-clara', 'azulclaro'),
  ex(5, 'camisa', 'Camisa xadrez', 'terracota creme marinho', { estampa: 'xadrez', formal: 2.5, estilos: ['casual', 'street'] }),
  ex(6, 'polo', 'Polo verde-militar', 'militar'),
  ex(7, 'regata', 'Regata de treino', 'turquesa', { estilos: ['esportivo', 'praia'] }),
  ex(8, 'moletom', 'Moletom cinza', 'cinza'),
  ex(9, 'jeans', 'Jeans escuro', 'jeansescuro'),
  ex(10, 'calca', 'Calça de sarja bege', 'bege'),
  ex(11, 'calca', 'Calça social grafite', 'grafite', { formal: 4, estilos: ['social', 'classico'] }),
  ex(12, 'short', 'Bermuda cáqui', 'caqui'),
  ex(13, 'short', 'Short de treino preto', 'preto', { formal: 1, estilos: ['esportivo', 'praia'] }),
  ex(14, 'jaqueta', 'Jaqueta jeans', 'jeans', { calor: 2 }),
  ex(15, 'blazer', 'Blazer marinho', 'marinho'),
  ex(16, 'tenis', 'Tênis branco', 'branco cinzaclaro'),
  ex(17, 'tenis', 'Tênis de corrida', 'laranja preto', { formal: 1, estilos: ['esportivo'] }),
  ex(18, 'sapato', 'Sapato caramelo', 'caramelo'),
  ex(19, 'chinelo', 'Chinelo preto', 'preto'),
  ex(20, 'cinto', 'Cinto caramelo', 'caramelo'),
  ex(21, 'relogio', 'Relógio', 'preto cinzaclaro'),
  ex(22, 'bone', 'Boné marinho', 'marinho'),
];
if (typeof module !== 'undefined') module.exports = { CORES, COR, VAGAS, TIPOS, TIPO, ESTAMPAS, ESTILOS, FORMAIS, CALORES, MOMENTOS, MOMENTO, CLIMAS, EXEMPLOS };
