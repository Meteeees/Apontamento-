/* Câmeras e lentes que dá para escolher, e os desenhos de cada peça (SVG chapado, sem sombra nem degradê). */

/* razao: largura/altura da foto · modo: normal, dupla (duas fotos), quatro (quatro momentos), pano (vira carrossel) · filme: o que combina quando o filme está no automático */
export const CORPOS = [
  { id: 'mirante', nome: 'Mirante', razao: 3 / 4, rotulo: '3:4', frase: 'O formato da grade do Instagram' },
  { id: 'retratista', nome: 'Retratista', razao: 4 / 5, rotulo: '4:5', frase: 'Ocupa o feed inteiro', vinheta: 0.1 },
  { id: 'cine', nome: 'Cine em pé', razao: 9 / 16, rotulo: '9:16', frase: 'Stories e Reels' },
  { id: 'duas', nome: 'Duas lentes', razao: 1, rotulo: '1:1', frase: 'Quadrada, câmera de colo', vinheta: 0.16 },
  { id: 'instantanea', nome: 'Instantânea', razao: 1, rotulo: '1:1', frase: 'Moldura creme, foto na hora', moldura: 'instante', filme: 'instante' },
  { id: 'compacta', nome: 'Compacta 89', razao: 2 / 3, rotulo: '2:3', frase: 'Data no canto, luz vazada', data: true, vaza: 0.75, vinheta: 0.14, filme: 'verao' },
  { id: 'digital', nome: 'Digital 2003', razao: 3 / 4, rotulo: '3:4', frase: 'Flash na cara e data', data: true, flash: true, filme: 'festa' },
  { id: 'meio', nome: 'Meio quadro', razao: 3 / 4, rotulo: '3:4 + 3:4', frase: 'Duas fotos que conversam', modo: 'dupla' },
  { id: 'quatro', nome: 'Quatro lentes', razao: 3 / 4, rotulo: '4 × 3:4', frase: 'Quatro momentos do mesmo salto', modo: 'quatro' },
  { id: 'panoramica', nome: 'Panorâmica', razao: 12 / 5, rotulo: '12:5', frase: 'Vira carrossel de 3 telas', modo: 'pano' }
];
export const CORPO = Object.fromEntries(CORPOS.map(c => [c.id, c]));

/* mm: equivalente em 35 mm · uw: usa a segunda câmera · fundo: quanto desfocar atrás · fx: efeitos da revelação */
export const LENTES = [
  { id: 'auto', nome: 'Automática', curto: 'Auto', frase: 'Muda com a cena' },
  { id: '13', nome: '13 f/2.2', mm: 13, uw: true, frase: 'Cabe tudo: sala, prédio, vista', fx: { vinheta: 0.05 } },
  { id: '27', nome: '27 f/1.8', mm: 27, frase: 'A lente do A26 inteira' },
  { id: '35', nome: '35 f/2', mm: 35, frase: 'Rua, mesa e corpo inteiro', fundo: 0.3, fx: { vinheta: 0.05 } },
  { id: '50', nome: '50 f/1.4', mm: 50, frase: 'Da cintura para cima', fundo: 0.7, fx: { vinheta: 0.1 } },
  { id: '70', nome: '70 f/2', mm: 70, frase: 'Rosto na proporção certa', fundo: 0.85, fx: { vinheta: 0.1 } },
  { id: 'nevoa', nome: 'Névoa 35', mm: 35, frase: 'Luz espalhada, clima de sonho', fx: { nevoa: 0.55 } },
  { id: 'estrela', nome: 'Estrela 35', mm: 35, frase: 'Lâmpada vira estrela', fx: { estrela: 0.8 } },
  { id: 'anamorfica', nome: 'Cinema 40', mm: 40, frase: 'Risco azul nas luzes', fx: { estrela: 0.9, anam: 1, vinheta: 0.12, ca: 0.003 } },
  { id: 'plastica', nome: 'Plástica 35', mm: 35, frase: 'Borda mole, centro vivo', fx: { plastica: 1, vinheta: 0.6, ca: 0.012 } }
];
export const LENTE = Object.fromEntries(LENTES.map(l => [l.id, l]));
/** Nome da lente que mais se parece com o recorte escolhido sozinho. */
export function lentePerto(mm) { let m = LENTE['27'], d = 1e9; for (const l of LENTES) if (l.mm && !['nevoa', 'estrela', 'anamorfica', 'plastica'].includes(l.id)) { const k = Math.abs(Math.log(l.mm / mm)); if (k < d) { d = k; m = l; } } return m; }

const C = { creme: '#f4ecdd', escuro: '#1d1428', ouro: '#e3b75b', filete: '#a57c34', ameixa: '#5c3d7c', lilas: '#cda8de', vidro: '#110c16', linha: '#4b3b5e', campo: '#7f6c96', super2: '#31253f' };
const svg = (vb, c) => `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${c}</svg>`;
const r = (x, y, w, h, f, rx = 0, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${e}/>`;
const o = (x, y, q, f, e = '') => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" ${e}/>`;
const vidro = (x, y, q) => o(x, y, q, C.escuro, `stroke="${C.filete}" stroke-width="2"`) + o(x, y, q * 0.62, C.vidro, `stroke="${C.linha}" stroke-width="1.5"`) + o(x - q * 0.22, y - q * 0.22, q * 0.17, C.lilas);
const couro = (x, y, w, h, f = C.ameixa) => r(x, y, w, h, f) + `<path d="M${x} ${y + h / 2}h${w}" stroke="${C.super2}" stroke-width="1" stroke-dasharray="1 3"/>`;

const DES = {
  mirante: r(6, 14, 60, 30, C.creme, 4) + couro(6, 21, 60, 16) + r(14, 9, 14, 5, C.ouro, 1) + r(46, 10, 10, 4, C.creme, 1) + vidro(36, 29, 13) + `<path d="M53 27a5 5 0 0 1 10 0z" fill="${C.ouro}"/><path d="M52 27h12" stroke="${C.ouro}" stroke-width="1.5"/>`,
  retratista: r(10, 16, 52, 28, C.escuro, 3, `stroke="${C.campo}" stroke-width="1.5"`) + `<path d="M25 16l4-9h14l4 9z" fill="${C.creme}"/>` + r(10, 22, 52, 14, C.super2) + vidro(36, 30, 14) + r(14, 12, 8, 4, C.creme, 1),
  cine: r(20, 3, 26, 34, C.super2, 3, `stroke="${C.creme}" stroke-width="1.5"`) + vidro(33, 14, 8) + r(26, 26, 14, 6, C.ouro, 1) + r(28, 37, 10, 9, C.creme, 2) + r(46, 9, 8, 6, C.creme, 1),
  duas: r(22, 4, 28, 42, C.super2, 3, `stroke="${C.creme}" stroke-width="1.5"`) + r(26, 1, 20, 4, C.creme, 1) + vidro(36, 15, 7.5) + vidro(36, 34, 9.5) + o(53, 26, 3, C.creme),
  instantanea: `<path d="M10 40V20l8-12h36l8 12v20z" fill="${C.creme}"/>` + r(10, 38, 52, 7, C.filete, 1) + r(16, 41, 40, 1.8, C.escuro) + vidro(36, 25, 10) + r(47, 12, 9, 6, C.escuro, 1) + `<path d="M14 30h8" stroke="#d9654c" stroke-width="3"/><path d="M14 34h8" stroke="${C.ouro}" stroke-width="2"/>`,
  compacta: r(7, 12, 58, 31, C.super2, 7, `stroke="${C.campo}" stroke-width="1.5"`) + r(44, 16, 16, 8, C.creme, 2) + vidro(29, 29, 10) + r(13, 15, 9, 5, C.vidro, 1, `stroke="${C.creme}"`) + r(46, 34, 12, 4, '#d9654c', 1),
  digital: r(9, 13, 54, 30, '#c9c6cf', 5) + r(9, 13, 54, 8, '#e6e3ea', 4) + r(45, 15, 13, 6, C.creme, 1, `stroke="${C.escuro}"`) + vidro(30, 30, 11) + r(48, 27, 10, 10, '#a9a5b2', 2) + r(16, 9, 10, 4, '#e6e3ea', 1),
  meio: r(8, 13, 56, 31, C.creme, 4) + couro(8, 21, 56, 15, C.escuro) + vidro(24, 28, 10) + r(42, 23, 8, 11, C.vidro, 1, `stroke="${C.ouro}" stroke-width="1.5"`) + r(52, 23, 8, 11, C.vidro, 1, `stroke="${C.ouro}" stroke-width="1.5"`) + r(14, 9, 9, 4, C.ouro, 1),
  quatro: r(5, 13, 62, 30, C.super2, 4, `stroke="${C.creme}" stroke-width="1.5"`) + [15, 29, 43, 57].map(x => vidro(x, 30, 5.6)).join('') + r(24, 16, 24, 5, C.creme, 1),
  panoramica: r(1, 17, 70, 24, C.escuro, 3, `stroke="${C.creme}" stroke-width="1.5"`) + r(1, 22, 70, 13, C.super2) + vidro(36, 29, 10) + r(6, 12, 12, 5, C.creme, 1) + r(50, 13, 12, 4, C.ouro, 1)
};
export const desenhoCorpo = id => svg('0 0 72 48', DES[id] || DES.mirante);

/** Lente de frente, com o número gravado. */
export function desenhoLente(l) {
  const e = l.fx || {}, cor = e.nevoa ? C.lilas : e.anam ? '#9fc4d8' : e.estrela ? C.ouro : e.plastica ? '#d9654c' : C.creme, txt = l.id === 'auto' ? 'A' : String(l.mm);
  let miolo = o(24, 24, 11, C.vidro, `stroke="${C.linha}" stroke-width="2"`);
  if (e.estrela && !e.anam) miolo += `<path d="M24 15v18M16.2 19.5l15.6 9M31.8 19.5l-15.6 9" stroke="${C.ouro}" stroke-width="2" stroke-linecap="round"/>`;
  else if (e.anam) miolo = o(24, 24, 11, C.vidro) + `<ellipse cx="24" cy="24" rx="6" ry="10" fill="none" stroke="#9fc4d8" stroke-width="2"/><path d="M12 24h24" stroke="#9fc4d8" stroke-width="2"/>`;
  else if (e.nevoa) miolo += o(24, 24, 7, C.ameixa) + o(24, 24, 3.5, C.lilas);
  return svg('0 0 48 48', o(24, 24, 22, C.escuro, `stroke="${cor}" stroke-width="2"`) + o(24, 24, 16.5, C.super2) + miolo + (e.estrela || e.nevoa || e.anam ? '' : `<text x="24" y="28.6" text-anchor="middle" font-family="Goldman" font-weight="700" font-size="12.5" fill="${C.creme}">${txt}</text>`));
}

/** Rolinho de filme com as cores dele. */
export function desenhoFilme(f) {
  const [a, b, c] = f.tinta || ['#7f6c96', '#31253f', '#bbadca'];
  return svg('0 0 40 48', r(15, 2, 10, 5, C.campo, 1) + r(8, 6, 24, 5, C.linha, 2) + r(9, 10, 22, 29, b) + r(9, 10, 22, 10, a) + r(9, 33, 22, 6, c) + r(8, 38, 24, 5, C.linha, 2) + r(31, 12, 7, 25, C.escuro, 0, `stroke="${C.campo}" stroke-width="1.2"`) + [15, 21, 27, 33].map(y => r(34, y, 2.4, 2.6, C.campo)).join(''));
}
