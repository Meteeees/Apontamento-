/* O olho do Mirante. Roda fora da tela (worker) para o visor não engasgar.
   Recebe miniaturas já de pé, acha rosto, pessoa, bicho, comida e cenário, mede a luz e devolve nota, recorte e dica.
   Tudo acontece no aparelho: nenhuma imagem e nenhuma estatística sai daqui. */

// a biblioteca de visão tenta mandar estatísticas de uso para o Google; aqui dentro só passa o que é do próprio site
const buscar = self.fetch.bind(self);
self.fetch = (u, o) => {
  const x = new URL(u.url || u, location.href);
  return x.origin === location.origin || x.protocol === 'blob:' || x.protocol === 'data:' ? buscar(u, o) : Promise.reject(new TypeError('rede externa bloqueada'));
};
if (self.XMLHttpRequest) self.XMLHttpRequest = undefined;
if (self.navigator?.sendBeacon) try { self.navigator.sendBeacon = () => false; } catch { /* só leitura */ }

import { ler, nitidez, luzRosto, colunaAcima, LARG, ALT } from './leitura.js';
import { somarClasses, decidirCena, NOMES } from './cena.js';
import { melhorQuadro, quadroCentral, pontuar } from './enquadre.js';
import { avaliar, critica, DICAS } from './fotografo.js';
import { volta } from './sensores.js';

const IA = new URL('../ia/', import.meta.url).href;
const M = {}; let V = null, FS = null, carregando = null;
const TELA = new OffscreenCanvas(1, 1); // um contexto gráfico só: o Chrome derruba o quinto aberto num worker

const MODELOS = [ // [nome, arquivo, tamanho em MB, como criar]
  ['objetos', 'objetos.tflite', 4.6, b => V.ObjectDetector.createFromOptions(FS, { ...b, maxResults: 12, scoreThreshold: 0.35 })],
  ['rostos', 'rostos.tflite', 1.1, b => V.FaceDetector.createFromOptions(FS, { ...b, minDetectionConfidence: 0.5 })],
  ['malha', 'malha.task', 3.8, b => V.FaceLandmarker.createFromOptions(FS, { ...b, numFaces: 5, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true })],
  ['classes', 'classes.tflite', 5.4, b => V.ImageClassifier.createFromOptions(FS, { ...b, maxResults: 20 })],
  ['pose', 'pose.task', 5.8, b => V.PoseLandmarker.createFromOptions(FS, { ...b, numPoses: 1 })]
];
const MB_WASM = 14.8;

async function baixar(url, prog) {
  const r = await buscar(url); if (!r.ok) throw new Error(`${url.split('/').pop()}: ${r.status}`);
  if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); prog(b.length); return b; }
  const l = r.body.getReader(), p = []; let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); n += value.length; prog(value.length); }
  const o = new Uint8Array(n); let k = 0; for (const x of p) { o.set(x, k); k += x.length; } return o;
}

/** Carrega biblioteca e modelos em ordem de utilidade; o app já usa os que chegaram. */
function iniciar() {
  return carregando ||= (async () => {
    const total = (MB_WASM + MODELOS.reduce((a, m) => a + m[2], 0)) * 1e6; let lido = 0, ult = 0;
    const prog = n => { lido += n; const t = performance.now(); if (t - ult > 120) { ult = t; postMessage({ t: 'progresso', v: Math.min(0.99, lido / total) }); } };
    V = await import(IA + 'vision_bundle.js');
    // compila o wasm uma vez e divide entre todos os modelos
    const wasm = baixar(IA + 'vision_wasm.wasm', prog).then(b => WebAssembly.compile(b));
    self.import = async url => {
      const F = (await import(url)).default, W = o => F({ ...o, instantiateWasm: (imp, ok) => { wasm.then(m => WebAssembly.instantiate(m, imp).then(i => ok(i, m))); return {}; } });
      W.wasmHash = F.wasmHash; self.ModuleFactory = W;
    };
    FS = { wasmLoaderPath: IA + 'vision_wasm.js', wasmBinaryPath: IA + 'vision_wasm.wasm' };
    await wasm; const falhas = [];
    const bytes = MODELOS.map(m => baixar(IA + m[1], prog)); bytes.forEach(p => p.catch(() => {}));
    for (const [i, [nome, , , criar]] of MODELOS.entries()) {
      try { M[nome] = await criar({ canvas: TELA, runningMode: 'IMAGE', baseOptions: { modelAssetBuffer: await bytes[i], delegate: 'CPU' } }); postMessage({ t: 'pronto', nome }); }
      catch (e) { falhas.push(nome); console.warn('Mirante: modelo não carregou', nome, e); }
    }
    postMessage({ t: 'olho', falhas });
    if (falhas.length === MODELOS.length) { carregando = null; throw new Error('sem modelos'); }
  })();
}

// ---------- leitura de um quadro ----------
const mini = new OffscreenCanvas(LARG, ALT), cm = mini.getContext('2d', { willReadFrequently: true });
const lupa = new OffscreenCanvas(128, 128), cl = lupa.getContext('2d', { willReadFrequently: true });
const px = (b, x, y, w, h, W, H, c = cl) => { c.drawImage(b, x, y, w, h, 0, 0, W, H); return c.getImageData(0, 0, W, H).data; };

function medir(b) {
  const pe = b.height >= b.width, w = pe ? LARG : ALT, h = pe ? ALT : LARG;
  if (mini.width !== w) { mini.width = w; mini.height = h; }
  cm.drawImage(b, 0, 0, w, h); return ler(cm.getImageData(0, 0, w, h).data, w, h);
}

const cx = (d, b) => ({ x: d.originX / b.width, y: d.originY / b.height, w: d.width / b.width, h: d.height / b.height });
const cobre = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h / Math.min(a.w * a.h, b.w * b.h) : 0; };

function acharRostos(b) {
  const L = [];
  if (M.rostos) for (const d of M.rostos.detect(b).detections) {
    const k = d.keypoints, box = cx(d.boundingBox, b), ox = (k[0].x + k[1].x) / 2, de = Math.abs(k[0].x - k[1].x) + 1e-4;
    L.push({ box, cx: box.x + box.w / 2, olhosY: (k[0].y + k[1].y) / 2, olhaX: Math.max(-1, Math.min(1, (k[2].x - ox) / de * 0.9)), conf: d.categories[0].score });
  }
  if (M.malha && (!L.length || L[0].box.h > 0.09)) {
    const r = M.malha.detect(b);
    r.faceLandmarks.forEach((p, i) => {
      let x0 = 1, x1 = 0, y0 = 1, y1 = 0; for (const q of p) { if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y; }
      const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, m = r.facialTransformationMatrixes[i]?.data, bs = {}; for (const c of r.faceBlendshapes[i]?.categories || []) bs[c.categoryName] = c.score;
      const f = { box, cx: (x0 + x1) / 2, olhosY: (p[33].y + p[263].y) / 2, olhaX: m ? m[8] : 0, inclina: m ? Math.atan2(m[1], m[0]) * 57.3 : 0, pisca: (bs.eyeBlinkLeft + bs.eyeBlinkRight) / 2, sorriso: (bs.mouthSmileLeft + bs.mouthSmileRight) / 2, conf: 0.7 };
      const igual = L.findIndex(o => cobre(o.box, box) > 0.5);
      if (igual >= 0) { f.conf = Math.max(f.conf, L[igual].conf); L[igual] = f; } else L.push(f);
    });
  }
  for (const f of L) { const q = f.box, W = 40, H = 40; f.luz = luzRosto(px(b, q.x * b.width, q.y * b.height, q.w * b.width, q.h * b.height, W, H), W, H); }
  return L.sort((a, c) => c.box.w * c.box.h - a.box.w * a.box.h);
}
const acharObjetos = b => M.objetos.detect(b).detections.map(d => ({ nome: d.categories[0].categoryName, conf: d.categories[0].score, box: cx(d.boundingBox, b) }));
const acharPose = b => { const l = M.pose.detect(b).landmarks[0]; return l ? l.map(p => ({ x: p.x, y: p.y, v: p.visibility ?? 0 })) : null; };
const acharClasses = b => M.classes.classify(b).classifications[0].categories;

/** Nitidez no assunto e coluna atrás da cabeça. */
function perto(b, v, foco, rosto) {
  const L = Math.min(128, b.width, b.height), x = Math.max(0, Math.min(b.width - L, foco.x * b.width - L / 2)), y = Math.max(0, Math.min(b.height - L, foco.y * b.height - L / 2));
  const n = nitidez(px(b, x, y, L, L, L, L), L, L); v.ruido = n.ruido; v.foco = n.foco; v.coluna = 0;
  if (rosto) { const q = rosto.box, a = q.h * 1.3, topo = q.y - q.h * 0.4; if (topo > 0.05) { const h = Math.min(a, topo); v.coluna = colunaAcima(px(b, (rosto.cx - q.w * 0.8) * b.width, (topo - h) * b.height, q.w * 1.6 * b.width, h * b.height, 32, 32), 32, 32); } }
}

// ---------- estado entre quadros ----------
const ZERO = () => ({ det: null, tDet: -1e9, cls: null, nomes: [], tCls: -1e9, pose: null, tPose: -1e9, cena: null, cand: null, tCand: 0, q: null, nota: null, dica: null, tDica: 0, calada: {}, meta: null, cand2: null, fim: null, n: 0 });
let E = ZERO();

function analisar(b, m) {
  const t = performance.now(), v = medir(b), sens = m.sens, prop = b.width / b.height; v.prop = prop; E.n++;
  v.rostos = M.rostos || M.malha ? acharRostos(b) : [];
  // os modelos mais pesados se revezam: no máximo um por quadro
  const fila = [];
  if (M.objetos) fila.push(['det', (t - E.tDet) / 550]);
  if (M.classes) fila.push(['cls', (t - E.tCls) / (v.rostos.length ? 4000 : 1300)]);
  const temPessoa = E.det?.some(d => d.nome === 'person' && d.conf > 0.5);
  if (M.pose && temPessoa && !(v.rostos[0]?.box.h > 0.3)) fila.push(['pose', (t - E.tPose) / 420]);
  fila.sort((a, c) => c[1] - a[1]);
  if (fila[0]?.[1] > 1) {
    if (fila[0][0] === 'det') { E.det = acharObjetos(b); E.tDet = t; }
    else if (fila[0][0] === 'pose') { E.pose = acharPose(b); E.tPose = t; }
    else { const c = acharClasses(b), s = somarClasses(c); E.cls = E.cls ? Object.fromEntries(Object.keys(s).map(k => [k, E.cls[k] * 0.4 + s[k] * 0.6])) : s; E.nomes = c.filter(x => x.score > 0.12).map(x => x.categoryName); E.tCls = t; }
  }
  v.objetos = E.det || []; v.classes = E.cls || somarClasses([]); v.nomes = E.nomes; v.pose = t - E.tPose < 1500 ? E.pose : null;

  // cena com inércia: só troca se a nova insistir
  let c = decidirCena(v, sens, m.op.sol);
  if (E.cena && c.tipo !== E.cena) { if (E.cand !== c.tipo) { E.cand = c.tipo; E.tCand = t; } if (t - E.tCand < 750) c = { ...c, tipo: E.cena, segura: true }; else E.cena = c.tipo; } else { E.cena = c.tipo; E.cand = null; }
  if (c.segura && (['retrato', 'corpo', 'selfie', 'grupo', 'cenario'].includes(c.tipo)) !== !!c.pessoas.length) { c = decidirCena(v, sens, m.op.sol); }
  if (!v.rostos.length && !v.massa.forca) c.fraca = true;
  perto(b, v, c.sujeito.foco || { x: 0.5, y: 0.5 }, c.rostos[0]);

  const op = { prop, ...m.op }; let q;
  if (op.fixo) { q = quadroCentral(prop, op.razao, op.escMin); q = { ...q, ...pontuar(q, c, v, q.escala) }; }
  else {
    q = melhorQuadro(c, v, op);
    const a = E.q; if (a && Math.abs(a.w / a.h - q.w / q.h) < 0.01 && a.escala >= op.escMin - 0.01 && a.escala <= op.escMax + 0.01) { const r = pontuar(a, c, v, a.escala); if (r.nota > q.nota - 0.035) q = { ...a, ...r }; }
  }
  E.q = q;
  const av = avaliar(c, v, sens, q, op); E.nota = E.nota == null ? av.nota : E.nota + (av.nota - E.nota) * (av.nota < E.nota ? 0.5 : 0.35);
  prender(av, c, v, q, sens, op, t); const dica = escolherDica(av, t); if (dica && !MIRA.has(dica.id)) av.alvo = null; // um pedido por vez: passo para trás e círculo juntos confundem
  return { t: 'visao', id: m.id, ms: performance.now() - t, ...resumo(c, v, av, q), nota: Math.round(E.nota), dica };
}

const MIRA = new Set(['mira_esq', 'mira_dir', 'mira_cima', 'mira_baixo', 'centro', 'ceu_bonito', 'ceu_vazio', 'topo_cortado', 'corta_esq', 'corta_dir']), G = 180 / Math.PI;
/** Um fotógrafo escolhe um ponto e leva você até ele. O alvo fica preso a uma direção do mundo; só muda se outro bem melhor insistir, e some quando você chega. */
function prender(av, c, v, q, s, op, t) {
  if (op.fixo || !s.temSensor || s.yaw == null || Math.abs(s.pitch) > 60) { E.meta = E.cand2 = null; return; }
  const L = s.frontal ? -1 : 1, lim = (a, m) => Math.max(-m, Math.min(m, a)), cx = q.x + q.w / 2, cy = q.y + q.h / 2, dic = av.dicas.find(d => MIRA.has(d.id)), al = av.alvo;
  const pos = d => ({ x: 0.5 + L * Math.tan(lim(volta(d.yaw - s.yaw), 70) / G) / (2 * s.tanH), y: 0.5 - Math.tan(lim(d.pitch - s.pitch, 70) / G) / (2 * s.tanV) }), entre = (a, b) => Math.hypot(volta(a.yaw - b.yaw) * Math.cos(a.pitch / G), a.pitch - b.pitch);
  let n = al && dic ? { yaw: volta(s.yaw + L * Math.atan((al.x - 0.5) * 2 * s.tanH) * G), pitch: s.pitch - Math.atan((al.y - 0.5) * 2 * s.tanV) * G, ganho: dic.ganho, id: dic.id, livre: !!al.livre, dx: al.x - cx, dy: al.y - cy, tipo: c.tipo } : null, m = E.meta;
  if (n && !E.meta && n.ganho < (E.nota >= 80 ? 0.11 : 0.045)) n = null; // quadro bom só merece mudança que compense
  // recém-chegado: não manda voltar pelo mesmo caminho por uma melhora pequena
  const f = E.fim; if (f && n && t - f.t < 10000 && entre(f, { yaw: s.yaw, pitch: s.pitch }) < 25) { const k = (n.dx * f.dx + n.dy * f.dy) / (Math.hypot(n.dx, n.dy) * Math.hypot(f.dx, f.dy) + 1e-6); if (n.ganho < (k > 0.5 && !n.livre ? 0 : k < -0.3 ? 0.2 : 0.1)) n = null; }
  const fim = () => { if (E.dica && MIRA.has(E.dica.id)) E.dica = null; E.fim = { yaw: m.yaw, pitch: m.pitch, dx: m.dx, dy: m.dy, t }; m = E.meta = null; };
  if (m && (m.tipo !== c.tipo || entre(m, s) > 45)) m = E.meta = null;
  if (m) {
    const p = pos(m); if (Math.abs(p.x - cx) < 0.035 && Math.abs(p.y - cy) < 0.035) fim();
    else {
      const bom = n && (!m.livre || pontuar({ x: p.x - q.w / 2, y: p.y - q.h / 2, w: q.w, h: q.h }, c, v, q.escala).nota > q.nota + 0.012), longe = n ? entre(n, m) : 0; // o lugar prometido continua valendo a pena, visto daqui?
      if (bom) m.tSem = 0; else if (t - (m.tSem ||= t) > 600) fim();
      if (m && n) { if (longe > 7) { if (n.ganho > m.ganho * 1.4) { if (t - (m.tOutro ||= t) > 900) m = E.meta = n; } else m.tOutro = 0; } else { m.yaw = volta(m.yaw + volta(n.yaw - m.yaw) * 0.12); m.pitch += (n.pitch - m.pitch) * 0.12; m.ganho += (n.ganho - m.ganho) * 0.3; m.tOutro = 0; } }
    }
  } else if (n) { // só promete um ponto depois de vê-lo firme por um instante
    const k = E.cand2; if (k && entre(k, n) < 9) { k.yaw = volta(k.yaw + volta(n.yaw - k.yaw) * 0.4); k.pitch += (n.pitch - k.pitch) * 0.4; if (t - k.t > 320) { m = E.meta = { ...n, yaw: k.yaw, pitch: k.pitch }; E.cand2 = null; } } else E.cand2 = { yaw: n.yaw, pitch: n.pitch, t };
  } else E.cand2 = null;
  av.dicas = av.dicas.filter(d => !MIRA.has(d.id)); av.alvo = null; if (!m) return;
  const p = pos(m), dx = p.x - cx, dy = p.y - cy, h = Math.abs(dx) * op.prop, w = Math.abs(dy); if (m.deLado == null || (m.deLado ? w > h * 1.6 : h > w * 1.6)) m.deLado = h > w;
  const id = m.deLado ? (m.id === 'centro' || (m.id === 'corta_dir' && dx > 0) || (m.id === 'corta_esq' && dx < 0) ? m.id : dx > 0 ? 'mira_dir' : 'mira_esq') : dy < 0 ? (m.id === 'ceu_bonito' || m.id === 'topo_cortado' ? m.id : 'mira_cima') : m.id === 'ceu_vazio' ? m.id : 'mira_baixo';
  av.alvo = { x: p.x, y: p.y, dx, dy }; av.dicas.push({ id, ganho: m.ganho, seta: m.deLado ? (dx > 0 ? 'dir' : 'esq') : dy < 0 ? 'cima' : 'baixo' }); av.dicas.sort((a, b) => b.ganho - a.ganho);
}

/* conselho que depende do lugar, da hora ou da pessoa: lido e não seguido, sai de cena por um minuto. Fotógrafo bom não insiste. */
const CONSELHO = new Set(['sol_pino', 'sol_alto', 'pouca_luz', 'noite_rosto', 'frente', 'silhueta', 'sorriso', 'luz_chapada', 'luz_lado', 'fundo', 'contraluz_dourado', 'sol_duro', 'apoio']);
/** Uma dica por vez, que fica tempo de ler e só cede lugar a outra bem mais importante. */
function escolherDica(av, t) {
  if (E.dica && CONSELHO.has(E.dica.id) && t - E.tDica > 7000) { E.calada[E.dica.id] = t + 60000; E.dica = null; }
  const L = av.dicas.filter(d => !(E.calada[d.id] > t)), a = E.dica, top = L[0], mesma = a && L.find(d => d.id === a.id);
  const minimo = 0.035;
  if (a && t - E.tDica < 1400 && (mesma || t - E.tDica < 700)) return mostra({ ...a, ...mesma });
  if (a && !mesma && t - (E.tFalta ||= t) < 450 && !(top?.ganho > a.ganho)) return mostra(a); if (mesma) E.tFalta = 0; // sumiu por um quadro só: não pisca
  if (mesma && mesma.ganho > minimo * 0.7 && (!top || top.ganho < mesma.ganho * 1.35)) return mostra({ ...a, ...mesma });
  if (top && top.ganho > minimo) { E.dica = top; E.tDica = t; E.tFalta = 0; return mostra(top); }
  E.dica = null; return null;
}
const mostra = d => { const x = DICAS[d.id]; return { id: d.id, texto: x[0], seta: d.seta || x[1], porque: x[2], ganho: d.ganho }; };

const resumo = (c, v, av, q) => ({
  cena: { tipo: c.tipo, sub: c.sub, nome: NOMES[c.tipo], conf: c.conf, luz: c.luz, fraca: !!c.fraca }, q: { x: q.x, y: q.y, w: q.w, h: q.h, escala: q.escala, nota: q.nota },
  partes: av.partes, alvo: av.alvo, medidor: av.medidor, bruta: av.nota,
  rostos: c.rostos.map(r => ({ box: r.box, pisca: r.pisca, sorriso: r.sorriso, olhosY: r.olhosY, cx: r.cx, olhaX: r.olhaX, luz: r.luz })), sujeito: { box: c.sujeito.box, foco: c.sujeito.foco, tipo: c.sujeito.tipo },
  pessoas: c.pessoas.map(p => p.box), pes: c.pose ? [27, 28].some(i => c.pose[i].v > 0.5 && c.pose[i].y < 0.98) : null,
  corta: v.corta, luz: { ...v.luz, ruido: v.ruido, foco: v.foco }, ceu: v.ceu, horizonte: v.horizonte, prumo: v.prumo, simetria: v.simetria, fuga: v.fuga
});

/** Analisa uma foto parada com todos os modelos (importada ou recém-tirada). */
function analisarFoto(b, m) {
  const v = medir(b), prop = b.width / b.height; v.prop = prop; v.rostos = acharRostos(b); v.objetos = M.objetos ? acharObjetos(b) : [];
  const c0 = M.classes ? acharClasses(b) : []; v.classes = somarClasses(c0); v.nomes = c0.filter(x => x.score > 0.12).map(x => x.categoryName);
  v.pose = M.pose && v.objetos.some(d => d.nome === 'person' && d.conf > 0.5) ? acharPose(b) : null;
  const c = decidirCena(v, m.sens, m.op.sol); perto(b, v, c.sujeito.foco || { x: 0.5, y: 0.5 }, c.rostos[0]);
  const op = { prop, ...m.op }, q = op.fixo ? { ...quadroCentral(prop, op.razao, op.escMin), } : melhorQuadro(c, v, op); if (op.fixo) Object.assign(q, pontuar(q, c, v, q.escala));
  const av = avaliar(c, v, m.sens, q, op);
  return { t: 'foto', id: m.id, ...resumo(c, v, av, q), nota: av.nota, critica: critica(av, c), dicas: av.dicas.map(mostra), classes: v.classes, pontos: c.pontos };
}

/** Escolhe a melhor de uma rajada: nitidez no assunto, olhos abertos e sorriso. */
function escolher(bs, foco) {
  return bs.map(b => {
    const f = M.malha ? acharRostos(b) : [], q = foco || { x: 0.5, y: 0.5 }, L = Math.min(128, b.width, b.height), alvo = f[0] ? { x: f[0].cx, y: f[0].olhosY } : q;
    const x = Math.max(0, Math.min(b.width - L, alvo.x * b.width - L / 2)), y = Math.max(0, Math.min(b.height - L, alvo.y * b.height - L / 2)), n = nitidez(px(b, x, y, L, L, L, L), L, L);
    const com = f.filter(r => r.pisca != null), olhos = com.length ? com.reduce((a, r) => a * (r.pisca > 0.5 ? 0.35 : 1 - 0.3 * r.pisca), 1) : 1, riso = com.length ? com.reduce((a, r) => a + r.sorriso, 0) / com.length : 0;
    return { foco: n.foco, olhos, riso, pontos: n.foco * olhos * (1 + 0.25 * riso) };
  });
}

let seg = null;
/** Máscara da pessoa (0..1) para desfocar o fundo. */
async function mascara(b) {
  if (!seg) seg = await V.ImageSegmenter.createFromOptions(FS, { canvas: TELA, runningMode: 'IMAGE', baseOptions: { modelAssetBuffer: await baixar(IA + 'fundo.tflite', () => {}), delegate: 'CPU' }, outputConfidenceMasks: true, outputCategoryMask: false });
  const r = seg.segment(b), m = r.confidenceMasks[r.confidenceMasks.length - 1], o = { w: m.width, h: m.height, a: new Float32Array(m.getAsFloat32Array()) }; r.close?.(); return o;
}

self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.t === 'iniciar') { await iniciar(); return; }
    if (m.t === 'zerar') { const { det, cls } = E; E = ZERO(); if (m.leve) { E.det = det; E.cls = cls; } return; }
    if (m.t === 'quadro') { const r = analisar(m.b, m); m.b.close(); postMessage(r); return; }
    if (m.t === 'foto') { await iniciar(); const r = analisarFoto(m.b, m); m.b.close(); postMessage(r); return; }
    if (m.t === 'escolher') { const r = escolher(m.bs, m.foco); m.bs.forEach(b => b.close()); postMessage({ t: 'escolha', id: m.id, r }); return; }
    if (m.t === 'mascara') { await iniciar(); const r = await mascara(m.b); m.b.close(); postMessage({ t: 'mascara', id: m.id, ...r }, [r.a.buffer]); }
  } catch (x) { console.warn('Mirante, olho:', x); postMessage({ t: 'erro', de: m.t, id: m.id, msg: String(x?.message || x) }); }
};
postMessage({ t: 'vivo' });
