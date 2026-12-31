/* Decide o que está na frente da câmera e com que luz, juntando rostos, objetos, classes e pixels.
   Funções puras. Quadro em coordenadas 0..1, já de pé. */

const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const faixa = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/* Índices das 1000 classes do ImageNet (modelo EfficientNet-Lite0) agrupados pelo que interessa na foto. */
const GRUPOS = {
  agua: [445, 449, 460, 472, 484, 536, 576, 638, 639, 693, 718, 780, 814, 842, 871, 913, 914, 973, 975, 976, 977, 978],
  natureza: [500, 649, 672, 825, 912, 958, 970, 972, 974, 979, 980, 984, 987, 998],
  predio: [406, 425, 437, 442, 483, 497, 517, 525, 538, 557, 562, 580, 663, 668, 682, 698, 708, 716, 743, 821, 825, 832, 839, 853, 858, 873, 884, 888, 900, 915, 540, 733],
  interior: [415, 423, 424, 453, 454, 467, 495, 498, 509, 526, 532, 548, 559, 564, 582, 598, 624, 648, 706, 736, 762, 765, 788, 789, 799, 831, 846, 851, 860, 865, 894, 896, 904, 905],
  show: [818, 819, 854],
  comida: [...faixa(923, 946), ...faixa(948, 957), ...faixa(959, 965), 567, 659, 809, 868, 909],
  bebida: [440, 441, 503, 504, 505, 550, 572, 725, 737, 849, 901, 907, 966, 967, 968, 969],
  flor: [...faixa(985, 986), ...faixa(988, 997), 947, 738, 883, 984],
  inseto: faixa(300, 326),
  pet: [...faixa(151, 268), ...faixa(281, 285), 330, 331, 333],
  bicho: [...faixa(0, 150), ...faixa(269, 280), ...faixa(286, 299), ...faixa(327, 397)],
  veiculo: [404, 407, 436, 444, 466, 468, 511, 547, 555, 569, 573, 575, 609, 627, 654, 656, 661, 665, 670, 671, 675, 705, 717, 751, 757, 779, 817, 820, 829, 864, 866, 867, 870, 874],
  tela: [487, 508, 527, 590, 620, 664, 681, 782, 916, 917, 918, 921, 922, 549],
  rua: [704, 919, 920, 829, 468, 705]
};
const DE = new Map(); for (const [g, l] of Object.entries(GRUPOS)) for (const i of l) DE.set(i, [...(DE.get(i) || []), g]);

/** Soma as probabilidades das classes por grupo. cats: [{index, score, categoryName}] */
export function somarClasses(cats) {
  const r = {}; for (const g in GRUPOS) r[g] = 0;
  for (const c of cats || []) for (const g of DE.get(c.index) || []) r[g] += c.score;
  return r;
}

export const COMIDA_ALTA = new Set(['sandwich', 'cake', 'hot dog', 'donut', 'cheeseburger', 'hotdog', 'ice cream', 'ice lolly', 'trifle', 'French loaf', 'burrito']);
export const COPO = new Set(['cup', 'wine glass', 'bottle', 'beer glass', 'beer bottle', 'red wine', 'goblet', 'cocktail shaker', 'wine bottle', 'pop bottle', 'eggnog', 'coffee mug']);
const COCO_COMIDA = new Set(['pizza', 'cake', 'sandwich', 'hot dog', 'donut', 'bowl', 'cup', 'wine glass', 'banana', 'apple', 'orange', 'broccoli', 'carrot']);
const COCO_PET = new Set(['cat', 'dog', 'bird', 'horse', 'cow', 'sheep']);
const COCO_VEICULO = new Set(['car', 'motorcycle', 'bicycle', 'bus', 'truck', 'boat', 'train', 'airplane']);

export const area = b => b.w * b.h;
export const uniao = l => { const x = Math.min(...l.map(b => b.x)), y = Math.min(...l.map(b => b.y)); return { x, y, w: Math.max(...l.map(b => b.x + b.w)) - x, h: Math.max(...l.map(b => b.y + b.h)) - y }; };
export const intersecao = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const dentro = (a, b) => intersecao(a, b) / (area(a) + 1e-6);

/** Separa o que veio do detector em pessoas, bichos, comida e o resto; joga fora rosto falso. */
export function organizar(v) {
  const det = v.objetos || [];
  const pessoas = det.filter(d => d.nome === 'person' && d.conf >= 0.42 && area(d.box) > 0.006);
  const rosto = p => (v.rostos || []).some(r => dentro(r.box, p.box) > 0.5); const k0 = v.classes || {}, lugar = (k0.predio || 0) + (k0.interior || 0) + (k0.natureza || 0) + (k0.agua || 0); for (let i = pessoas.length; i--;) if (pessoas[i].conf < (area(pessoas[i].box) < 0.05 ? 0.58 : lugar > 0.35 ? 0.72 : 0) && !rosto(pessoas[i])) pessoas.splice(i, 1); // vulto duvidoso e sem rosto costuma ser pedra, placa ou cúpula
  const inseto = v.classes?.inseto > 0.35;
  const animais = det.filter(d => COCO_PET.has(d.nome) && d.conf >= (d.nome === 'bird' ? inseto ? 2 : 0.62 : 0.5) && area(d.box) > 0.01);
  const comidas = det.filter(d => COCO_COMIDA.has(d.nome) && d.conf >= 0.4 && area(d.box) > 0.012);
  const veiculos = det.filter(d => COCO_VEICULO.has(d.nome) && d.conf >= 0.5 && area(d.box) > 0.02);
  // rosto só vale se houver uma pessoa em volta, ou se for muito claro e não estiver em cima de um bicho
  const rostos = (v.rostos || []).filter(r => {
    if (animais.some(a => dentro(r.box, a.box) > 0.6) && !pessoas.some(p => dentro(r.box, p.box) > 0.7)) return false;
    return pessoas.some(p => dentro(r.box, p.box) > 0.5) || r.conf >= 0.8;
  }).sort((a, b) => area(b.box) - area(a.box));
  // rosto sem corpo detectado (muito perto da câmera) vira pessoa
  for (const r of rostos) if (!pessoas.some(p => dentro(r.box, p.box) > 0.5)) {
    const b = r.box, x = Math.max(0, b.x - b.w * 0.8), y = Math.max(0, b.y - b.h * 0.4);
    pessoas.push({ nome: 'person', conf: r.conf, suposta: true, box: { x, y, w: Math.min(1, b.x + b.w * 1.8) - x, h: Math.min(1, b.y + b.h * 4) - y } });
  }
  pessoas.sort((a, b) => area(b.box) - area(a.box));
  const maior = pessoas[0] ? area(pessoas[0].box) : 0;
  return { pessoas: pessoas.filter(p => area(p.box) > maior * 0.12), figurantes: pessoas.filter(p => area(p.box) <= maior * 0.12), rostos: rostos.filter(r => area(r.box) > area(rostos[0].box) * 0.12), animais, comidas, veiculos };
}

/** Que luz é essa. sol: altura do sol em graus (ou null). */
export function decidirLuz(v, rostos, sens, sol) {
  const l = v.luz, r = rostos[0], out = { tipo: 'boa', forca: 0 };
  const escura = l.media < 0.17 || (l.p50 < 0.12 && l.media < 0.26);
  const lenta = sens?.fps && sens.fps < 21 && l.media < 0.42; // o celular baixou os quadros para captar mais luz
  const noiteFora = sol != null && sol < -4;
  if (escura || (lenta && (v.ruido > 0.012 || noiteFora)) || (noiteFora && l.media < 0.3)) { out.tipo = 'noite'; out.forca = lim((0.32 - l.media) * 5); }
  if (r?.luz) {
    const fundo = l.media, rel = r.luz.media / (fundo + 0.02);
    if (rel < 0.62 && l.p95 > 0.7 && out.tipo !== 'noite') { out.tipo = 'contraluz'; out.forca = lim((0.75 - rel) * 2.2); }
    else if (out.tipo === 'boa' && r.luz.dureza > 0.42 && r.luz.razao > 2.4 && l.media > 0.36) { out.tipo = 'dura'; out.forca = lim((r.luz.dureza - 0.36) * 4); }
  } else if (out.tipo === 'boa' && v.ceu.estouro > 0.3 && v.ceu.frac > 0.12 && l.p25 < 0.2) { out.tipo = 'contraluz'; out.forca = lim(v.ceu.estouro); }
  if (out.tipo === 'boa' || out.tipo === 'contraluz') {
    const ceuQuente = !(sol > 30) && v.ceu.frac > 0.08 && v.ceu.quente > 13 && v.ceu.colorido > 0.3;
    if (ceuQuente || (sol != null && sol > -3 && sol < 9 && l.calor > 0.8)) out.dourada = true;
  }
  if (out.tipo === 'boa' && !out.dourada && sol != null && sol > 52 && l.desv > 0.24 && v.ceu.frac > 0.05) { out.tipo = 'dura'; out.forca = 0.5; }
  if (out.tipo === 'boa' && l.media < 0.3 && l.p95 < 0.72) { // com branco na cena é roupa ou parede escura, não falta de luz
    out.tipo = 'fraca'; out.forca = lim((0.32 - l.media) * 6); }
  return out;
}

/** Junta tudo. Devolve {tipo, sub, luz, conf, sujeito, pessoas, rostos, ...}. */
export function decidirCena(v, sens = {}, sol = null) {
  const o = organizar(v), k = v.classes || {}, luz = decidirLuz(v, o.rostos, sens, sol), pose = o.pessoas.length ? v.pose : null;
  const base = { ...o, pose, luz };
  const p = o.pessoas[0], r = o.rostos[0];

  if (p) {
    const eh = r ? r.box.h : pose ? alturaRostoPose(pose) : 0;
    const muitas = o.pessoas.filter(q => area(q.box) > area(p.box) * 0.3).length;
    const nr = o.rostos.filter(q => q.box.h > (r?.box.h || 1) * 0.5).length;
    if (sens.frontal && r) return { ...base, tipo: Math.max(muitas, nr) > 1 ? 'grupo' : 'selfie', conf: 0.95, sujeito: sujeitoPessoa(p, r, pose) };
    if (Math.max(muitas, nr) >= 2 && p.box.h > 0.2) return { ...base, tipo: 'grupo', conf: 0.9, sujeito: { box: uniao(o.pessoas.map(q => q.box)), foco: r ? { x: media(o.rostos.map(q => q.cx)), y: media(o.rostos.map(q => q.olhosY)) } : null, tipo: 'grupo' } };
    if (p.box.h < 0.3 && eh < 0.07 && (k.agua + k.natureza + k.predio > 0.15 || v.ceu.frac > 0.12 || v.horizonte.forca > 0.4)) return { ...base, tipo: 'cenario', conf: 0.8, sujeito: sujeitoPessoa(p, r, pose) };
    const torn = pose && [27, 28].some(i => pose[i].v > 0.5 && pose[i].y < 0.985), pernas = pose && [25, 26].some(i => pose[i].v > 0.6 && pose[i].y < 0.97);
    if (eh < 0.15 && (torn || pernas || (p.box.h > 0.45 && p.box.h / p.box.w * (v.prop || 4 / 3) > 2.1))) return { ...base, tipo: 'corpo', conf: 0.9, sujeito: sujeitoPessoa(p, r, pose) };
    return { ...base, tipo: 'retrato', conf: 0.92, sujeito: sujeitoPessoa(p, r, pose) };
  }

  const comida = k.comida + k.bebida, d = o.comidas[0];
  if (o.animais.length) { const a = o.animais[0], turma = o.animais.filter(q => area(q.box) > area(a.box) * 0.25), b = uniao(turma.map(q => q.box)); return { ...base, tipo: 'pet', conf: a.conf, sujeito: { box: b, foco: turma.length > 1 ? { x: b.x + b.w / 2, y: b.y + b.h * 0.3 } : acharCabeca(v, a.box), tipo: 'pet' } }; }
  if ((d && comida > 0.12) || comida > 0.4 || (d && d.conf > 0.6)) {
    const nomes = [...(v.nomes || []), ...o.comidas.filter(c => c.conf > 0.5).map(c => c.nome)];
    const sub = nomes.some(n => COMIDA_ALTA.has(n)) ? 'alto' : nomes.some(n => COPO.has(n) || n === 'espresso') && !nomes.some(n => ['pizza', 'plate', 'bowl'].includes(n)) ? 'copo' : 'raso';
    const caixa = d ? uniao(o.comidas.filter(c => area(c.box) > area(d.box) * 0.35).map(c => c.box)) : v.massa;
    return { ...base, tipo: 'comida', sub, conf: Math.max(comida, d?.conf || 0), sujeito: { box: caixa, foco: centro(caixa), tipo: 'comida' } };
  }
  if (k.tela > 0.45 && k.predio + k.natureza + k.agua < 0.1) return { ...base, tipo: 'documento', conf: k.tela, sujeito: { box: v.massa, foco: centro(v.massa), tipo: 'documento' } };

  const ceu = v.ceu.frac, hz = v.horizonte.forca, aberta = lim(ceu * 1.6) * 0.6 + hz * 0.4;
  const natural = k.natureza + k.agua, compacta = v.massa.forca * lim(1.4 - v.massa.area * 3);
  // o celular apontado para o chão não está vendo céu, mar nem paisagem
  const chao = sens.temSensor ? lim((-20 - sens.pitch) / 18) : 0;
  const crepusculo = !(sol > 30) && chao < 0.5 && luz.tipo !== 'noite' && k.predio < 0.5 && k.flor < 0.6 && ((v.ceu.quente > 10 && v.ceu.colorido > 0.32 && ceu > 0.1 && (natural > 0.12 || hz > 0.35 || k.predio > 0.1)) || (v.brasa > (hz > 0.7 ? 0.025 : 0.05) && (natural > 0.15 || hz > 0.5))); // parede laranja não é pôr do sol
  if (crepusculo && (natural > 0.12 || k.flor + k.inseto < 0.2)) return { ...base, tipo: 'por_do_sol', conf: 0.8, sujeito: massaComo(v, 'cena') };
  if ((k.flor > 0.3 || k.inseto > 0.35 || (k.flor > 0.15 && chao > 0.5)) && ceu < 0.35) return { ...base, tipo: 'detalhe', conf: Math.max(k.flor, k.inseto), sujeito: massaComo(v, 'detalhe') };
  const pontos = {
    mar: k.agua * 1.4 + (hz > 0.3 ? 0.12 : 0) - chao * 0.3,
    paisagem: -chao * 0.6 + k.natureza * 1.3 + aberta * 0.42 + (k.predio < 0.1 ? 0.06 : 0) + (ceu > 0.22 && k.predio < 0.35 ? 0.1 : 0) + v.verde * 0.45 * lim(1.3 - compacta * 1.6) + (v.verde > 0.15 && v.textura > 0.5 ? 0.22 : 0), // mata: verde e detalhe por todo lado
    predio: -chao * 0.4 + k.predio * 1.35 * (1 - 0.22 * aberta) + v.prumo.forca * 0.18 + (v.simetria.forca > 0.5 ? 0.08 : 0),
    interior: k.interior * 1.25 + (ceu < 0.04 ? 0.08 : 0),
    veiculo: (o.veiculos[0]?.conf || 0) * lim(area(o.veiculos[0]?.box || { w: 0, h: 0 }) * 5) + k.veiculo * 0.5,
    show: k.show * 1.3 + (luz.tipo === 'noite' && v.luz.p95 > 0.35 ? lim(v.textura) * 0.5 * (1 - chao) : 0), detalhe: (k.flor + k.inseto) * 1.2,
    padrao: v.textura * lim(1.25 - v.massa.forca * 1.4) * 0.62 * (ceu < 0.05 ? 1 : 0),
    objeto: 0.2 + compacta * 0.45 * (1 - aberta)
  };
  let tipo = 'objeto', m = 0; for (const t in pontos) if (pontos[t] > m) { m = pontos[t]; tipo = t; }
  const suj = tipo === 'veiculo' && o.veiculos[0] ? { box: o.veiculos[0].box, foco: centro(o.veiculos[0].box), tipo: 'veiculo' } : massaComo(v, ['mar', 'paisagem'].includes(tipo) ? 'cena' : tipo);
  return { ...base, tipo, conf: lim(m), sujeito: suj, pontos };
}

/** Cabeça do bicho: num corpo comprido ela é a ponta que sobe acima do dorso; a maior mancha de interesse no alto da caixa. */
function acharCabeca(v, b) {
  const GX = 24, GY = 32, meio = { x: b.x + b.w / 2, y: b.y + b.h * 0.26 }, prop = v.prop || 0.75, comprido = b.w * prop / b.h; // largura/altura em pixels
  if (!v.sal || comprido < 1.05 || b.h > 0.9) return meio;
  const col = new Float32Array(GX), y1 = b.y + b.h * 0.42; let n = 0;
  for (let y = Math.max(0, Math.floor(b.y * GY)); y < Math.min(GY, Math.ceil(y1 * GY)); y++) { n++; for (let x = 0; x < GX; x++) { const u = (x + 0.5) / GX; if (u > b.x && u < b.x + b.w) col[x] += v.sal[y * GX + x] + v.detalhe[y * GX + x] * 3; } }
  const jan = Math.max(2, Math.round(b.h / prop * 0.5 * GX)); let m = -1, mx = meio.x;
  for (let x = Math.floor(b.x * GX); x + jan <= Math.ceil((b.x + b.w) * GX); x++) { let s = 0; for (let i = 0; i < jan; i++) s += col[x + i] || 0; if (s > m) { m = s; mx = (x + jan / 2) / GX; } }
  return { x: Math.max(b.x, Math.min(b.x + b.w, mx)), y: b.y + b.h * 0.24, tam: b.h * 0.42 };
}
const media = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
export const centro = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
function massaComo(v, tipo) { const m = v.massa; return { box: { x: m.x, y: m.y, w: m.w, h: m.h }, foco: { x: m.cx, y: m.cy }, tipo, forca: m.forca }; }
function alturaRostoPose(p) { const o = [7, 8].filter(i => p[i]?.v > 0.5); const dx = o.length === 2 ? Math.abs(p[7].x - p[8].x) : 0; return Math.max(dx * 1.1, Math.abs((p[9].y + p[10].y) / 2 - (p[2].y + p[5].y) / 2) * 3); }
function sujeitoPessoa(p, r, pose) {
  const foco = r ? { x: r.cx, y: r.olhosY } : pose && pose[0].v > 0.5 ? { x: pose[0].x, y: (pose[2].y + pose[5].y) / 2 } : { x: p.box.x + p.box.w / 2, y: p.box.y + p.box.h * 0.1 };
  return { box: p.box, foco, tipo: 'pessoa' };
}

export const NOMES = {
  retrato: 'Retrato', corpo: 'Corpo inteiro', selfie: 'Selfie', grupo: 'Grupo', cenario: 'Pessoa no cenário', pet: 'Bicho', comida: 'Comida', detalhe: 'Detalhe', mar: 'Mar e água',
  paisagem: 'Paisagem', por_do_sol: 'Pôr do sol', predio: 'Arquitetura', interior: 'Interior', veiculo: 'Veículo', show: 'Luzes da noite', padrao: 'Textura', documento: 'Papel ou tela', objeto: 'Objeto'
};
export const NOMES_LUZ = { noite: 'pouca luz', contraluz: 'contraluz', dura: 'sol duro', fraca: 'luz fraca', boa: '' };
