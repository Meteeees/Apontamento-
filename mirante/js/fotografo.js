/* O fotógrafo: dá a nota da foto antes do clique e escolhe a única dica que mais melhora ela agora.
   Funções puras. Recebe a cena (cena.js), as medidas (leitura.js), os sensores e o recorte (enquadre.js). */
import { melhorQuadro, vazio, coisas } from './enquadre.js';

const lim = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const G = 180 / Math.PI;
const rampa = (v, ruim, bom) => lim((v - ruim) / (bom - ruim));
/** 1 dentro de [a, b]; cai até 0 a "folga" de distância. */
const faixa = (v, a, b, folga) => v < a ? lim(1 - (a - v) / folga) : v > b ? lim(1 - (v - b) / folga) : 1;

/** seta: cima, baixo, esq, dir, frente, tras, volta, reto, luz, espera, foco, firme */
export const DICAS = {
  abaixa_cintura: ['Abaixe o celular até a cintura da pessoa', 'baixo', 'Da altura da cintura as pernas não encolhem e o corpo fica na proporção certa.'],
  sobe_corpo: ['Suba o celular até a cintura da pessoa', 'cima', 'Muito de baixo, os pés crescem e a cabeça some.'],
  sobe_olhos: ['Suba o celular até a altura dos olhos', 'cima', 'De baixo para cima aparecem queixo e narinas.'],
  desce_olhos: ['Desça o celular até a altura dos olhos', 'baixo', 'De muito alto a testa cresce e o corpo encolhe.'],
  sobe_selfie: ['Suba um pouco o celular e olhe para a lente', 'cima', 'A câmera logo acima dos olhos afina o rosto e abre o olhar.'],
  passo_tras: ['Dê um passo para trás; o zoom faz o resto', 'tras', 'De muito perto o nariz cresce. De longe, com zoom, o rosto fica natural.'],
  afasta: ['Dê um passo para trás', 'tras', 'O assunto não cabe com folga no quadro.'],
  aproxima: ['Chegue mais perto', 'frente', 'O assunto está pequeno e o fundo ganha dele.'],
  pes: ['Os pés estão cortados: incline para baixo', 'baixo', 'Ou mostra os pés com chão embaixo, ou corta acima do joelho.'],
  prato_45: ['Incline até 45 graus', 'gira', 'É o ângulo de quem está sentado à mesa: mostra o prato e a altura da comida.'],
  prato_cima: ['Fotografe bem de cima, paralelo à mesa', 'gira', 'Pizza, prato raso e mesa posta ficam melhores vistos de cima.'],
  prato_frente: ['Desça até a altura do prato', 'baixo', 'De frente aparecem as camadas.'],
  prato_nivel: ['Quase: deixe o celular paralelo à mesa', 'gira', 'De cima, qualquer inclinação entorta o prato.'],
  bicho_olhos: ['Agache até a altura dos olhos dele', 'baixo', 'De cima ele vira um bichinho no chão. Na altura dele, vira retrato.'],
  agacha: ['Agache: fotografe na altura dele', 'baixo', 'De pé, olhando para baixo, é como todo mundo vê. Mais baixo, o fundo se afasta.'],
  reto: ['Deixe o celular reto, sem inclinar', 'gira', 'Inclinado, as paredes parecem cair para trás.'],
  paralelo: ['Deixe o celular paralelo à superfície', 'gira', 'Textura e papel pedem o celular bem de frente.'],
  nivela: ['Endireite o celular', 'reto', 'Horizonte torto é a primeira coisa que o olho nota.'],
  contraluz: ['Luz atrás: gire até a luz bater no rosto', 'volta', 'Com a luz nas suas costas, o rosto acende e a cor aparece.'],
  contraluz_dourado: ['Luz atrás e baixa: ponha a cabeça na frente do sol', 'luz', 'No fim da tarde o contraluz desenha um contorno dourado no cabelo.'],
  sol_duro: ['Sol forte no rosto: vá para uma sombra clara', 'luz', 'Marquise, árvore ou beira de porta: a luz fica macia e o olho abre.'],
  luz_lado: ['Metade do rosto no escuro: vire um pouco para a luz', 'volta', 'Um lado mais escuro dá volume; escuro demais esconde a pessoa.'],
  luz_chapada: ['Gire o rosto uns 30 graus para o lado da luz', 'volta', 'Luz de frente achata. De lado ela desenha o rosto.'],
  pouca_luz: ['Pouca luz: chegue perto de uma janela ou lâmpada', 'luz', 'Mais luz no assunto vale mais que qualquer ajuste.'],
  noite_rosto: ['Rosto no escuro: procure uma vitrine ou poste', 'luz', 'À noite, a luz da rua vira estúdio: ponha a pessoa de frente para ela.'],
  sol_pino: ['Sol a pino: procure sombra ou espere a luz baixar', 'luz', 'Com o sol alto a cor lava e as sombras ficam duras.'],
  topo_cortado: ['O topo está cortado: aponte um pouco para cima', 'cima', 'Com o pico inteiro e um respiro de céu em cima, a cena ganha altura.'],
  topo_predio: ['O topo está cortado: afaste-se ou mostre só um detalhe', 'tras', 'Prédio inteiro ou detalhe de perto. O meio-termo parece erro.'],
  corta_esq: ['Tem algo cortado à esquerda: mostre inteiro ou tire', 'esq', 'O que é cortado pela metade na borda rouba o olhar. Vire para ele ou para o outro lado.'],
  corta_dir: ['Tem algo cortado à direita: mostre inteiro ou tire', 'dir', 'O que é cortado pela metade na borda rouba o olhar. Vire para ele ou para o outro lado.'],
  vazio: ['Falta assunto: chegue perto de algo que chame o olhar', 'frente', 'Céu branco ou parede lisa ocupando quase tudo deixa a foto sem história.'],
  sol_alto: ['Sol alto: esta vista rende mais no fim da tarde', 'luz', 'Com o sol baixo as sombras ficam longas e a cor esquenta.'],
  fundo: ['Fundo cheio: dê dois passos para o lado', 'volta', 'Fundo simples faz o assunto saltar.'],
  poste: ['Tem algo saindo da cabeça: dê um passo para o lado', 'volta', 'Poste, galho ou quadro atrás da cabeça gruda nela na foto.'],
  linha_cabeca: ['A linha do fundo corta a cabeça: abaixe um pouco', 'baixo', 'Deixe a cabeça inteira contra o céu ou inteira contra o fundo.'],
  olho_fechado: ['Olho fechado: espere o olhar abrir', 'espera', ''],
  sorriso: ['Puxe assunto e espere o sorriso', 'espera', 'Conte até três e dispare no dois: a expressão sai natural.'],
  firme: ['Segure firme: cotovelos no corpo', 'firme', 'Com pouca luz, qualquer tremida borra.'],
  foco: ['Toque no assunto para focar', 'foco', ''],
  apoio: ['Apoie o celular em algo firme', 'firme', 'À noite o app soma vários cliques. Parado, ele capta muito mais luz.'],
  mira_dir: ['Vire um pouco para a direita', 'dir', ''], mira_esq: ['Vire um pouco para a esquerda', 'esq', ''],
  mira_cima: ['Aponte um pouco mais para cima', 'cima', ''], mira_baixo: ['Aponte um pouco mais para baixo', 'baixo', ''],
  ceu_bonito: ['Céu bonito: aponte um pouco para cima', 'cima', 'Com o horizonte embaixo, o céu vira o assunto.'],
  ceu_vazio: ['Céu sem graça: aponte um pouco para baixo', 'baixo', 'Com o horizonte no alto, sobra espaço para o que interessa.'],
  reflexo: ['Abaixe perto da água: o reflexo cresce', 'baixo', ''],
  frente: ['Ponha algo na frente, como pedra ou planta', 'frente', 'Um primeiro plano dá profundidade à paisagem.'],
  silhueta: ['Ponha alguém ou algo na frente do sol', 'frente', 'Contra o sol baixo, qualquer forma vira silhueta.'],
  centro: ['Quase simétrico: leve o eixo para o meio', 'dir', 'Simetria só funciona exata. O círculo mostra o centro.'],
  procura: ['Aponte para o que você quer fotografar', 'foco', '']
};

const PESOS = {
  retrato: [0.18, 0.30, 0.27, 0.13, 0.12], selfie: [0.15, 0.30, 0.30, 0.10, 0.15], corpo: [0.28, 0.32, 0.19, 0.13, 0.08], grupo: [0.13, 0.37, 0.22, 0.08, 0.20],
  cenario: [0.08, 0.50, 0.24, 0.10, 0.08], pet: [0.26, 0.32, 0.20, 0.10, 0.12], comida: [0.32, 0.30, 0.23, 0.07, 0.08], detalhe: [0.20, 0.36, 0.20, 0.14, 0.10],
  mar: [0.08, 0.50, 0.32, 0.03, 0.07], paisagem: [0.08, 0.50, 0.32, 0.03, 0.07], por_do_sol: [0.06, 0.52, 0.32, 0.03, 0.07],
  predio: [0.30, 0.42, 0.17, 0.04, 0.07], interior: [0.28, 0.42, 0.18, 0.05, 0.07], show: [0.05, 0.45, 0.3, 0.05, 0.15], veiculo: [0.2, 0.4, 0.2, 0.12, 0.08],
  padrao: [0.35, 0.30, 0.20, 0.05, 0.10], documento: [0.45, 0.30, 0.15, 0.02, 0.08], objeto: [0.20, 0.36, 0.22, 0.14, 0.08]
};
export const PARTES = ['angulo', 'quadro', 'luz', 'fundo', 'momento'];
export const NOME_PARTE = { angulo: 'Ângulo', quadro: 'Enquadramento', luz: 'Luz', fundo: 'Fundo', momento: 'Momento' };
const GENTE = new Set(['retrato', 'selfie', 'corpo', 'grupo', 'cenario']);

/** Nota de 0 a 100 a partir das partes. O pior ponto puxa para baixo: foto boa não tem defeito grave. */
export function notaDe(partes, tipo) {
  const P = PESOS[tipo] || PESOS.objeto, val = PARTES.map(k => partes[k]); let so = 0, pe = 0; val.forEach((n, i) => { if (n != null) { so += n * P[i]; pe += P[i]; } });
  const pior = Math.min(...val.map((n, i) => n == null || P[i] < 0.15 ? 1 : n)), bruta = so / pe * (0.74 + 0.26 * rampa(pior, 0.1, 0.65)); return Math.round(100 * lim(rampa(bruta, 0.2, 1)));
}

/** Avalia o quadro. s: {pitch, roll, giro, temSensor, frontal, tanV, tanH, fps}. op: as mesmas de melhorQuadro, mais {sol, uw}. */
export function avaliar(c, v, s, q, op = {}) {
  const cand = []; // [id, perda, extra]
  const P = PESOS[c.tipo] || PESOS.objeto;
  const poe = (id, parte, perda, extra) => { if (perda > 0) cand.push({ id, ganho: P[parte] * perda, ...extra }); };
  const a = notaAngulo(c, v, s, q, poe), e = notaQuadro(c, v, s, q, op, poe), l = notaLuz(c, v, s, op, poe), f = notaFundo(c, v, q, poe), m = notaMomento(c, v, s, poe);
  const partes = { angulo: a, quadro: e.nota, luz: l, fundo: f, momento: m };
  cand.sort((x, y) => y.ganho - x.ganho);
  return { nota: notaDe(partes, c.tipo), partes, dicas: cand.slice(0, 4), alvo: e.alvo, medidor: medidor(c, s) };
}

/** Elevação (graus) de um ponto do quadro em relação à câmera: + = acima do celular. */
const elevacao = (y, s) => s.pitch - Math.atan((y - 0.5) * 2 * s.tanV) * G;

function notaAngulo(c, v, s, q, poe) {
  let perto = 1;
  const r = c.rostos[0];
  if (r && (c.tipo === 'retrato' || c.tipo === 'corpo')) { // distância pela largura do rosto (~14,5 cm)
    const dist = 0.145 / (2 * s.tanH * r.box.w); perto = rampa(dist, 0.24, 0.8); poe('passo_tras', 0, (1 - perto) * 0.9);
  }
  if (!s.temSensor) return r ? 0.5 + 0.5 * perto : null;
  const t = c.tipo, b = c.sujeito.box, ce = elevacao(b.y + b.h / 2, s); let n = 1;
  if (t === 'corpo') {
    const y0 = 0.5 + Math.tan(lim(s.pitch, -70, 70) / G) / (2 * s.tanV), topo = Math.min(b.y, r ? r.box.y - r.box.h * 0.4 : b.y), k = (y0 - topo) / (b.y + b.h - topo); // 0 = cabeça, 1 = pés
    n = k < 0.42 ? lim(1 - (0.42 - k) / 0.55) : k > 0.8 ? lim(1 - (k - 0.8) / 0.6, 0.3) : 1;
    if (k < 0.36) poe('abaixa_cintura', 0, 1 - n); else if (k > 1.0) poe('sobe_corpo', 0, (1 - n) * 0.7);
  } else if (t === 'retrato' || t === 'grupo') {
    const el = elevacao(c.sujeito.foco?.y ?? 0.4, s); n = faixa(el, -14, 5, el > 0 ? 22 : 34);
    if (el > 8) poe('sobe_olhos', 0, 1 - n); else if (el < -20) poe('desce_olhos', 0, (1 - n) * 0.9);
  } else if (t === 'selfie') {
    const el = elevacao(c.sujeito.foco?.y ?? 0.4, s); n = faixa(el, -28, -2, 24); if (el > 2) poe('sobe_selfie', 0, 1 - n); else if (el < -36) poe('desce_olhos', 0, (1 - n) * 0.8);
  } else if (t === 'pet') {
    const el = elevacao(b.y + b.h * 0.25, s); n = faixa(el, -16, 14, 38); if (el < -22) poe('bicho_olhos', 0, 1 - n);
  } else if (t === 'comida') {
    const alvos = alvosPrato(c.sub), d = Math.min(...alvos.map(x => Math.abs(s.pitch - x[0]) - x[1])); n = lim(1 - Math.max(0, d) / 26, 0.1);
    if (d > 5) { const x = alvos.reduce((p, o) => Math.abs(s.pitch - o[0]) < Math.abs(s.pitch - p[0]) ? o : p); poe(x[0] < -80 ? (s.pitch < -74 ? 'prato_nivel' : 'prato_cima') : x[0] < -30 ? 'prato_45' : 'prato_frente', 0, 1 - n); }
  } else if (t === 'detalhe' || t === 'objeto' || t === 'veiculo') {
    if (s.pitch < -80) n = 0.92; else { n = faixa(ce, -34, 20, 36); if (ce < -42) poe('agacha', 0, (1 - n) * (t === 'detalhe' ? 1 : 0.8)); }
  } else if (t === 'predio' || t === 'interior') {
    const p = Math.abs(s.pitch); n = p > 34 ? 0.86 : faixa(s.pitch, -3, 4, 20); if (p > 7 && p <= 34) poe('reto', 0, 1 - n);
  } else if (t === 'padrao' || t === 'documento') {
    const d = Math.min(Math.abs(s.pitch), Math.abs(s.pitch + 90)); n = faixa(d, 0, 4, 18); if (d > 7) poe('paralelo', 0, 1 - n);
  } else n = faixa(s.pitch, -24, 22, 40);
  // rolagem: o app endireita sozinho até 6 graus; acima disso, pede ajuda
  if (Math.abs(s.pitch) < 62) { const k = Math.abs(s.roll); if (k > 5) { const z = lim((k - 5) / 12); n *= 1 - 0.5 * z; poe('nivela', 0, 0.4 + 0.6 * z); } }
  return n * (0.45 + 0.55 * perto);
}
export const alvosPrato = sub => sub === 'alto' ? [[-12, 13], [-45, 8]] : sub === 'copo' ? [[-88, 6], [-45, 9], [-14, 12]] : [[-88, 6], [-45, 9]];

/** Medidor de inclinação para as cenas em que o ângulo exato importa. */
function medidor(c, s) {
  if (!s.temSensor) return null;
  if (c.tipo === 'comida') return { alvos: alvosPrato(c.sub).map(a => a[0] === -88 ? -90 : a[0]), pitch: s.pitch };
  if (c.tipo === 'predio' || c.tipo === 'interior') return { alvos: [0], pitch: s.pitch };
  if (c.tipo === 'documento' || c.tipo === 'padrao') return { alvos: [Math.abs(s.pitch) < 45 ? 0 : -90], pitch: s.pitch };
  return null;
}

function notaQuadro(c, v, s, q, op, poe) {
  const reto = (c.tipo === 'predio' || c.tipo === 'interior') && s.temSensor && Math.abs(s.pitch) <= 34; // parede se fotografa com o celular reto: aqui só se mira para os lados
  let n = q.nota; const livre = melhorQuadro(c, v, { ...op, folga: 0.3, folgaY: reto ? 0 : 0.3, passos: 9 });
  const dif = livre.nota - q.nota, dx = livre.x + livre.w / 2 - q.x - q.w / 2, dy = reto ? 0 : livre.y + livre.h / 2 - q.y - q.h / 2, p = q.partes;
  let alvo = null; const b = c.sujeito.box, corte = 0.012;
  // o que o recorte não resolve: tamanho e posição
  const cabe = Math.max(b.w / q.w, b.h / q.h);
  if (GENTE.has(c.tipo) || ['pet', 'comida', 'detalhe', 'objeto', 'veiculo'].includes(c.tipo)) {
    const tocaBaixo = b.y + b.h > 1 - corte, tocaTopo = b.y < corte, tocaLado = b.x < corte || b.x + b.w > 1 - corte;
    if (c.tipo === 'corpo' && tocaBaixo && !tocaTopo) { poe('pes', 1, 0.75); n = Math.min(n, 0.5); }
    else if ((c.tipo === 'corpo' && ((tocaBaixo && tocaTopo) || b.h > q.h * 0.96)) || (c.tipo === 'grupo' && tocaLado && b.w > 0.94) || (c.tipo === 'veiculo' && b.w > 0.97) || (['pet', 'objeto'].includes(c.tipo) && ((b.w > 0.97 && b.h > 0.97) || (b.w > q.w * 1.04 && b.h < 0.9)))) poe('afasta', 1, c.tipo === 'pet' ? 0.3 : 0.6);
    else if (p.tamanho != null && p.tamanho < 0.6 && cabe < 0.5 && q.escala > (op.escMax || 2.6) * 0.9) poe('aproxima', 1, 1 - p.tamanho);
  }
  // bicho, carro ou gente encostando só de um lado da imagem: a parte que falta está para lá
  const e0 = b.x < 0.02, e1 = b.x + b.w > 0.98, falta = { pet: 0.5, grupo: 0.5, corpo: 0.3, veiculo: 0.35 }[c.tipo], lado = falta && e0 !== e1 && b.w > 0.15 ? (e0 ? -1 : 1) : 0;
  if (c.tipo === 'pet' && e0 && e1 && b.h < 0.94) { n = Math.min(n, 0.62); poe('afasta', 1, 0.5); } // corpo cortado dos dois lados; focinho que enche a tela pode
  if (lado) { const cx = q.x + q.w / 2; alvo = { x: cx + lado * 0.13, y: q.y + q.h / 2, dx: lado * 0.13, dy: 0 }; n = Math.min(n, 1 - falta * 0.75); poe(lado < 0 ? 'mira_esq' : 'mira_dir', 1, falta, { seta: lado < 0 ? 'esq' : 'dir' }); }
  const larga = ['paisagem', 'mar', 'por_do_sol'].includes(c.tipo), tp = v.corta?.topo, cq = [q.x + q.w / 2, q.y + q.h / 2];
  let ld = v.corta?.lado; if (larga && !ld) for (const { box: o } of coisas(v)) { const e = o.x < 0.025, d = o.x + o.w > 0.975; if (e !== d && (e ? q.x < o.x + o.w * 0.7 : q.x + q.w > o.x + o.w * 0.3)) { ld = { lado: e ? -1 : 1, larg: o.w }; break; } } // barco ou carro saindo pela lateral
  if (lado) { /* já resolvido acima */ }
  else if (tp && v.fuga.forca < 0.3 && (larga || (c.tipo === 'predio' && tp.larg < 0.62)) && q.y < 0.06) { // pico ou torre passando da borda de cima
    n = Math.min(n, 0.66); if (c.tipo === 'predio' || s.pitch > 24) poe('topo_predio', 1, 0.36); else { alvo = { x: cq[0], y: cq[1] - 0.16, dx: 0, dy: -0.16 }; poe('topo_cortado', 1, 0.45, { seta: 'cima' }); }
  } else if (ld && (larga || (c.tipo === 'predio' && v.ceu.frac > 0.22)) && (ld.lado < 0 ? q.x < ld.larg - 0.03 : q.x + q.w > 1 - ld.larg + 0.03)) {
    n = Math.min(n, 0.66); alvo = { x: cq[0] + ld.lado * 0.16, y: cq[1], dx: ld.lado * 0.16, dy: 0 }; poe(ld.lado < 0 ? 'corta_esq' : 'corta_dir', 1, 0.4);
  }
  else if (dif > 0.045 && (Math.abs(dx) > 0.035 || Math.abs(dy) > 0.035)) {
    alvo = { x: livre.x + livre.w / 2, y: q.y + q.h / 2 + dy, dx, dy, livre: true }; const perda = lim(dif * 2.6, 0, 1);
    const aberto = c.tipo === 'paisagem' || c.tipo === 'mar' || c.tipo === 'por_do_sol';
    const id = (c.tipo === 'predio' || c.tipo === 'interior') && v.simetria.forca > 0.5 && Math.abs(dx) > Math.abs(dy) ? 'centro'
      : Math.abs(dx) * op.prop > Math.abs(dy) ? (dx > 0 ? 'mira_dir' : 'mira_esq')
        : dy < 0 ? (aberto && v.ceu.colorido > 0.4 ? 'ceu_bonito' : 'mira_cima') : (aberto && v.ceu.frac > 0.2 && v.ceu.colorido <= 0.4 ? 'ceu_vazio' : 'mira_baixo');
    poe(id, 1, perda, { seta: Math.abs(dx) * op.prop > Math.abs(dy) ? (dx > 0 ? 'dir' : 'esq') : dy < 0 ? 'cima' : 'baixo' });
  }
  if (['paisagem', 'mar'].includes(c.tipo) && v.horizonte.forca > 0.35 && v.horizonte.y < 0.62 && !c.figurantes?.length) { // chão vazio
    let d = 0, k = 0; for (let y = 24; y < 32; y++) for (let x = 0; x < 24; x++) { d += v.detalhe[y * 24 + x]; k++; } const vazio = rampa(d / k, 0.05, 0.02); if (vazio > 0.4) { poe('frente', 1, 0.14 * vazio); n -= 0.05 * vazio; }
  }
  if (larga || reto || c.tipo === 'objeto') { // céu branco ou parede lisa em quase tudo
    const vz = vazio(q, v), so = v.massa.area < 0.14 ? lim(v.massa.forca * 1.6 - 0.3) : 0, falta2 = rampa(vz, 0.52, 0.8) * (1 - so); if (falta2 > 0.1) { n -= 0.4 * falta2; poe('vazio', 1, 0.5 * falta2); }
  }
  if (c.tipo === 'por_do_sol' && v.massa.area > 0.2 && v.fuga.forca < 0.3) poe('silhueta', 1, 0.1);
  return { nota: lim(n), alvo };
}

/** Dá para levar o assunto até uma janela? Uma rua à noite, não. */
const daPraIluminar = c => ['comida', 'detalhe', 'pet', 'documento'].includes(c.tipo) || (c.tipo === 'objeto' && c.conf > 0.45);
function notaLuz(c, v, s, op, poe) {
  const l = v.luz, L = c.luz, r = c.rostos[0]; let n = 0.86;
  const baixa = op.sol != null && op.sol < 14 && op.sol > -4;
  if (r?.luz && GENTE.has(c.tipo)) {
    const z = r.luz.razao;
    if (L.tipo === 'contraluz') { n = baixa ? 0.72 : 0.62 - 0.4 * L.forca; poe(baixa ? 'contraluz_dourado' : 'contraluz', 2, 1 - n); }
    else if (L.tipo === 'dura') { n = 0.5 - 0.15 * L.forca; poe('sol_duro', 2, 1 - n); }
    else if (z > 5.5) { n = 0.55; poe('luz_lado', 2, 0.42); }
    else if (z < 1.12 && r.luz.dureza < 0.2) { n = 0.8; if (Math.abs(r.olhaX || 0) < 0.12 && c.tipo !== 'grupo') poe('luz_chapada', 2, 0.16); }
    else n = 1;
  } else if (L.tipo === 'contraluz') n = c.tipo === 'por_do_sol' ? 0.95 : 0.66;
  if (L.tipo === 'noite') {
    const luzes = rampa(l.p99 - l.p50, 0.3, 0.75); n = Math.min(n, 0.5 + 0.38 * luzes);
    if (GENTE.has(c.tipo)) { if (!r?.luz || r.luz.media < 0.3) { n = Math.min(n, 0.42); poe('noite_rosto', 2, 0.55); } } else if (daPraIluminar(c)) poe('pouca_luz', 2, 0.5); else { n = Math.max(n, 0.68); if ((s.giro || 0) > 1.2) poe('apoio', 2, 0.3); }
  } else if (L.tipo === 'fraca') { n = Math.min(n, 0.7); if (daPraIluminar(c) || c.tipo === 'retrato') poe('pouca_luz', 2, 0.24); }
  else if (L.tipo === 'dura' && !r) { n = 0.62; if (['paisagem', 'mar', 'predio', 'cenario'].includes(c.tipo)) poe('sol_alto', 2, 0.13); else poe('sol_pino', 2, 0.2); }
  if (L.dourada && L.tipo !== 'noite') n = Math.min(1, n + 0.16);
  if (!GENTE.has(c.tipo)) n += 0.14 * rampa(l.cor, 0.12, 0.45);
  n -= 0.35 * rampa(l.altas, 0.06, 0.3) * (v.ceu.estouro > 0.4 ? 1 : 0.5) + 0.3 * rampa(l.desv, 0.1, 0.05) + 0.12 * rampa(l.baixas, 0.3, 0.6) * (L.tipo === 'noite' ? 0 : 1);
  return lim(n);
}

function notaFundo(c, v, q, poe) {
  if (!['retrato', 'selfie', 'corpo', 'grupo', 'pet', 'objeto', 'detalhe', 'comida', 'veiculo'].includes(c.tipo)) return 0.85;
  const b = c.sujeito.box, D = v.detalhe, GX = 24, GY = 32; let fora = 0, nf = 0, dentro = 0, nd = 0;
  for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
    const u = (x + 0.5) / GX, t = (y + 0.5) / GY; if (u < q.x || u > q.x + q.w || t < q.y || t > q.y + q.h) continue; const d = D[y * GX + x];
    if (u > b.x && u < b.x + b.w && t > b.y && t < b.y + b.h) { dentro += d; nd++; } else { fora += d; nf++; }
  }
  let n = 1; if (nf > 20) { const f = fora / nf, i = nd ? dentro / nd : f; n = 1 - rampa(f, 0.05, 0.14) * 0.42 - rampa(f / (i + 0.02), 0.8, 1.6) * 0.24; }
  const gente = GENTE.has(c.tipo); if (n < 0.62) poe('fundo', 3, (1 - n) * (c.tipo === 'comida' || c.tipo === 'veiculo' ? 0.5 : 1));
  const r = c.rostos[0];
  if (gente && r && c.tipo !== 'grupo') {
    if (v.coluna > 0.5) { n = Math.min(n, 0.5); poe('poste', 3, 0.6 * v.coluna); }
    const hz = v.horizonte, topo = r.box.y - r.box.h * 0.35, base = r.box.y + r.box.h; if (hz.forca > 0.45 && hz.y > topo && hz.y < base + r.box.h * 0.2) { n = Math.min(n, 0.55); poe('linha_cabeca', 3, 0.55); }
  }
  return lim(n);
}

function notaMomento(c, v, s, poe) {
  let n = 0.9; const g = s.giro || 0, noite = c.luz.tipo === 'noite';
  const tremor = rampa(g, noite ? 4 : 14, noite ? 14 : 45); n -= 0.5 * tremor; if (tremor > 0.35) poe('firme', 4, 0.6 * tremor + (noite ? 0.25 : 0));
  if (c.rostos.length && c.tipo !== 'corpo' && c.tipo !== 'cenario') {
    const com = c.rostos.filter(r => r.pisca != null);
    if (com.some(r => r.pisca > 0.55)) { n = Math.min(n, 0.35); poe('olho_fechado', 4, 0.8); }
    else if (com.length) { const so = com.reduce((a, r) => a + r.sorriso, 0) / com.length; n += 0.1 * rampa(so, 0.2, 0.6); if (so < 0.15 && c.tipo !== 'selfie') poe('sorriso', 4, 0.12); }
  }
  if (v.foco != null && !noite && g < 8) { const bor = rampa(v.foco, 0.16, 0.07); n -= 0.45 * bor; if (bor > 0.5) poe('foco', 4, 0.6 * bor); }
  return lim(n);
}

/** Resumo de duas linhas para depois do clique: o que funcionou e o que tentar na próxima. */
/** Só a instrução, para emendar numa frase: "Céu bonito: aponte para cima" vira "aponte para cima". */
export const miudo = t => { const x = t.includes(': ') ? t.slice(t.indexOf(': ') + 2) : t; return x.charAt(0).toLowerCase() + x.slice(1); };
export function critica(av, c) {
  const L = PARTES.map(k => [k, av.partes[k]]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
  const bom = { angulo: 'Bom ângulo', quadro: 'Bem enquadrada', luz: c.luz.dourada ? 'Luz dourada' : 'Luz boa', fundo: 'Fundo limpo', momento: c.rostos?.length ? 'Pegou a expressão' : 'Nítida e firme' };
  const d = av.dicas.find(x => x.ganho > 0.03 && DICAS[x.id]);
  return { bom: L[0][1] > 0.7 ? bom[L[0][0]] : '', dica: d ? DICAS[d.id][0] : '', porque: d ? DICAS[d.id][2] : '' };
}
