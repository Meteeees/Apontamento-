/* Testes das contas do Mirante, sem navegador. Precisa do Node 22 ou mais novo: node --test mirante/testes/*.mjs */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { atitude, rumo, volta, alturaSol, luzDourada } from '../js/sensores.js';
import { ler, LARG, ALT } from '../js/leitura.js';
import { melhorQuadro, quadroCentral, tamanho, vazio } from '../js/enquadre.js';
import { avaliar, notaDe, miudo, DICAS, alvosPrato } from '../js/fotografo.js';
import { decidirCena, decidirLuz, organizar, somarClasses, NOMES } from '../js/cena.js';
import { receita, ajusteAuto } from '../js/receitas.js';
import { FILMES, tabela, passar, TAB } from '../js/filmes.js';
import { CORPOS, LENTES } from '../js/objetos.js';
import { comum, dadosDaFoto } from '../js/camera.js';
import { converter, longaPara } from '../js/captura.js';
import { chaveFoto } from '../js/pasta.js';
import { alinhar, afinar } from '../js/empilhar.js';
import { medida } from '../js/laboratorio.js';
import { matriz, encaixar, aplica } from '../js/revelar.js';
import { paraTela, pontoTela, pontoEmPe } from '../js/visor.js';
import { prender, MIRA } from '../js/mira.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), le = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const perto = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m || ''} esperava ${b} ± ${d}, veio ${a}`);
/** Miniatura inventada: cor(x, y) de 0 a 1 devolve [r, g, b]. */
const quadro = cor => { const p = new Uint8ClampedArray(LARG * ALT * 4); for (let y = 0; y < ALT; y++) for (let x = 0; x < LARG; x++) { const c = cor((x + 0.5) / LARG, (y + 0.5) / ALT), i = (y * LARG + x) * 4; p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255; } return Object.assign(ler(p, LARG, ALT), { prop: 0.75, rostos: [], objetos: [], classes: somarClasses([]), nomes: [], pose: null, ruido: 0.003, foco: 0.5, coluna: 0 }); };
const xadrez = (x, y, n = 40) => (Math.floor(x * n * 0.75) + Math.floor(y * n)) % 2 ? 24 : -24;
const CEU = [150, 185, 235], SENS = { pitch: 0, roll: 0, giro: 0, yaw: 0, temSensor: true, frontal: false, tanV: 0.641, tanH: 0.481 }, OP = { prop: 0.75, razao: 0.75, escMin: 1, escMax: 1.5, sol: 40 };
const mar = hy => quadro((x, y) => y < hy ? CEU : [30, 70 + xadrez(x, y) / 3, 110 + xadrez(x, y) / 2]);

test('sensores: inclinação, tombo e quarto de volta', () => {
  const p = (x, y, z, f) => atitude(x, y, z, f); perto(p(0, 1, 0).pitch, 0, 0.01); assert.equal(p(0, 1, 0).quarto, 0);
  perto(p(0, 0.7071, 0.7071).pitch, -45, 0.1, 'olhando para baixo'); perto(p(0, 0.7071, 0.7071, true).pitch, 45, 0.1, 'câmera da frente é o contrário');
  assert.equal(p(-1, 0, 0).quarto, 1); assert.equal(p(1, 0, 0).quarto, 3); assert.equal(p(0, -1, 0).quarto, 2); assert.equal(p(0, 0.05, 1).deitado, true); perto(volta(350), -10, 1e-9);
  perto(volta(rumo(0, 90, 0) - rumo(350, 90, 0)), -10, 0.01, 'girar para a direita aumenta o rumo');
});

test('sol: altura ao meio-dia e luz dourada duas vezes por dia', () => {
  let m = -90; for (let h = 0; h < 24; h += 0.1) m = Math.max(m, alturaSol(new Date(Date.UTC(2026, 11, 31) + h * 36e5), -7.1, -34.9)); perto(m, 90 - (23.1 - 7.1), 0.6);
  m = -90; for (let h = 0; h < 24; h += 0.1) m = Math.max(m, alturaSol(new Date(Date.UTC(2026, 5, 21) + h * 36e5), -7.1, -34.9)); perto(m, 90 - (23.4 + 7.1), 0.6);
  assert.ok(luzDourada(new Date(2026, 5, 21), -7.1, -new Date(2026, 5, 21).getTimezoneOffset() / 4).length === 2);
});

test('leitura: horizonte, céu, vazio e cortes na borda', () => {
  for (const y of [0.3, 0.5, 0.7]) { const v = mar(y); perto(v.horizonte.y, y, 0.02); assert.ok(v.horizonte.forca > 0.6); perto(v.ceu.frac, y, 0.06); }
  const branco = quadro(() => [215, 215, 215]); assert.ok(vazio({ x: 0, y: 0, w: 1, h: 1 }, branco) > 0.95); assert.ok(vazio({ x: 0, y: 0, w: 1, h: 1 }, mar(0.4)) < 0.1, 'céu azul não é vazio');
  const torre = quadro((x, y) => x < 0.17 ? [245, 245, 240] : y < 0.65 ? [120, 130, 140] : [30 + xadrez(x, y), 60, 80]); assert.equal(torre.corta.lado?.lado, -1);
  const degrade = quadro(x => { const c = 235 - 130 * x; return [c, c, c]; }); assert.equal(degrade.corta.lado, null, 'céu em degradê não é coisa cortada');
  const pico = quadro((x, y) => y < 0.6 && !(x > 0.35 && x < 0.62) ? CEU : [70 + xadrez(x, y), 60 + xadrez(x, y), 50]); assert.ok(pico.corta.topo, 'pico passando do topo'); perto(pico.corta.topo.x, 0.48, 0.08); assert.equal(mar(0.5).corta.topo, null);
});

test('enquadramento: cabeça inteira, olhos no alto e assunto acompanhado', () => {
  const v = quadro((x, y) => [110 + xadrez(x, y) / 4, 120, 100]), pessoa = (cx, y, h) => { const w = h * 0.78 / 0.75; const b = { x: cx - w / 2, y, w, h }, box = { x: Math.max(0, cx - w * 1.3), y: Math.max(0, y - h * 0.42), w: w * 2.6, h: 1 - Math.max(0, y - h * 0.42) }; return { tipo: 'retrato', rostos: [{ box: b, cx, olhosY: y + h * 0.4, olhaX: 0 }], pessoas: [{ box }], sujeito: { box, foco: { x: cx, y: y + h * 0.4 }, tipo: 'pessoa' }, pose: null, figurantes: [] }; };
  for (const cx of [0.35, 0.5, 0.65]) { const c = pessoa(cx, 0.26, 0.2), q = melhorQuadro(c, v, { ...OP, escMax: 2.2 }), olhos = (0.34 - q.y) / q.h; assert.ok(q.y <= 0.26 - 0.2 * 0.42 + 0.02, 'cabelo dentro'); assert.ok(olhos > 0.2 && olhos < 0.5, `olhos em ${olhos}`); assert.ok(q.x >= -1e-6 && q.x + q.w <= 1 + 1e-6); assert.ok(q.x < cx && q.x + q.w > cx); }
  const cortada = pessoa(0.5, -0.05, 0.3), boa = pessoa(0.5, 0.2, 0.27); assert.ok(melhorQuadro(boa, v, OP).nota > melhorQuadro(cortada, v, OP).nota + 0.15, 'cabeça cortada vale menos');
  const t = tamanho(0.75, 0.5625, 1); perto(t.w / t.h * 0.75, 0.5625, 1e-9); const k = quadroCentral(0.75, 1, 2); perto(k.x + k.w / 2, 0.5, 1e-9);
});

test('nota: o pior ponto puxa para baixo e tudo fica entre 0 e 100', () => {
  const bom = { angulo: 1, quadro: 1, luz: 1, fundo: 1, momento: 1 }; assert.equal(notaDe(bom, 'retrato'), 100); assert.ok(notaDe({ ...bom, luz: 0.1 }, 'retrato') < 62); assert.ok(notaDe({ ...bom, angulo: null }, 'pet') === 100); assert.ok(notaDe({ angulo: 0, quadro: 0, luz: 0, fundo: 0, momento: 0 }, 'mar') === 0);
});

test('prédio: com o celular quase reto, nunca manda apontar para cima ou para baixo', () => {
  for (const pitch of [-6, 0, 6]) for (const lado of [0.2, 0.5, 0.8]) { const v = quadro((x, y) => y < 0.35 ? CEU : [120 + xadrez(x, y), 110, 100]), c = { tipo: 'predio', rostos: [], pessoas: [], sujeito: { box: { x: lado - 0.12, y: 0.35, w: 0.24, h: 0.6 }, foco: { x: lado, y: 0.6 } }, luz: { tipo: 'boa', forca: 0 } }, q = melhorQuadro(c, v, OP), a = avaliar(c, v, { ...SENS, pitch }, q, OP); for (const d of a.dicas) assert.ok(!['mira_cima', 'mira_baixo', 'ceu_bonito', 'ceu_vazio', 'topo_cortado'].includes(d.id), d.id); }
});

test('vazio: céu branco sem assunto não passa por foto boa', () => {
  const v = quadro((x, y) => y < 0.92 ? [214, 214, 214] : [60 + xadrez(x, y), 60, 60]), c = decidirCena(v, SENS, 40), q = melhorQuadro(c, v, OP), a = avaliar(c, v, SENS, q, OP); assert.ok(a.nota < 72, `nota ${a.nota}`);
});

test('barco cortado na lateral pede giro para o lado dele, e o recorte não corta barco inteiro', () => {
  const v = mar(0.55), barco = (x, conf = 0.45) => [{ nome: 'boat', conf, box: { x, y: 0.4, w: 0.26, h: 0.3 } }], ve = () => { const c = decidirCena(v, SENS, 40), q = melhorQuadro(c, v, OP); return { q, a: avaliar(c, v, SENS, q, OP) }; }; v.classes.agua = 0.8;
  for (const [x, id] of [[0.74, 'corta_dir'], [0, 'corta_esq']]) { v.objetos = barco(x); const { q, a } = ve(), fora = x ? q.x + q.w < 0.76 : q.x > 0.24; assert.ok(fora || a.dicas.some(d => d.id === id), `${id}: ou pede o giro, ou deixa o barco fora do recorte`); const f = avaliar(decidirCena(v, SENS, 40), v, SENS, { x: 0, y: 0, w: 1, h: 1, escala: 1, nota: 0.8, partes: {} }, { ...OP, escMax: 1 }); assert.ok(f.dicas.some(d => d.id === id) && f.partes.quadro <= 0.66, `${id} com o quadro inteiro`); } v.objetos = [{ nome: 'person', conf: 0.39, box: { x: 0.03, y: 0.64, w: 0.97, h: 0.34 } }]; assert.ok(!ve().a.dicas.some(d => d.id.startsWith('corta')), 'reflexo não é gente');
  v.objetos = barco(0.62); const { q } = ve(); assert.ok(q.x <= 0.63 && q.x + q.w >= 0.87, `recorte ${q.x.toFixed(2)} a ${(q.x + q.w).toFixed(2)}`);
});

test('cena: vulto pequeno e duvidoso não vira pessoa; gente de verdade vira', () => {
  const v = mar(0.5), p = (conf, box) => ({ nome: 'person', conf, box }); v.objetos = [p(0.52, { x: 0.85, y: 0.7, w: 0.13, h: 0.29 })]; assert.equal(organizar(v).pessoas.length, 0);
  v.objetos = [p(0.8, { x: 0.45, y: 0.5, w: 0.08, h: 0.2 })]; v.classes.agua = 0.6; assert.equal(decidirCena(v, SENS, 40).tipo, 'cenario');
  v.objetos = [p(0.92, { x: 0.2, y: 0.2, w: 0.6, h: 0.8 })]; v.rostos = [{ box: { x: 0.36, y: 0.28, w: 0.28, h: 0.24 }, cx: 0.5, olhosY: 0.37, olhaX: 0, conf: 0.95, luz: { media: 0.3, razao: 1.2, dureza: 0.2, lado: 1, estouro: 0, testa: 1 } }]; assert.equal(decidirCena(v, SENS, 40).tipo, 'retrato'); assert.equal(decidirCena(v, { ...SENS, frontal: true }, 40).tipo, 'selfie');
});

test('cena: sol alto não é pôr do sol, e noite é noite', () => {
  const v = quadro((x, y) => y < 0.6 ? [250 - 60 * y, 150 + 40 * y, 80 + 40 * y] : [40 + xadrez(x, y) / 2, 40, 60]); v.classes.agua = 0.5; assert.equal(decidirCena(v, SENS, 4).tipo, 'por_do_sol'); assert.notEqual(decidirCena(v, SENS, 60).tipo, 'por_do_sol');
  const n = quadro((x, y) => (Math.floor(x * 24) * 7 + Math.floor(y * 32) * 5) % 23 === 0 ? [255, 210, 140] : [10, 10, 18]); assert.equal(decidirLuz(n, [], SENS, -20).tipo, 'noite');
});

test('receitas: toda cena tem filme, lente e modo que existem', () => {
  const ids = new Set(FILMES.map(f => f.id)); for (const tipo of Object.keys(NOMES)) for (const luz of ['boa', 'noite', 'contraluz', 'dura', 'fraca']) { const r = receita({ tipo, luz: { tipo: luz, forca: 0.5, dourada: luz === 'boa' } }, { corpo: 'mirante', lente: 'auto', filme: 'auto' }, {}); assert.ok(ids.has(r.filme), `${tipo}: ${r.filme}`); for (const f of r.filmes) assert.ok(ids.has(f), f); assert.ok(r.esc[0] >= 1 && r.esc[1] >= r.esc[0] && r.esc[1] <= 3); if (r.modo === 'pilha') assert.ok(r.esc[1] <= 2); assert.ok(r.grao > 0 && r.grao < 1 && (luz !== 'noite' || r.grao <= 0.4), 'grão discreto'); if (luz === 'noite' && r.fundo) assert.ok(r.fundo < 0.3, 'à noite o desfoque é leve'); }
  const cinza = v => { const p = new Uint8ClampedArray(36 * 48 * 4); for (let i = 0; i < p.length; i += 4) { const x = v + (i / 4) % 40 - 20; p[i] = p[i + 1] = p[i + 2] = x; p[i + 3] = 255; } return p; }; const e = ajusteAuto(cinza(45), null), c = ajusteAuto(cinza(215), null); assert.ok(e.ev > c.ev, 'cena escura clareia mais que a clara'); for (const a of [e, c]) assert.ok(Math.abs(a.ev) <= 1.36 && a.wb.every(x => x > 0.7 && x < 1.4));
});

test('filmes: 26 receitas sem salto, cinza em ordem e preto e branco sem cor', () => {
  assert.equal(new Set(FILMES.map(f => f.id)).size, FILMES.length); assert.equal(new Set(FILMES.map(f => f.nome)).size, FILMES.length);
  for (const f of FILMES) { let a = -1; for (let i = 0; i <= 24; i++) { const [r, g, b] = passar(f, i / 24, i / 24, i / 24), y = 0.21 * r + 0.72 * g + 0.07 * b; assert.ok(y >= a - 0.004, `${f.id} inverte em ${i}`); assert.ok([r, g, b].every(Number.isFinite)); a = y; } if (f.pb) { const [r, g, b] = passar(f, 0.8, 0.2, 0.1), [r2, g2, b2] = passar(f, 0.1, 0.3, 0.9); assert.ok(Math.max(Math.abs((r - g) - (r2 - g2)), Math.abs((g - b) - (g2 - b2))) < 0.12, `${f.id} tem cor`); } }
  assert.equal(tabela(FILMES[0]).length % (TAB ** 3), 0);
});

test('proporções: a área comum e o recorte convertido caem no mesmo lugar do mundo', () => {
  for (const [a, b] of [[0.75, 0.5625], [0.5625, 0.75], [4 / 3, 16 / 9], [0.75, 0.75]]) { const x = comum(a, b), y = comum(b, a); perto(x.w * a / x.h, y.w * b / y.h, 0.02, `${a} e ${b}`); }
  const q = { x: 0.2, y: 0.1, w: 0.5, h: 0.6 }, r = converter(q, 0.75, 0.75); for (const k in q) perto(r[k], q[k], 1e-6);
  const s = converter({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 }, 0.5625, 0.75); assert.ok(s.x >= -1e-6 && s.y >= -1e-6 && s.x + s.w <= 1 + 1e-6 && s.y + s.h <= 1 + 1e-6);
});

test('girar o celular: ida e volta entre a tela e o mundo em pé', () => {
  for (const k of [0, 1, 2, 3]) { const [a, b] = pontoTela(0.2, 0.7, k), [c, d] = pontoEmPe(a, b, k); perto(c, 0.2, 1e-9); perto(d, 0.7, 1e-9); const r = paraTela({ x: 0.1, y: 0.2, w: 0.3, h: 0.4 }, k); perto(r.w * r.h, 0.12, 1e-9); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1 && r.y + r.h <= 1); }
});

test('endireitar: o recorte girado nunca mostra fora da foto', () => {
  for (const giro of [-8, -3, 0, 3, 8]) for (const queda of [0, 6, 14]) { const base = { q: { x: 0, y: 0, w: 1, h: 1 }, giro, queda, tanV: 0.641, tanH: 0.481 }, q = encaixar(base), M = matriz({ ...base, q }); for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0, 0.5]]) { const [u, v] = aplica(M, x, y); assert.ok(u > -0.004 && u < 1.004 && v > -0.004 && v < 1.004, `giro ${giro} queda ${queda}: ${u.toFixed(3)}, ${v.toFixed(3)}`); } }
});

// ---------- a mira ----------
const E0 = () => ({ meta: null, cand2: null, fim: null, usadas: {}, dica: null, nota: 60 }), G = 180 / Math.PI;
/** Uma pessoa segue o círculo até o ponto do mundo escolhido. mundo(t) diz onde está o alvo de verdade. */
function seguir({ mundo, frontal = false, passos = 60, ganho = 0.15, id = d => d > 0 ? 'mira_dir' : 'mira_esq' }) {
  const E = E0(), s = { ...SENS, frontal }, L = frontal ? -1 : 1, q = { x: 0, y: 0, w: 1, h: 1, escala: 1, nota: 0.5 }, c = { tipo: 'objeto' }, setas = [];
  for (let i = 0; i < passos; i++) { const t = i * 120, w = mundo(t, s), x = 0.5 + L * Math.tan(volta(w.yaw - s.yaw) / G) / (2 * s.tanH), y = 0.5 - Math.tan((w.pitch - s.pitch) / G) / (2 * s.tanV), longe = Math.hypot(x - 0.5, y - 0.5) > 0.03, av = { alvo: longe ? { x, y } : null, dicas: longe ? [{ id: id(x - 0.5), ganho }] : [] }; prender(E, av, c, {}, q, s, OP, t); if (av.alvo) { const d = av.dicas.find(d => MIRA.has(d.id)); setas.push(d.seta); s.yaw = volta(s.yaw + L * Math.max(-2, Math.min(2, (av.alvo.x - 0.5) * 12))); s.pitch -= Math.max(-2, Math.min(2, (av.alvo.y - 0.5) * 12)); } }
  return { E, s, setas, viradas: setas.filter((a, i) => i && a !== setas[i - 1]).length };
}
test('mira: leva até o ponto, sem mudar de ideia, com as duas câmeras', () => {
  for (const frontal of [false, true]) for (const yaw of [-14, 12]) { const r = seguir({ frontal, mundo: () => ({ yaw, pitch: 0 }) }); perto(r.s.yaw, yaw, 2.5, `frontal ${frontal}`); assert.equal(r.viradas, 0); assert.equal(r.E.meta, null, 'some ao chegar'); }
  const r = seguir({ mundo: () => ({ yaw: 175 + 12, pitch: 3 }), passos: 1 }); assert.equal(r.setas.length, 0, 'só promete depois de ver firme');
});
test('mira: opinião que pula de lado a cada instante não vira ordem', () => {
  const r = seguir({ mundo: (t, s) => ({ yaw: s.yaw + ((t / 120) % 2 ? 12 : -12), pitch: 0 }) }); assert.equal(r.setas.length, 0);
});
test('mira: depois de chegar, não manda voltar por pouca coisa', () => {
  let chegou = false; const r = seguir({ passos: 90, ganho: 0.12, mundo: (t, s) => { if (Math.abs(s.yaw - 10) < 1.5) chegou = true; return { yaw: chegou ? 0 : 10, pitch: 0 }; } }); assert.ok(chegou); assert.ok(!r.setas.includes('esq'), r.setas.join());
});

// ---------- textos e arquivos ----------
test('textos: curtos, sem exclamação nem emoji, com seta e motivo', () => {
  const icones = le('js/ui.js'); for (const [id, [t, seta, porque]] of Object.entries(DICAS)) { assert.ok(t.length <= 62, `${id}: ${t.length}`); assert.ok(!/[!\p{Extended_Pictographic}—]/u.test(t + porque), id); assert.ok(new RegExp(`\\b${seta}: '`).test(icones), `ícone ${seta}`); assert.ok(!porque || /[.]$/.test(porque), id); }
  assert.equal(miudo('O topo está cortado: aponte um pouco para cima'), 'aponte um pouco para cima'); assert.equal(miudo('Vire um pouco'), 'vire um pouco'); assert.ok(alvosPrato('alto').some(a => a[0] > -20) && alvosPrato('raso').some(a => a[0] < -80));
  assert.equal(new Set(CORPOS.map(c => c.id)).size, CORPOS.length); assert.equal(new Set(LENTES.map(l => l.id)).size, LENTES.length);
});
test('pilha: acha o tremido da mão, primeiro no quadro todo e depois por região', () => {
  const f = (x, y) => 128 + 40 * Math.sin(x / 7 + 1) * Math.cos(y / 9) + 30 * Math.sin((x + 2 * y) / 13) + 20 * Math.cos(x * y / 900), im = (w, h, k, dx, dy) => Float32Array.from({ length: w * h }, (_, i) => f((i % w) / k + dx, (i / w | 0) / k + dy)), [w, h, dx, dy] = [180, 240, 2.4, -1.3];
  const a = im(w, h, 1, 0, 0), b = im(w, h, 1, dx, dy), r = alinhar(a, b, w, h); perto(r.d[0] * w, -dx, 0.35); perto(r.d[1] * h, -dy, 0.35); perto(r.giro, 0, 0.002);
  const q = afinar(im(540, 720, 3, 0, 0), im(540, 720, 3, dx, dy), 540, 720, a, b, w, h, r.m, 12, 16), o = q.o || q; for (let j = 1; j < 15; j++) for (let i = 1; i < 11; i++) { const u = (i + 0.5) / 12, v = (j + 0.5) / 16, k = (j * 12 + i) * 2; perto((r.m[0] * u + r.m[1] * v + r.m[2] + o[k] - u) * w, -dx, 0.12, 'região x'); perto((r.m[3] * u + r.m[4] * v + r.m[5] + o[k + 1] - v) * h, -dy, 0.12, 'região y'); }
});

test('50 MP: só fotos da câmera, em ordem de tempo, e a de 12 MP sai inteira', () => {
  const l = ['20261231_223532.jpg', '20261231_223532(0).jpg', '20270101_000001.heic', '20261231_223531_001.jpg'].map(chaveFoto).sort(); assert.deepEqual(l.map(k => k.slice(18)), ['20261231_223531_001.jpg', '20261231_223532.jpg', '20261231_223532(0).jpg', '20270101_000001.heic']);
  for (const n of ['Screenshot_20261231_223532.jpg', 'IMG_0001.jpg', '20261231_223532.mp4', '.trashed-1767-20261231_223532.jpg']) assert.equal(chaveFoto(n), null, n);
  const q = { x: 0, y: 0, w: 1, h: 1 }; assert.deepEqual(medida({ ow: 4080, oh: 3060, rot: 0, q }), { W: 4080, H: 3060 }); assert.deepEqual(medida({ ow: 4080, oh: 3060, rot: 1, q }), { W: 3060, H: 4080 }); const m = medida({ ow: 8160, oh: 6120, rot: 0, q }); assert.ok(m.W * m.H <= 25.1e6 && Math.abs(m.W / m.H - 4 / 3) < 0.01);
});

test('noite escura: exposição longa só quando o automático chegou no fim', () => {
  const cap = { exposureTime: { min: 0.42, max: 1000 }, iso: { min: 50, max: 3200 } }, p = (t, L, gente, ev) => longaPara(t, L, cap, gente, ev);
  for (const x of [p(25, 0.01), p(0, 0.01), p(33.3, 0.08), p(50, 0.01, true)]) assert.equal(x, null); // tem folga, não conta o tempo, já está claro, quase não ganha
  assert.deepEqual(p(33.3, 0.01), { ms: 100, iso: 3200 }); assert.equal(p(33.3, 0.01, true).ms, 66.7); const m = p(33.3, 0.05); assert.ok(m.iso > 1700 && m.iso < 1900, m.iso); assert.ok(p(33.3, 0.03, false, -0.5).iso < p(33.3, 0.03).iso);
});

test('foto: lê o tempo e o ISO que a câmera gravou', async () => {
  const faz = le => { // JPEG mínimo: APP0, Exif com a tabela da câmera
    const t = new DataView(new ArrayBuffer(80)), u2 = (o, v) => t.setUint16(o, v, le), u4 = (o, v) => t.setUint32(o, v, le), item = (o, e, tipo, n, v) => { u2(o, e); u2(o + 2, tipo); u4(o + 4, n); tipo === 3 ? u2(o + 8, v) : u4(o + 8, v); };
    t.setUint16(0, le ? 0x4949 : 0x4d4d); u2(2, 42); u4(4, 8); u2(8, 1); item(10, 0x8769, 4, 1, 26); u2(26, 2); item(28, 0x829a, 5, 1, 60); item(40, 0x8827, 3, 1, 3200); u4(60, 1); u4(64, 10);
    return new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xe1, 0, 88, 0x45, 0x78, 0x69, 0x66, 0, 0]), t.buffer, new Uint8Array([0xff, 0xda, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])]);
  };
  for (const le of [true, false]) assert.deepEqual(await dadosDaFoto(faz(le)), { ms: 100, iso: 3200 }); assert.equal(await dadosDaFoto(new Blob([new Uint8Array(64)])), null); assert.equal(await dadosDaFoto(faz(true).slice(0, 40)), null);
});

test('sem internet: o service worker guarda todos os arquivos que o app usa', () => {
  const sw = le('sw.js'), lista = [...sw.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]); for (const f of lista) if (f !== './') assert.ok(fs.existsSync(path.join(RAIZ, f)), `falta ${f}`);
  for (const d of ['js', 'css', 'icones']) for (const f of fs.readdirSync(path.join(RAIZ, d))) assert.ok(lista.includes(`${d}/${f}`), `${d}/${f} fora da lista`); assert.match(sw, /const VERSAO = 'mr-\d{4}-\d\d-\d\d[a-z]'/); assert.ok(sw.includes(`'mr-${le('js/tela-ajustes.js').match(/const VERSAO = '([^']+)'/)[1]}'`), 'a versão dos Ajustes é outra'); assert.ok(!/caches\.keys\(\)[^;]*delete/.test(sw.replace(/startsWith\('mr-'\)/, '')) || sw.includes("startsWith('mr-')"), 'só apaga os próprios caches');
  const m = JSON.parse(le('manifest.webmanifest')); assert.equal(m.id, undefined); for (const i of m.icons) assert.ok(fs.existsSync(path.join(RAIZ, i.src)), i.src); assert.equal(m.display, 'standalone');
});
test('privacidade: nenhum endereço de fora no código, e o olho só busca do próprio site', () => {
  for (const f of fs.readdirSync(path.join(RAIZ, 'js'))) { const u = [...le('js/' + f).matchAll(/https?:\/\/[^\s'"`)]+/g)].map(m => m[0]).filter(x => !x.startsWith('http://www.w3.org/')); assert.deepEqual(u, [], f); } assert.match(le('js/olho-worker.js'), /rede externa bloqueada/); assert.match(le('index.html'), /connect-src 'self' blob: data:"/);
});
