/* Corretor de IA: detecção de pose com MediaPipe (roda no aparelho; o vídeo não sai dele),
   suavização, contagem de repetições e regras de técnica para cada exercício. */

const BASE = new URL('../ia/', import.meta.url).href;
let lib = null, det = null, detPrec = null, wasmUrl = null, carregando = null, ultimoTs = 0;

async function baixar(url, prog) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Falha ao baixar ${url.split('/').pop()} (${r.status})`);
  const total = +r.headers.get('content-length') || 0;
  if (!r.body || !total) { const b = await r.arrayBuffer(); prog(1); return b; }
  const leitor = r.body.getReader(), partes = [];
  let n = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    partes.push(value); n += value.length;
    prog(Math.min(1, n / total));
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return out.buffer;
}

/** Carrega o detector de pose (uma vez). precisao: 'lite' (rápido) ou 'full' (mais preciso). */
export async function carregarModelo(precisao = 'lite', prog = () => {}) {
  if (det && detPrec === precisao) return det;
  if (carregando) {
    await carregando.catch(() => {});
    if (det && detPrec === precisao) return det;
  }
  carregando = (async () => {
    let pw = wasmUrl ? 1 : 0, pm = 0;
    const p = () => prog(pw * 0.7 + pm * 0.3);
    const [, wasm, modelo] = await Promise.all([
      lib ? null : import('../ia/vision_bundle.js').then(m => { lib = m; }),
      wasmUrl ? null : baixar(BASE + 'vision_wasm_internal.wasm', x => { pw = x; p(); }),
      baixar(BASE + `pose_landmarker_${precisao}.task`, x => { pm = x; p(); })
    ]);
    if (wasm) wasmUrl = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
    const arquivos = { wasmLoaderPath: BASE + 'vision_wasm_internal.js', wasmBinaryPath: wasmUrl };
    const op = delegate => ({
      baseOptions: { modelAssetBuffer: new Uint8Array(modelo), delegate },
      runningMode: 'VIDEO', numPoses: 1,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    try { det?.close(); } catch { /* já fechado */ }
    det = null;
    let d;
    try { d = await lib.PoseLandmarker.createFromOptions(arquivos, op('GPU')); }
    catch (e) { console.warn('IA: GPU indisponível, usando CPU.', e); d = await lib.PoseLandmarker.createFromOptions(arquivos, op('CPU')); }
    det = d; detPrec = precisao;
  })();
  try { await carregando; } finally { carregando = null; }
  return det;
}

/** Relógio de uma sessão: o MediaPipe exige carimbos de tempo sempre crescentes. */
export function relogio() {
  const base = ultimoTs + 1000;
  return ms => (ultimoTs = Math.max(ultimoTs + 1, Math.round(base + ms)));
}
export const detectar = (fonte, ts) => det.detectForVideo(fonte, ts);

// ---------------- voz ----------------
let vozPt = null;
const acharVoz = () => {
  const vs = speechSynthesis.getVoices();
  vozPt = vs.find(v => /pt[-_]BR/i.test(v.lang)) || vs.find(v => /^pt/i.test(v.lang)) || null;
};
if ('speechSynthesis' in globalThis) { acharVoz(); speechSynthesis.addEventListener?.('voiceschanged', acharVoz); }
export function falar(txt, urgente = true) {
  if (!txt || !('speechSynthesis' in globalThis)) return;
  if (urgente) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(txt);
  u.lang = 'pt-BR'; u.rate = 1.12;
  if (vozPt) u.voice = vozPt;
  speechSynthesis.speak(u);
}
/** No iPhone a voz só funciona depois de ser usada dentro de um toque. */
export function desbloquearVoz() {
  if (!('speechSynthesis' in globalThis)) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  speechSynthesis.speak(u);
}
export const calarVoz = () => { if ('speechSynthesis' in globalThis) speechSynthesis.cancel(); };

// ---------------- geometria ----------------
const IDX = { nariz: [0, 0], orelha: [7, 8], ombro: [11, 12], cotovelo: [13, 14], punho: [15, 16], quadril: [23, 24], joelho: [25, 26], tornozelo: [27, 28], calcanhar: [29, 30], pe: [31, 32] };
const ind = (n, l) => IDX[n][l === 'd' ? 1 : 0];
const GRAU = 180 / Math.PI;
const fin = Number.isFinite;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const meio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2, v: Math.min(a.v, b.v) });
function ang3(a, b, c) {
  const u = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)], w = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const n = Math.hypot(...u) * Math.hypot(...w);
  return n ? Math.acos(clamp((u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / n, -1, 1)) * GRAU : NaN;
}
/** Desvio (com sinal) de m em relação à reta a→b, em fração do comprimento a→b. Positivo = abaixo da reta. */
function desvio(a, m, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  if (L < 1e-3) return NaN;
  const c = (dx * (m.y - a.y) - dy * (m.x - a.x)) / L;
  return (dx >= 0 ? c : -c) / L;
}
const minF = (...v) => { const x = v.filter(fin); return x.length ? Math.min(...x) : NaN; };

/** Acesso ao corpo num quadro: P = pontos da imagem (unidades de altura do quadro), W = pontos 3D (metros). */
class Corpo {
  constructor(P, W, lado, vista, frente) { Object.assign(this, { P, W, lado, vista, frente }); }
  p(n, l = this.lado) { return this.P[ind(n, l)]; }
  w(n, l = this.lado) { return this.W ? this.W[ind(n, l)] : this.p(n, l); }
  ok(l, ...ns) { return ns.every(n => this.p(n, l).v >= 0.45); }
  /** Ângulo da articulação em 3D (não depende tanto de onde está a câmera). */
  ang(a, b, c, l = this.lado) { return this.ok(l, a, b, c) ? ang3(this.w(a, l), this.w(b, l), this.w(c, l)) : NaN; }
  /** Ângulo do segmento a→b com a vertical da imagem (0 = em pé, 90 = deitado). */
  vert(a, b, l = this.lado) {
    if (!this.ok(l, a, b)) return NaN;
    const A = this.p(a, l), B = this.p(b, l);
    return Math.atan2(Math.abs(B.x - A.x), Math.abs(B.y - A.y)) * GRAU;
  }
  horiz(a, b, l) { return 90 - this.vert(a, b, l); }
  /** Inclinação do tronco com sinal: + para a frente, − para trás. */
  incl(l = this.lado) {
    if (!this.ok(l, 'ombro', 'quadril')) return NaN;
    const o = this.p('ombro', l), q = this.p('quadril', l);
    return Math.atan2(this.frente * (o.x - q.x), q.y - o.y) * GRAU;
  }
  d(a, b, l = this.lado) { return dist(this.p(a, l), this.p(b, l)); }
  tronco(l = this.lado) { return this.d('ombro', 'quadril', l); }
  linha(a, m, b, l = this.lado) { return this.ok(l, a, m, b) ? desvio(this.p(a, l), this.p(m, l), this.p(b, l)) : NaN; }
  /** De frente usa a média dos dois lados; de lado, só o lado mais visível. */
  media(fn) {
    if (this.vista !== 'frente') return fn(this.lado);
    const a = fn('e'), b = fn('d');
    return fin(a) && fin(b) ? (a + b) / 2 : fin(a) ? a : b;
  }
  /** De frente: ângulo do joelho equivalente, pela altura do quadril sobre o tornozelo em relação à de pé (S guarda a referência). */
  joelhoEq(l, S) {
    if (!this.ok(l, 'quadril', 'tornozelo')) return NaN;
    const h = this.p('tornozelo', l).y - this.p('quadril', l).y, k = 'alt' + l;
    S[k] = Math.max(h, (S[k] ?? h) * 0.9995);
    // até 2% abaixo da altura de pé conta como em pé (perto de 1 o arco-cosseno amplia o tremor dos pontos)
    return 180 - 2 * Math.acos(Math.min(1, Math.max(0, h / S[k] / 0.98))) * GRAU;
  }
  /** Profundidade: + quando o quadril passa abaixo do joelho (fração da coxa). */
  prof(l = this.lado) {
    if (!this.ok(l, 'quadril', 'joelho')) return NaN;
    const q = this.p('quadril', l), j = this.p('joelho', l);
    return (q.y - j.y) / Math.max(0.02, dist(q, j));
  }
  /** Calcanhar acima da ponta do pé (fração do comprimento do pé). */
  calc(l = this.lado) {
    if (!this.ok(l, 'calcanhar', 'pe')) return NaN;
    const c = this.p('calcanhar', l), p = this.p('pe', l);
    return (p.y - c.y) / Math.max(0.01, dist(c, p));
  }
  /** Largura dos joelhos ÷ largura dos tornozelos (de frente). Menor que ~0,8 = joelhos entrando. */
  valgo() {
    if (!this.ok('e', 'joelho', 'tornozelo') || !this.ok('d', 'joelho', 'tornozelo')) return NaN;
    const t = Math.abs(this.p('tornozelo', 'e').x - this.p('tornozelo', 'd').x);
    return t < 0.04 ? NaN : Math.abs(this.p('joelho', 'e').x - this.p('joelho', 'd').x) / t;
  }
  /** Distância horizontal punho ↔ meio do pé, em coxas (a barra deve passar sobre o meio do pé). */
  barra(l = this.lado) {
    if (!this.ok(l, 'punho', 'quadril', 'joelho') || !this.ok(l, 'calcanhar', 'pe')) return NaN;
    const mp = meio(this.p('calcanhar', l), this.p('pe', l));
    return Math.abs(this.p('punho', l).x - mp.x) / Math.max(0.02, this.d('quadril', 'joelho', l));
  }
  /** Distância orelha–ombro (de frente), em larguras de ombro. Cai quando encolhe os ombros. */
  pescoco() {
    if (!this.ok('e', 'ombro', 'orelha') || !this.ok('d', 'ombro', 'orelha')) return NaN;
    const o = meio(this.p('ombro', 'e'), this.p('ombro', 'd')), r = meio(this.p('orelha', 'e'), this.p('orelha', 'd'));
    return (o.y - r.y) / Math.max(0.02, dist(this.p('ombro', 'e'), this.p('ombro', 'd')));
  }
  /** Nariz em relação aos punhos (em troncos): negativo = acima. */
  queixo() {
    const n = this.p('nariz', 'e'), pe = this.p('punho', 'e'), pd = this.p('punho', 'd');
    if (n.v < 0.3 || pe.v < 0.45 || pd.v < 0.45) return NaN;
    return (n.y - (pe.y + pd.y) / 2) / Math.max(0.02, this.tronco());
  }
  quadrilX() {
    const q = meio(this.p('quadril', 'e'), this.p('quadril', 'd'));
    return q.v < 0.45 ? NaN : q.x / Math.max(0.02, this.tronco());
  }
  /** Joelho da frente fugindo para dentro em relação ao tornozelo (de frente, no afundo). */
  valgoAfundo() {
    const ae = this.ang('quadril', 'joelho', 'tornozelo', 'e'), ad = this.ang('quadril', 'joelho', 'tornozelo', 'd');
    if (!fin(ae) || !fin(ad)) return NaN;
    const l = ae < ad ? 'e' : 'd', j = this.p('joelho', l), t = this.p('tornozelo', l);
    const centro = meio(this.p('quadril', 'e'), this.p('quadril', 'd')).x;
    return (j.x - t.x) * Math.sign(centro - t.x) / Math.max(0.02, this.tronco(l));
  }
}

// ---------------- os exercícios ----------------
const R12 = 'Termine cada repetição na posição inicial completa.';
export const ANALISES = {
  agachamento: {
    nome: 'Agachamento', vista: 'lado', rot: 'Joelho', dir: -1, amp: 75, fases: ['descendo', 'subindo'],
    dica: 'Celular de lado, na altura do quadril, a 2–3 m, pegando dos pés à cabeça. Uma série filmada de frente mostra se os joelhos entram.',
    pts: ['ombro', 'quadril', 'joelho', 'tornozelo'], arco: ['quadril', 'joelho', 'tornozelo'], ar: ['Inspira e trava', 'Solta subindo'],
    sinal: J => J.media(l => J.ang('quadril', 'joelho', 'tornozelo', l)),
    // de frente a profundidade (eixo da câmera) engana o ângulo 3D; a altura do quadril é mais confiável
    sinalFrente: (J, S) => J.media(l => J.joelhoEq(l, S)),
    med: J => ({ tronco: J.vert('quadril', 'ombro'), prof: J.media(l => J.prof(l)), calc: J.calc(), valgo: J.valgo() }),
    regras: [
      { id: 'raso', peso: 2, vista: 'lado diag', msg: 'Faltou profundidade', voz: 'Desce mais', dica: 'Desça até a coxa ficar pelo menos paralela ao chão (quadril na altura do joelho), se a mobilidade permitir.', f: (R, L) => { const p = R.max('prof'), k = R.min('s'); return fin(p) ? p < L(-0.5, -0.07) && !(k < L(90, 3)) : k > L(100, 4); } },
      { id: 'valgo', peso: 3, vista: 'frente', msg: 'Joelhos entrando', voz: 'Joelhos pra fora', dica: 'Empurre os joelhos para fora, na direção dos dedos dos pés, principalmente na subida.', f: (R, L) => { const v = R.minEm('valgo', R.volta); return v < L(0.8, -0.04) && v < R.ini.m.valgo * L(0.85, -0.03); } },
      { id: 'calcanhar', peso: 2, vista: 'lado', msg: 'Calcanhar saindo do chão', voz: 'Calcanhar no chão', dica: 'Peso no meio do pé e calcanhares firmes. Se não der, trabalhe a mobilidade do tornozelo ou use um calço baixo.', f: (R, L) => R.max('calc') - R.ini.m.calc > L(0.32, 0.05) },
      { id: 'tronco', peso: 1, vista: 'lado', msg: 'Tronco inclinando demais', voz: 'Peito pra cima', dica: 'Mantenha o peito aberto e o tronco mais em pé: abra os joelhos e leve o quadril para baixo, não só para trás.', f: (R, L) => R.max('tronco') > L(47, 3) },
      { id: 'travar', peso: 1, msg: 'Não estendeu no topo', voz: 'Estende no topo', dica: 'Termine cada repetição em pé, com quadril e joelhos estendidos.', f: (R, L) => R.maxEm('s', R.final) < L(155, -4) },
      { id: 'rapido', peso: 1, msg: 'Descida rápida demais', voz: 'Desce devagar', dica: 'Controle a descida (2 a 3 segundos) e suba com força.', f: (R, L) => R.tIda < L(0.5, -0.08) }
    ]
  },
  terra: {
    nome: 'Levantamento terra', vista: 'lado', rot: 'Quadril', dir: 1, amp: 80, fases: ['subindo', 'descendo'],
    dica: 'Celular de lado, na altura do quadril, pegando o corpo todo e a barra.',
    pts: ['ombro', 'quadril', 'joelho', 'tornozelo'], arco: ['ombro', 'quadril', 'joelho'], ar: ['Segura o ar', 'Respira embaixo'],
    sinal: J => J.ang('ombro', 'quadril', 'joelho'),
    med: J => ({ joelho: J.ang('quadril', 'joelho', 'tornozelo'), th: J.horiz('quadril', 'ombro'), incl: J.incl(), barra: J.barra() }),
    regras: [
      { id: 'quadril-sobe', peso: 3, msg: 'Quadril subiu antes do peito', voz: 'Peito e quadril juntos', dica: 'Empurre o chão com as pernas mantendo o ângulo das costas: quadril e ombros sobem juntos até a barra passar dos joelhos.', f: (R, L) => { const fr = R.ate(0.4).filter(f => fin(f.m.joelho) && fin(f.m.th)); if (fr.length < 3) return false; const a = fr[0], b = fr.at(-1); return b.m.joelho - a.m.joelho > L(15, 3) && b.m.th - a.m.th < L(-8, -2); } },
      { id: 'barra-longe', peso: 2, vista: 'lado', msg: 'Barra longe do corpo', voz: 'Barra colada', dica: 'Mantenha a barra raspando nas pernas, sobre o meio do pé, do começo ao fim.', f: (R, L) => R.maxEm('barra', R.ate(0.6)) > L(0.45, 0.06) },
      { id: 'hiper', peso: 2, vista: 'lado', msg: 'Jogou o tronco para trás no topo', voz: 'Não joga pra trás', dica: 'Termine com o corpo reto, quadril embaixo dos ombros. Inclinar para trás sobrecarrega a lombar.', f: (R, L) => R.minEm('incl', R.perto()) < L(-12, -3) },
      { id: 'travar', peso: 1, msg: 'Não completou o topo', voz: 'Termina em pé', dica: 'No topo, estenda quadril e joelhos por completo, contraindo os glúteos.', f: (R, L) => R.pico.s < L(165, -4) }
    ]
  },
  stiff: {
    nome: 'Stiff / terra romeno', vista: 'lado', rot: 'Quadril', dir: -1, amp: 70, fases: ['descendo', 'subindo'],
    dica: 'Celular de lado, na altura do quadril, pegando dos pés à cabeça.',
    pts: ['ombro', 'quadril', 'joelho', 'tornozelo'], arco: ['ombro', 'quadril', 'joelho'], ar: ['Inspira descendo', 'Solta subindo'],
    sinal: J => J.ang('ombro', 'quadril', 'joelho'),
    med: J => ({ joelho: J.ang('quadril', 'joelho', 'tornozelo'), barra: J.barra() }),
    regras: [
      { id: 'barra-longe', peso: 2, vista: 'lado', msg: 'Peso longe das pernas', voz: 'Barra colada', dica: 'Deslize a barra (ou os halteres) rente às coxas e canelas.', f: (R, L) => R.maxEm('barra', R.perto()) > L(0.45, 0.06) },
      { id: 'joelho', peso: 1, msg: 'Joelhos dobrando demais', voz: 'Joelho quase reto', dica: 'No stiff os joelhos ficam levemente flexionados e parados; quem desce é o quadril, indo para trás.', f: (R, L) => R.pico.m.joelho < L(135, -5) },
      { id: 'curto', peso: 1, msg: 'Amplitude curta', voz: 'Quadril pra trás', dica: 'Leve o quadril para trás até sentir alongar o posterior da coxa (em geral, barra abaixo dos joelhos).', f: (R, L) => R.min('s') > L(125, 5) },
      { id: 'travar', peso: 1, msg: 'Não estendeu o quadril', voz: 'Estende o quadril', dica: 'Suba até ficar em pé, contraindo os glúteos.', f: (R, L) => R.maxEm('s', R.final) < L(160, -4) }
    ]
  },
  supino: {
    nome: 'Supino', vista: 'lado', rot: 'Cotovelo', dir: -1, amp: 70, fases: ['descendo', 'subindo'],
    dica: 'Celular ao lado do banco, na altura do banco, pegando do quadril até as mãos esticadas.',
    pts: ['ombro', 'cotovelo', 'punho'], arco: ['ombro', 'cotovelo', 'punho'], ar: ['Inspira descendo', 'Solta subindo'],
    sinal: J => J.media(l => J.ang('ombro', 'cotovelo', 'punho', l)),
    med: J => ({ ante: J.vert('cotovelo', 'punho'), qy: J.p('quadril').v >= 0.45 ? J.p('quadril').y : NaN, tl: J.tronco() }),
    regras: [
      { id: 'gluteo', peso: 2, vista: 'lado', msg: 'Glúteo saindo do banco', voz: 'Glúteo no banco', dica: 'Mantenha o glúteo no banco; empurre o chão com os pés sem levantar o quadril.', f: (R, L) => (R.ini.m.qy - R.min('qy')) / R.ini.m.tl > L(0.12, 0.03) },
      { id: 'raso', peso: 2, msg: 'Não desceu até o peito', voz: 'Desce até o peito', dica: 'Desça a barra até tocar de leve o peito (linha do mamilo), sem quicar.', f: (R, L) => R.min('s') > L(100, 5) },
      { id: 'antebraco', peso: 1, vista: 'lado', msg: 'Antebraço inclinado embaixo', voz: 'Antebraço na vertical', dica: 'Embaixo, o punho deve ficar em cima do cotovelo (antebraço na vertical). Ajuste a largura da pegada.', f: (R, L) => R.pico.m.ante > L(25, 4) },
      { id: 'travar', peso: 1, msg: 'Não estendeu os braços', voz: 'Estende os braços', dica: 'Suba até estender os cotovelos, sem tirar as escápulas do banco.', f: (R, L) => R.maxEm('s', R.final) < L(150, -4) },
      { id: 'rapido', peso: 1, msg: 'Descida rápida', voz: 'Controla a descida', dica: 'Desça controlando, em 1 a 2 segundos.', f: (R, L) => R.tIda < L(0.6, -0.08) }
    ]
  },
  flexao: {
    nome: 'Flexão de braço', vista: 'lado', rot: 'Cotovelo', dir: -1, amp: 70, fases: ['descendo', 'subindo'],
    dica: 'Celular no chão, de lado, a uns 2 m, pegando da cabeça aos pés.',
    pts: ['ombro', 'cotovelo', 'punho', 'quadril'], arco: ['ombro', 'cotovelo', 'punho'], ar: ['Inspira descendo', 'Solta subindo'],
    sinal: J => J.ang('ombro', 'cotovelo', 'punho'),
    med: J => ({ linha: J.linha('ombro', 'quadril', 'tornozelo') }),
    regras: [
      { id: 'quadril-cai', peso: 2, msg: 'Quadril caindo', voz: 'Contrai o abdômen', dica: 'Corpo reto como uma prancha: contraia abdômen e glúteos.', f: (R, L) => R.max('linha') > L(0.07, 0.015) },
      { id: 'raso', peso: 2, msg: 'Faltou descer', voz: 'Desce mais', dica: 'Desça até o peito chegar perto do chão (cotovelos a 90° ou menos).', f: (R, L) => R.min('s') > L(100, 5) },
      { id: 'quadril-alto', peso: 1, msg: 'Quadril alto demais', voz: 'Abaixa o quadril', dica: 'Alinhe ombros, quadril e tornozelos.', f: (R, L) => R.min('linha') < L(-0.1, -0.02) },
      { id: 'travar', peso: 1, msg: 'Não estendeu os braços', voz: 'Estende os braços', dica: 'Suba até estender os cotovelos.', f: (R, L) => R.maxEm('s', R.final) < L(150, -4) }
    ]
  },
  rosca: {
    nome: 'Rosca (bíceps)', vista: 'lado', rot: 'Cotovelo', dir: -1, amp: 95, bilateral: true, fases: ['subindo', 'descendo'],
    dica: 'Celular de lado, na altura do peito, pegando da cabeça ao quadril. Na rosca alternada pode ser de frente.',
    pts: ['ombro', 'cotovelo', 'punho'], arco: ['ombro', 'cotovelo', 'punho'], ar: ['Solta subindo', 'Inspira descendo'],
    sinal: J => J.ang('ombro', 'cotovelo', 'punho'),
    med: J => ({ braco: J.vert('ombro', 'cotovelo'), incl: J.incl() }),
    regras: [
      { id: 'embalo', peso: 2, vista: 'lado', msg: 'Usando embalo do tronco', voz: 'Sem embalo', dica: 'Tronco parado. Se precisa balançar, a carga está alta.', f: (R, L) => R.faixa('incl') > L(12, 3) },
      { id: 'cotovelo', peso: 2, vista: 'lado', msg: 'Cotovelo indo para a frente', voz: 'Cotovelo parado', dica: 'Deixe o cotovelo fixo ao lado do corpo: só o antebraço se move.', f: (R, L) => R.pico.m.braco > L(30, 4) },
      { id: 'topo', peso: 1, msg: 'Não subiu até o fim', voz: 'Sobe tudo', dica: 'Suba até o antebraço ficar quase vertical e contraia o bíceps.', f: (R, L) => R.min('s') > L(70, 5) },
      { id: 'extensao', peso: 1, msg: 'Não estendeu embaixo', voz: 'Estende embaixo', dica: 'Desça até quase estender o cotovelo, usando a amplitude toda.', f: (R, L) => Math.max(R.ini.s, R.maxEm('s', R.final)) < L(145, -4) },
      { id: 'rapido', peso: 1, msg: 'Descida rápida', voz: 'Desce devagar', dica: 'Desça em uns 2 segundos, segurando o peso.', f: (R, L) => R.tVolta < L(0.6, -0.08) }
    ]
  },
  desenvolvimento: {
    nome: 'Desenvolvimento (ombros)', vista: 'frente', rot: 'Cotovelo', dir: 1, amp: 75, fases: ['subindo', 'descendo'],
    dica: 'Celular de frente, na altura do peito, pegando dos joelhos até as mãos esticadas para cima.',
    pts: ['ombro', 'cotovelo', 'punho'], arco: ['ombro', 'cotovelo', 'punho'], ar: ['Solta subindo', 'Inspira descendo'],
    sinal: J => J.media(l => J.ang('ombro', 'cotovelo', 'punho', l)),
    med: J => ({ e: J.ang('ombro', 'cotovelo', 'punho', 'e'), d: J.ang('ombro', 'cotovelo', 'punho', 'd'), incl: J.incl() }),
    regras: [
      { id: 'assim', peso: 2, vista: 'frente', msg: 'Braços desiguais', voz: 'Sobe os dois juntos', dica: 'Suba os dois braços no mesmo ritmo e na mesma altura.', f: (R, L) => Math.abs(R.pico.m.e - R.pico.m.d) > L(15, 3) },
      { id: 'lombar', peso: 2, vista: 'lado', msg: 'Arqueando a lombar', voz: 'Contrai o abdômen', dica: 'Contraia abdômen e glúteos; não incline o tronco para trás para empurrar.', f: (R, L) => R.min('incl') < L(-12, -3) },
      { id: 'travar', peso: 1, msg: 'Não estendeu em cima', voz: 'Estende em cima', dica: 'Suba até estender os cotovelos, com o peso acima da cabeça.', f: (R, L) => R.pico.s < L(155, -4) },
      { id: 'raso', peso: 1, msg: 'Descida curta', voz: 'Desce mais', dica: 'Desça até as mãos chegarem perto da altura do queixo.', f: (R, L) => minF(R.ini.s, R.minEm('s', R.final)) > L(110, 5) }
    ]
  },
  'elevacao-lateral': {
    nome: 'Elevação lateral', vista: 'frente', rot: 'Braço', dir: 1, amp: 65, fases: ['subindo', 'descendo'],
    dica: 'Celular de frente, na altura do peito, pegando da cabeça ao quadril com os braços abertos.',
    pts: ['ombro', 'cotovelo', 'quadril'], arco: ['quadril', 'ombro', 'cotovelo'], ar: ['Solta subindo', 'Inspira descendo'],
    sinal: J => J.media(l => J.ang('quadril', 'ombro', 'cotovelo', l)),
    med: J => ({ e: J.ang('quadril', 'ombro', 'cotovelo', 'e'), d: J.ang('quadril', 'ombro', 'cotovelo', 'd'), cot: J.media(l => J.ang('ombro', 'cotovelo', 'punho', l)), pesc: J.pescoco() }),
    regras: [
      { id: 'trapezio', peso: 2, vista: 'frente', msg: 'Encolhendo os ombros', voz: 'Ombro longe da orelha', dica: 'Afaste os ombros das orelhas enquanto sobe. Se não conseguir, diminua a carga.', f: (R, L) => R.pico.m.pesc < R.ini.m.pesc * L(0.75, -0.04) },
      { id: 'alto', peso: 1, msg: 'Subiu acima do ombro', voz: 'Para no ombro', dica: 'Pare quando os braços chegarem na linha dos ombros; acima disso o trapézio assume.', f: (R, L) => R.pico.s > L(105, 4) },
      { id: 'baixo', peso: 1, msg: 'Não chegou na linha do ombro', voz: 'Sobe até o ombro', dica: 'Eleve até os cotovelos ficarem na altura dos ombros.', f: (R, L) => R.pico.s < L(70, -4) },
      { id: 'cotovelo', peso: 1, msg: 'Cotovelo dobrado demais', voz: 'Braço mais esticado', dica: 'Cotovelo só levemente dobrado e parado: quem sobe é o braço, puxado pelo ombro.', f: (R, L) => R.pico.m.cot < L(130, -5) },
      { id: 'assim', peso: 1, vista: 'frente', msg: 'Braços em alturas diferentes', voz: 'Braços juntos', dica: 'Suba os dois braços na mesma altura e no mesmo ritmo.', f: (R, L) => Math.abs(R.pico.m.e - R.pico.m.d) > L(15, 3) },
      { id: 'rapido', peso: 1, msg: 'Descida rápida', voz: 'Desce devagar', dica: 'Desça em uns 2 segundos, sem deixar o braço cair.', f: (R, L) => R.tVolta < L(0.6, -0.08) }
    ]
  },
  remada: {
    nome: 'Remada curvada', vista: 'lado', rot: 'Cotovelo', dir: -1, amp: 70, fases: ['puxando', 'voltando'],
    dica: 'Celular de lado, na altura do quadril, pegando o corpo todo.',
    pts: ['ombro', 'cotovelo', 'punho', 'quadril'], arco: ['ombro', 'cotovelo', 'punho'], ar: ['Solta puxando', 'Inspira voltando'],
    sinal: J => J.ang('ombro', 'cotovelo', 'punho'),
    med: J => ({ th: J.horiz('quadril', 'ombro') }),
    regras: [
      { id: 'embalo', peso: 2, vista: 'lado', msg: 'Usando embalo do tronco', voz: 'Tronco parado', dica: 'Mantenha o tronco fixo; puxe com as costas, sem levantar o corpo.', f: (R, L) => R.faixa('th') > L(15, 3) },
      { id: 'tronco-alto', peso: 1, vista: 'lado', msg: 'Tronco muito em pé', voz: 'Inclina mais', dica: 'Incline o tronco para a frente (45° ou mais), com a coluna neutra.', f: (R, L) => R.media('th') > L(60, 4) },
      { id: 'curta', peso: 1, msg: 'Puxada curta', voz: 'Puxa mais', dica: 'Puxe até o cotovelo passar da linha do tronco e aperte as escápulas.', f: (R, L) => R.min('s') > L(100, 5) },
      { id: 'rapido', peso: 1, msg: 'Volta rápida', voz: 'Volta devagar', dica: 'Volte controlando, sem soltar o peso.', f: (R, L) => R.tVolta < L(0.6, -0.08) }
    ]
  },
  afundo: {
    nome: 'Afundo / búlgaro', vista: 'lado', rot: 'Joelho', dir: -1, amp: 70, fases: ['descendo', 'subindo'],
    dica: 'Celular de lado, na altura do quadril, pegando o corpo todo.',
    pts: ['quadril', 'joelho', 'tornozelo'], arco: ['quadril', 'joelho', 'tornozelo'], ar: ['Inspira descendo', 'Solta subindo'],
    sinal: J => minF(J.ang('quadril', 'joelho', 'tornozelo', 'e'), J.ang('quadril', 'joelho', 'tornozelo', 'd')),
    med: J => ({ tronco: J.vert('quadril', 'ombro'), valgo: J.valgoAfundo() }),
    regras: [
      { id: 'valgo', peso: 2, vista: 'frente', msg: 'Joelho da frente entrando', voz: 'Joelho pra fora', dica: 'Joelho da frente alinhado com o pé, apontando para os dedos.', f: (R, L) => R.max('valgo') > L(0.12, 0.03) },
      { id: 'raso', peso: 2, msg: 'Faltou descer', voz: 'Desce mais', dica: 'Desça até o joelho de trás chegar perto do chão (joelho da frente perto de 90°).', f: (R, L) => R.min('s') > L(110, 5) },
      { id: 'tronco', peso: 1, vista: 'lado', msg: 'Tronco inclinado demais', voz: 'Tronco reto', dica: 'Mantenha o tronco mais em pé, olhando para a frente.', f: (R, L) => R.max('tronco') > L(30, 3) }
    ]
  },
  'elevacao-pelvica': {
    nome: 'Elevação pélvica', vista: 'lado', rot: 'Quadril', dir: 1, amp: 55, fases: ['subindo', 'descendo'],
    dica: 'Celular de lado, na altura do banco, pegando dos ombros aos pés.',
    pts: ['ombro', 'quadril', 'joelho', 'tornozelo'], arco: ['ombro', 'quadril', 'joelho'], ar: ['Solta subindo', 'Inspira descendo'],
    sinal: J => J.ang('ombro', 'quadril', 'joelho'),
    med: J => ({ joelho: J.ang('quadril', 'joelho', 'tornozelo'), linha: J.linha('ombro', 'quadril', 'joelho') }),
    regras: [
      { id: 'curto', peso: 2, msg: 'Quadril não subiu tudo', voz: 'Sobe o quadril', dica: 'Suba até tronco e coxas ficarem alinhados, apertando o glúteo.', f: (R, L) => R.pico.s < L(160, -4) },
      { id: 'hiper', peso: 1, vista: 'lado', msg: 'Arqueando a lombar no topo', voz: 'Costela pra baixo', dica: 'No topo, queixo levemente no peito e costelas para baixo: o movimento é do quadril, não da lombar.', f: (R, L) => R.minEm('linha', R.perto()) < L(-0.06, -0.015) },
      { id: 'pes-longe', peso: 1, msg: 'Pés longe demais', voz: 'Aproxima os pés', dica: 'No topo a canela deve ficar na vertical (joelho perto de 90°).', f: (R, L) => R.pico.m.joelho > L(115, 5) },
      { id: 'pes-perto', peso: 1, msg: 'Pés perto demais', voz: 'Afasta os pés', dica: 'No topo a canela deve ficar na vertical (joelho perto de 90°).', f: (R, L) => R.pico.m.joelho < L(70, -5) },
      { id: 'pausa', peso: 1, msg: 'Sem pausa no topo', voz: 'Segura em cima', dica: 'Segure 1 segundo no topo contraindo o glúteo.', f: (R, L) => R.duracao(R.perto(5)) < L(0.3, -0.06) }
    ]
  },
  'barra-fixa': {
    nome: 'Barra fixa', vista: 'frente', rot: 'Cotovelo', dir: -1, amp: 90, fases: ['subindo', 'descendo'],
    dica: 'Celular de frente (ou de costas), mais afastado, pegando da barra aos pés.',
    pts: ['ombro', 'cotovelo', 'punho'], arco: ['ombro', 'cotovelo', 'punho'], ar: ['Solta subindo', 'Inspira descendo'],
    sinal: J => J.media(l => J.ang('ombro', 'cotovelo', 'punho', l)),
    med: J => ({ queixo: J.queixo(), qx: J.quadrilX() }),
    regras: [
      { id: 'queixo', peso: 2, msg: 'Queixo não passou da barra', voz: 'Queixo na barra', dica: 'Suba até o queixo passar da barra, levando os cotovelos para baixo e para trás.', f: (R, L) => R.minEm('queixo', R.perto()) > L(-0.25, 0.05) },
      { id: 'extensao', peso: 1, msg: 'Não estendeu embaixo', voz: 'Estende embaixo', dica: 'Desça até quase estender os braços.', f: (R, L) => Math.max(R.ini.s, R.maxEm('s', R.final)) < L(150, -4) },
      { id: 'balanco', peso: 1, msg: 'Balançando o corpo', voz: 'Sem balanço', dica: 'Contraia abdômen e glúteos e evite usar embalo.', f: (R, L) => R.faixa('qx') > L(0.35, 0.06) }
    ]
  },
  'triceps-polia': {
    nome: 'Tríceps na polia', vista: 'lado', rot: 'Cotovelo', dir: 1, amp: 70, fases: ['empurrando', 'voltando'],
    dica: 'Celular de lado, na altura do peito, pegando da cabeça ao quadril.',
    pts: ['ombro', 'cotovelo', 'punho'], arco: ['ombro', 'cotovelo', 'punho'], ar: ['Solta empurrando', 'Inspira voltando'],
    sinal: J => J.media(l => J.ang('ombro', 'cotovelo', 'punho', l)),
    med: J => ({ braco: J.vert('ombro', 'cotovelo') }),
    regras: [
      { id: 'cotovelo', peso: 2, vista: 'lado', msg: 'Cotovelo saindo do lugar', voz: 'Cotovelo colado', dica: 'Cotovelos fixos ao lado do corpo: só o antebraço se move.', f: (R, L) => R.faixa('braco') > L(20, 3) || R.max('braco') > L(35, 4) },
      { id: 'extensao', peso: 1, msg: 'Não estendeu tudo', voz: 'Estende tudo', dica: 'Estenda totalmente o cotovelo embaixo e contraia o tríceps.', f: (R, L) => R.pico.s < L(155, -4) },
      { id: 'rapido', peso: 1, msg: 'Volta rápida', voz: 'Volta devagar', dica: 'Volte controlando, em 1 a 2 segundos.', f: (R, L) => R.tVolta < L(0.6, -0.08) }
    ]
  },
  'leg-press': {
    nome: 'Leg press', vista: 'lado', rot: 'Joelho', dir: -1, amp: 70, fases: ['descendo', 'empurrando'],
    dica: 'Celular ao lado do aparelho, pegando ombro, quadril, joelho e pé.',
    pts: ['quadril', 'joelho', 'tornozelo'], arco: ['quadril', 'joelho', 'tornozelo'], ar: ['Inspira descendo', 'Solta empurrando'],
    sinal: J => J.ang('quadril', 'joelho', 'tornozelo'),
    med: J => ({ quadril: J.ang('ombro', 'quadril', 'joelho') }),
    regras: [
      { id: 'travar', peso: 2, msg: 'Travando os joelhos', voz: 'Não trava o joelho', dica: 'No topo, pare um pouco antes de travar totalmente os joelhos.', f: (R, L) => Math.max(R.ini.s, R.maxEm('s', R.final)) > L(176, 1) },
      { id: 'fundo', peso: 2, msg: 'Fundo demais', voz: 'Não desce tanto', dica: 'Desça só até onde o quadril e a lombar continuam colados no encosto.', f: (R, L) => R.min('quadril') < L(45, -4) },
      { id: 'raso', peso: 1, msg: 'Descida curta', voz: 'Desce mais', dica: 'Desça até os joelhos chegarem perto de 90°.', f: (R, L) => R.min('s') > L(110, 5) }
    ]
  },
  prancha: {
    nome: 'Prancha', vista: 'lado', rot: 'Corpo', iso: true,
    dica: 'Celular no chão, de lado, a uns 2 m, pegando da cabeça aos pés.',
    pts: ['ombro', 'quadril', 'tornozelo'], arco: ['ombro', 'quadril', 'tornozelo'],
    med: J => ({ linha: J.linha('ombro', 'quadril', 'tornozelo'), hz: J.horiz('ombro', 'tornozelo') }),
    regras: [
      { id: 'cai', peso: 2, msg: 'Quadril caindo', voz: 'Sobe o quadril', dica: 'Contraia abdômen e glúteos para o quadril não cair: corpo reto da cabeça aos pés.', f: m => m.linha > 0.06 },
      { id: 'alto', peso: 1, msg: 'Quadril alto', voz: 'Abaixa o quadril', dica: 'Abaixe o quadril até alinhar ombros, quadril e tornozelos.', f: m => m.linha < -0.08 }
    ]
  }
};
// v: versão das regras; ao mudar os limites de um exercício, aumente v (as correções antigas deixam de valer para ele)
for (const [id, a] of Object.entries(ANALISES)) { a.id = id; a.pMin ??= 0.35; a.v ??= 1; }

// ---------------- suavização (filtro One Euro) ----------------
class UmEuro {
  constructor(minC = 1.7, beta = 1.2, dC = 1) { Object.assign(this, { minC, beta, dC }); this.x = null; }
  f(x, t) {
    if (!fin(x)) return this.x ?? x;
    if (this.x == null || t - this.t > 0.5) { this.x = x; this.dx = 0; this.t = t; return x; }
    const dt = t - this.t;
    if (dt <= 0) return this.x;
    this.t = t;
    const a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    this.dx += a(this.dC) * ((x - this.x) / dt - this.dx);
    this.x += a(this.minC + this.beta * Math.abs(this.dx)) * (x - this.x);
    return this.x;
  }
}

// ---------------- uma repetição ----------------
class Rep {
  constructor(r) {
    Object.assign(this, r);
    this.todos = r.q.concat(r.cauda);
    this.ida = r.q.filter(f => f.t <= r.pico.t);
    this.volta = r.q.filter(f => f.t >= r.pico.t);
    this.final = this.volta.slice(Math.floor(this.volta.length * 0.6)).concat(r.cauda);
  }
  vals(k, fr = this.todos) { const o = []; for (const f of fr) { const v = k === 's' ? f.s : f.m[k]; if (fin(v)) o.push(v); } return o; }
  maxEm(k, fr) { const v = this.vals(k, fr); return v.length ? Math.max(...v) : NaN; }
  minEm(k, fr) { const v = this.vals(k, fr); return v.length ? Math.min(...v) : NaN; }
  max(k) { return this.maxEm(k, this.todos); }
  min(k) { return this.minEm(k, this.todos); }
  faixa(k) { return this.max(k) - this.min(k); }
  media(k) { const v = this.vals(k); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; }
  /** Quadros do começo da ida até a fração indicada dela. */
  ate(fr) { const t1 = this.ini.t + (this.pico.t - this.ini.t) * fr; return this.ida.filter(f => f.t <= t1); }
  /** Quadros perto do ponto máximo da repetição. */
  perto(g = 8) { return this.todos.filter(f => fin(f.s) && Math.abs(f.s - this.pico.s) <= g); }
  duracao(fr) { return fr.length > 1 ? fr.at(-1).t - fr[0].t : 0; }
}

/** Máquina de estados que conta repetições num sinal (um ângulo). */
class Contador {
  constructor(A) { this.A = A; this.est = 'pronto'; this.base = null; this.q = []; this.pend = null; }
  zerar(f, e) { this.est = 'pronto'; this.minE = e; this.q = [f]; }
  fechar() {
    const p = this.pend;
    this.pend = null;
    const v = p.cauda.map(f => f.s).filter(fin);
    if (v.length) this.base += 0.3 * ((this.A.dir < 0 ? Math.max(...v) : Math.min(...v)) - this.base);
    return p;
  }
  passo(f) {
    const ev = [], { dir, amp, pMin } = this.A;
    if (this.pend) {
      this.pend.cauda.push(f);
      if (f.t - this.pend.tFim >= 0.7) ev.push({ tipo: 'rep', rep: this.fechar() });
    }
    if (!fin(f.s)) return ev;
    if (this.base == null) { this.base = f.s; this.zerar(f, 0); return ev; }
    const e = dir * (f.s - this.base);
    if (this.est === 'pronto') {
      if (e < 0) { this.base = f.s; this.zerar(f, 0); }
      else if (e <= this.minE || f.t - this.q[0].t > 2.5) this.zerar(f, e);
      else {
        this.q.push(f);
        if (e - this.minE > 0.12 * amp && e > 0.15 * amp) {
          if (this.pend) ev.push({ tipo: 'rep', rep: this.fechar() });
          // começo de verdade = último quadro ainda parado (ignora a pausa antes de descer)
          const lim = this.minE + Math.max(0.04 * amp, 3);
          let i0 = 0;
          this.q.forEach((x, i) => { if (fin(x.s) && dir * (x.s - this.base) <= lim) i0 = i; });
          this.q = this.q.slice(i0);
          this.est = 'ida'; this.ini = this.q[0]; this.pico = f; this.eP = e;
          ev.push({ tipo: 'inicio' });
        }
      }
    } else if (this.est === 'ida') {
      this.q.push(f);
      if (e > this.eP) { this.pico = f; this.eP = e; }
      else if (this.eP - e > Math.max(0.1 * amp, 6)) {
        if (this.eP >= pMin * amp) { this.est = 'volta'; ev.push({ tipo: 'pico' }); }
        else if (e < 0.1 * amp) { if (this.eP >= 0.2 * amp) ev.push({ tipo: 'parcial' }); this.zerar(f, e); }
      }
      if (this.est === 'ida' && f.t - this.ini.t > 12) this.zerar(f, e);
    } else {
      this.q.push(f);
      if (e > this.eP + 2) { this.pico = f; this.eP = e; this.est = 'ida'; }
      else if (e <= 0.25 * this.eP) {
        // tempos de ida e volta sem contar a pausa no ponto máximo
        const perto = this.q.filter(x => fin(x.s) && Math.abs(x.s - this.pico.s) <= 3);
        const t1 = perto.length ? perto[0].t : this.pico.t, t2 = perto.length ? perto.at(-1).t : this.pico.t;
        this.pend = { q: this.q, cauda: [], ini: this.ini, pico: this.pico, tFim: f.t, tIda: t1 - this.ini.t, tVolta: f.t - t2 };
        ev.push({ tipo: 'fim' });
        this.zerar(f, Math.max(0, e));
      } else if (f.t - this.ini.t > 12) this.zerar(f, e);
    }
    return ev;
  }
}

// ---------------- aprendendo com as correções ----------------
// Cada limite de regra vira L(padrão, passo) = padrão + passo × s. s = 0 é o padrão; s > 0 marca menos; s < 0 marca mais.
const GRADE = Array.from({ length: 17 }, (_, i) => -4 + i * 0.5);

/**
 * O que a IA aprendeu com as correções num exercício: para cada regra, a tolerância que mais acerta
 * as repetições que você corrigiu (com uma leve preferência pelo padrão). n = repetições corrigidas.
 */
export function aprendido(analises, aid) {
  const A = ANALISES[aid], ex = {};
  let n = 0;
  for (const a of analises) {
    if (a.analiseId !== aid || a.versao !== A?.v) continue;
    for (const r of a.porRep || []) {
      if (!r.fb || !r.c) continue;
      n++;
      for (const [id, y] of Object.entries(r.fb)) if (fin(r.c[id])) (ex[id] ||= []).push([r.c[id], y]);
    }
  }
  const tol = {};
  for (const [id, es] of Object.entries(ex)) {
    let melhor = 0, custo = Infinity;
    for (const s of GRADE) {
      let k = 0.15 * Math.abs(s);
      for (const [c, y] of es) if ((s < c) !== !!y) k++; // com tolerância s, a repetição é marcada se s < c
      if (k < custo - 1e-9) { custo = k; melhor = s; }
    }
    if (melhor) tol[id] = melhor;
  }
  return { tol, n };
}

// ---------------- a sessão (uma série) ----------------
export class Sessao {
  constructor(aid, { voz = false, respiracao = false, tol = {} } = {}) {
    const A = this.A = ANALISES[aid];
    this.voz = voz; this.resp = respiracao; this.tol = tol;
    this.fP = Array.from({ length: 33 }, () => [new UmEuro(), new UmEuro()]);
    this.fW = Array.from({ length: 33 }, () => [new UmEuro(), new UmEuro(), new UmEuro()]);
    this.vis = new Float32Array(33); this.temVis = false;
    this.P = new Array(33); this.W = new Array(33);
    this.trs = (A.bilateral ? ['e', 'd'] : ['x']).map(l => ({ l, c: new Contador(A) }));
    this.reps = []; this.n = 0; this.parciais = 0; this.serie = []; this.vistas = { lado: 0, frente: 0, diag: 0 };
    this.lado = null; this.razao = null; this.vista = 'lado'; this.frenteF = 0; this.modoF = null; this.ref = {};
    this.pronto = false; this.tVis = null; this.tSumiu = null; this.ultAviso = -99; this.ultParcial = -99;
    this.t0 = null; this.tFim = 0; this.ultima = null; this.ultFim = null;
    this.iso = A.iso ? { tempo: 0, ok: 0, ruim: {}, seguido: 0, ultFala: -99, prox: 10, tAnt: null } : null;
  }
  falar(txt, urgente = true) { if (this.voz) falar(txt, urgente); }

  /** Processa um quadro. res = resultado do MediaPipe; t em segundos; w×h = tamanho do vídeo. */
  quadro(res, t, w, h) {
    const A = this.A, lm = res?.landmarks?.[0], wl = res?.worldLandmarks?.[0];
    this.t0 ??= t; this.tFim = t;
    const out = { t, pts: null, n: this.n, valor: null, estado: '', ultima: this.ultima, lado: this.lado || 'e', fase: this.trs[0].c.est };
    if (!lm) return this.semCorpo(t, out, 'Não encontrei ninguém na imagem');
    const asp = w / h, P = this.P, W = wl ? this.W : null;
    for (let i = 0; i < 33; i++) {
      const a = lm[i], v = a.visibility ?? 1;
      this.vis[i] = this.temVis ? this.vis[i] + 0.4 * (v - this.vis[i]) : v;
      P[i] = { x: this.fP[i][0].f(a.x * asp, t), y: this.fP[i][1].f(a.y, t), v: this.vis[i] };
      if (W) { const b = wl[i]; W[i] = { x: this.fW[i][0].f(b.x, t), y: this.fW[i][1].f(b.y, t), z: this.fW[i][2].f(b.z, t), v: this.vis[i] }; }
    }
    this.temVis = true;
    out.pts = P.map(p => ({ x: p.x * h, y: p.y * h, v: p.v }));

    // de frente ou de lado? Pelo giro da linha dos ombros e do quadril em relação à câmera (pontos 3D)
    if (W) {
      const giro = (a, b) => Math.atan2(Math.abs(W[b].z - W[a].z), Math.abs(W[b].x - W[a].x)) * GRAU;
      const g = (giro(11, 12) + giro(23, 24)) / 2;
      this.giro = this.giro == null ? g : this.giro + 0.08 * (g - this.giro);
      this.vista = this.giro > 28 ? 'lado' : this.giro < 15 ? 'frente' : 'diag';
    } else {
      const tor = dist(meio(P[11], P[12]), meio(P[23], P[24]));
      if (tor > 0.03) { const r = dist(P[11], P[12]) / tor; this.razao = this.razao == null ? r : this.razao + 0.08 * (r - this.razao); }
      this.vista = this.razao > 0.55 ? 'frente' : this.razao < 0.5 ? 'lado' : 'diag';
    }
    out.giro = this.giro;
    // lado mais visível (com histerese)
    const vl = l => A.pts.reduce((s, n) => s + P[ind(n, l)].v, 0) / A.pts.length;
    const ve = vl('e'), vd = vl('d');
    if (!this.lado) this.lado = ve >= vd ? 'e' : 'd';
    else if (this.lado === 'e' && vd > ve + 0.1) this.lado = 'd';
    else if (this.lado === 'd' && ve > vd + 0.1) this.lado = 'e';
    out.lado = this.lado;
    // para que lado a pessoa está virada (pé aponta para a frente; senão, o nariz)
    const pes = [[31, 29], [32, 30]].filter(([a, b]) => P[a].v > 0.5 && P[b].v > 0.5).map(([a, b]) => P[a].x - P[b].x);
    const sinalF = pes.length ? pes.reduce((s, x) => s + x, 0) / pes.length : (P[0].v > 0.5 ? P[0].x - P[ind('orelha', this.lado)].x : 0);
    this.frenteF += 0.1 * (sinalF - this.frenteF);
    const frente = this.frenteF < 0 ? -1 : 1;

    const visOk = (A.vista === 'frente' ? Math.min(ve, vd) : Math.max(ve, vd)) >= 0.55;
    if (!visOk) return this.semCorpo(t, out, `Deixe ${A.vista === 'frente' ? 'o corpo todo' : 'o lado do corpo'} visível na câmera`);
    this.tSumiu = null;
    if (!this.pronto) {
      this.tVis ??= t;
      if (t - this.tVis < 0.6) { out.estado = 'Achei você. Fique parado um instante…'; return out; }
      this.pronto = true;
      this.falar('Pronto, pode começar');
    }
    // a vista do começo decide o sinal da série inteira (trocar no meio confundiria a contagem)
    this.modoF ??= !!A.sinalFrente && this.vista === 'frente';
    this.vistas[this.vista]++;

    if (A.iso) return this.quadroIso(t, out, new Corpo(P, W, this.lado, this.vista, frente));

    for (const tr of this.trs) {
      const lado = tr.l === 'x' ? this.lado : tr.l;
      const ativo = !(A.bilateral && this.vista === 'lado' && lado !== this.lado);
      const J = new Corpo(P, W, lado, this.vista, frente);
      let s = NaN, m = {};
      if (ativo) { try { s = this.modoF ? A.sinalFrente(J, this.ref) : A.sinal(J); m = A.med(J); } catch (e) { console.warn(e); } }
      const f = { t, s, m, v: this.vista };
      for (const ev of tr.c.passo(f)) this.evento(ev, tr, t);
      if (ativo && fin(s) && (tr.l === 'x' || lado === this.lado)) { out.valor = s; out.fase = tr.c.est; }
    }
    if (fin(out.valor)) this.serie.push([t, out.valor]);
    out.n = this.n;
    out.ultima = this.ultima;
    out.estado = this.n ? '' : 'Pode começar';
    return out;
  }

  semCorpo(t, out, msg) {
    this.tVis = null;
    this.tSumiu ??= t;
    out.estado = msg;
    if (this.pronto && t - this.tSumiu > 2 && t - this.ultAviso > 8) { this.ultAviso = t; this.falar('Não estou te vendo. Afaste um pouco o celular.'); }
    for (const tr of this.trs) if (tr.c.pend && t - tr.c.pend.tFim >= 0.7) this.evento({ tipo: 'rep', rep: tr.c.fechar() }, tr, t);
    out.n = this.n; out.ultima = this.ultima;
    return out;
  }

  evento(ev, tr, t) {
    const A = this.A;
    if (ev.tipo === 'inicio' && this.resp && A.ar) this.falar(A.ar[0], false);
    if (ev.tipo === 'pico' && this.resp && A.ar) this.falar(A.ar[1], false);
    if (ev.tipo === 'parcial') {
      this.parciais++;
      if (t - this.ultParcial > 6) { this.ultParcial = t; this.falar('Amplitude curta'); }
      this.ultima = { nota: null, msg: 'Movimento curto: não contei', t };
    }
    if (ev.tipo === 'fim') {
      // nos dois braços ao mesmo tempo (rosca com barra) conta uma vez só
      if (A.bilateral && this.ultFim && this.ultFim.l !== tr.l && t - this.ultFim.t < 0.5) { tr.c.pend.juntar = true; return; }
      this.ultFim = { l: tr.l, t };
      this.n++;
      this.falar(String(this.n));
    }
    if (ev.tipo === 'rep') this.registrar(ev.rep, tr, t);
  }

  registrar(rep, tr, t) {
    const A = this.A, R = new Rep(rep), probs = [];
    // vista que mais apareceu durante a repetição
    const cv = {};
    for (const f of R.todos) if (f.v) cv[f.v] = (cv[f.v] || 0) + 1;
    const vr = Object.entries(cv).sort((a, b) => b[1] - a[1])[0]?.[0] || this.vista;
    const c = {};
    for (const r of A.regras) {
      if (r.vista && !r.vista.split(' ').includes(vr)) continue;
      const marca = s => { try { return !!r.f(R, (d, p) => d + p * s); } catch { return false; /* medida faltando */ } };
      if (marca(this.tol[r.id] || 0)) probs.push(r);
      // tolerância a partir da qual esta repetição deixa de ser marcada: é com isso que a IA aprende com as suas correções
      const k = GRADE.findIndex(s => !marca(s));
      c[r.id] = k === 0 ? -99 : k < 0 ? 99 : GRADE[k];
    }
    probs.sort((a, b) => b.peso - a.peso);
    const nota = Math.max(30, 100 - probs.reduce((s, r) => s + r.peso * 12, 0));
    if (rep.juntar) {
      const ant = [...this.reps].reverse().find(x => x.l !== tr.l);
      if (ant) {
        ant.probs = [...new Set([...ant.probs, ...probs.map(r => r.id)])];
        ant.nota = Math.min(ant.nota, nota);
        for (const id in c) ant.c[id] = Math.max(ant.c[id] ?? -99, c[id]);
        return;
      }
    }
    const reg = { n: this.reps.length + 1, l: tr.l, nota, probs: probs.map(r => r.id), tIda: R.tIda, tVolta: R.tVolta, pico: R.pico.s, t: R.ini.t, c, vista: vr };
    this.reps.push(reg);
    const top = probs[0];
    this.ultima = { nota, msg: top ? top.msg : 'Boa repetição', ruim: !!top, t };
    if (top) this.falar(top.voz, false);
    else if (this.reps.length % 4 === 0 && this.reps.slice(-3).every(x => !x.probs.length)) this.falar('Boa, continua assim', false);
  }

  quadroIso(t, out, J) {
    const A = this.A, I = this.iso;
    const dt = I.tAnt == null ? 0 : Math.min(0.25, t - I.tAnt);
    I.tAnt = t;
    const m = A.med(J);
    out.valor = m.linha;
    if (!(m.hz < 35)) { I.seguido = 0; out.estado = 'Fique na posição de prancha'; out.n = Math.floor(I.tempo); return out; }
    I.tempo += dt;
    const ruim = A.regras.find(r => r.f(m));
    if (ruim) {
      I.ruim[ruim.id] = (I.ruim[ruim.id] || 0) + dt;
      I.seguido += dt;
      if (I.seguido > 1.5 && t - I.ultFala > 5) { I.ultFala = t; this.falar(ruim.voz); }
    } else { I.ok += dt; I.seguido = 0; }
    if (I.tempo >= I.prox) { this.falar(`${I.prox} segundos`, !ruim); I.prox += 10; }
    if (fin(m.linha)) this.serie.push([t, m.linha * 100]);
    out.n = Math.floor(I.tempo);
    out.ultima = this.ultima = { nota: null, msg: ruim ? ruim.msg : 'Corpo alinhado', ruim: !!ruim, t };
    return out;
  }

  /** Resumo da série. */
  relatorio() {
    for (const tr of this.trs) if (tr.c.pend) this.registrar(tr.c.fechar(), tr, this.tFim);
    const A = this.A, dur = Math.max(0, this.tFim - (this.t0 ?? this.tFim));
    const vista = Object.entries(this.vistas).sort((a, b) => b[1] - a[1])[0][0];
    const passo = Math.max(1, Math.ceil(this.serie.length / 300));
    const serie = this.serie.filter((_, i) => i % passo === 0).map(([t, v]) => [Math.round((t - this.t0) * 100) / 100, Math.round(v * 10) / 10]);
    const base = { analiseId: A.id, versao: A.v, nome: A.nome, rot: A.rot, dur: Math.round(dur), vista, serie };
    if (A.iso) {
      const I = this.iso, tempo = Math.round(I.tempo);
      return { ...base, iso: true, reps: tempo, parciais: 0, nota: tempo ? Math.max(30, Math.round(100 * I.ok / Math.max(0.01, I.tempo))) : 0,
        problemas: A.regras.filter(r => I.ruim[r.id] >= 1).map(r => ({ id: r.id, msg: r.msg, dica: r.dica, n: Math.round(I.ruim[r.id]) })), porRep: [] };
    }
    const reps = this.reps, n = reps.length, cont = {};
    for (const r of reps) for (const id of r.probs) cont[id] = (cont[id] || 0) + 1;
    return {
      ...base, reps: n, parciais: this.parciais,
      nota: n ? Math.round(reps.reduce((s, r) => s + r.nota, 0) / n) : 0,
      problemas: A.regras.filter(r => cont[r.id]).map(r => ({ id: r.id, msg: r.msg, dica: r.dica, n: cont[r.id], peso: r.peso })).sort((a, b) => b.n * b.peso - a.n * a.peso),
      porRep: reps.map(r => ({ nota: r.nota, probs: r.probs, tIda: Math.round(r.tIda * 100) / 100, tVolta: Math.round(r.tVolta * 100) / 100, v: Math.round(r.pico), c: r.c, vista: r.vista })),
      tst: Math.round(reps.reduce((s, r) => s + r.tIda + r.tVolta, 0)),
      fases: A.fases
    };
  }
}

// ---------------- desenho do esqueleto ----------------
const OSSOS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32]];
export function desenhar(ctx, pts, { espelhar = false, A = null, lado = 'e', valor = null, ruim = false } = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (!pts) return;
  const X = x => (espelhar ? W - x : x), lw = Math.max(2, H / 220);
  const dest = new Set(A?.arco ? A.arco.map(n => ind(n, lado)) : []);
  const cor = ruim ? '#ff5252' : '#ff7a3d';
  ctx.lineCap = 'round';
  for (const [a, b] of OSSOS) {
    const p = pts[a], q = pts[b], v = Math.min(p.v, q.v);
    if (v < 0.3) continue;
    const on = dest.has(a) && dest.has(b);
    ctx.globalAlpha = clamp((v - 0.2) / 0.5, 0.25, 1);
    ctx.strokeStyle = on ? cor : 'rgba(255,255,255,.8)';
    ctx.lineWidth = on ? lw * 2.4 : lw;
    ctx.beginPath(); ctx.moveTo(X(p.x), p.y); ctx.lineTo(X(q.x), q.y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 11; i < 33; i++) {
    const p = pts[i];
    if (p.v < 0.4) continue;
    ctx.fillStyle = dest.has(i) ? '#fff' : 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(X(p.x), p.y, dest.has(i) ? lw * 2.2 : lw * 1.3, 0, 7); ctx.fill();
  }
  if (A?.arco && fin(valor) && !A.iso) {
    const [a, b, c] = A.arco.map(n => pts[ind(n, lado)]);
    if (b.v < 0.4) return;
    const a1 = Math.atan2(a.y - b.y, X(a.x) - X(b.x)), a2 = Math.atan2(c.y - b.y, X(c.x) - X(b.x));
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const r = H / 14;
    ctx.fillStyle = ruim ? 'rgba(255,82,82,.3)' : 'rgba(255,122,61,.3)';
    ctx.beginPath(); ctx.moveTo(X(b.x), b.y); ctx.arc(X(b.x), b.y, r, a1, a1 + d, d < 0); ctx.closePath(); ctx.fill();
    const mid = a1 + d / 2, tx = X(b.x) - Math.cos(mid) * r * 1.5, ty = b.y - Math.sin(mid) * r * 1.5;
    ctx.font = `800 ${Math.round(H / 24)}px Archivo, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const txt = Math.round(valor) + '°';
    ctx.lineWidth = lw * 2.2; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(txt, tx, ty);
    ctx.fillStyle = '#fff'; ctx.fillText(txt, tx, ty);
  }
}

// ---------------- vídeo enviado ----------------
const buscar = (v, t) => new Promise(ok => {
  let feito = false;
  const fim = () => { if (feito) return; feito = true; v.removeEventListener('seeked', fim); ok(); };
  v.addEventListener('seeked', fim);
  v.currentTime = t;
  setTimeout(fim, 4000);
});

/** Garante a duração (vídeos gravados no navegador às vezes vêm sem ela). */
export async function duracao(v) {
  if (fin(v.duration) && v.duration > 0) return v.duration;
  await buscar(v, 1e7);
  const d = v.duration;
  await buscar(v, 0);
  return fin(d) ? d : 0;
}

/** Analisa um vídeo quadro a quadro. Devolve os quadros (para rever com o esqueleto) ou null se cancelado. */
export async function analisarVideo(video, ses, { aoProgresso = () => {}, cancelado = () => false } = {}) {
  const d = await duracao(video);
  if (!d) throw new Error('duracao');
  const fps = d <= 20 ? 20 : d <= 45 ? 15 : d <= 90 ? 10 : Math.max(4, 600 / d);
  const rel = relogio(), w = video.videoWidth, h = video.videoHeight, quadros = [];
  for (let t = 0; t < d; t += 1 / fps) {
    if (cancelado()) return null;
    await buscar(video, Math.min(t, d - 0.001));
    const res = detectar(video, rel(t * 1000));
    const info = ses.quadro(res, t, w, h);
    quadros.push({ t, pts: info.pts, n: info.n, valor: info.valor, lado: info.lado, ruim: !!info.ultima?.ruim && t - info.ultima.t < 1.5 });
    aoProgresso(Math.min(1, t / d), info);
  }
  return quadros;
}

/** Quadro mais próximo de um instante (busca binária). */
export function quadroEm(quadros, t) {
  let a = 0, b = quadros.length - 1;
  if (b < 0) return null;
  while (a < b) { const m = (a + b + 1) >> 1; if (quadros[m].t <= t) a = m; else b = m - 1; }
  return quadros[a];
}
