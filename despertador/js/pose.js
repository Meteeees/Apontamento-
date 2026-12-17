/* Detecção de pose (MediaPipe, roda no aparelho; o vídeo não sai dele) e contagem de flexões.
   Usa os mesmos arquivos de IA do Forja (../forja/ia/), que o service worker guarda para uso offline. */

const BASE = new URL('../../forja/ia/', import.meta.url).href;
let lib = null, det = null, carregando = null, ultimoTs = 0;

async function baixar(url, prog) {
  const r = (await caches.match(url, { ignoreSearch: true })) || await fetch(url);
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

const ARQUIVOS = ['vision_bundle.js', 'vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'pose_landmarker_lite.task'];
const PESOS = [0.01, 0.02, 0.69, 0.28];
const TIPOS = { js: 'text/javascript', wasm: 'application/wasm', task: 'application/octet-stream' };

/** Só baixa e guarda os arquivos da IA (para funcionar offline de manhã). O detector é criado na hora
    de usar: criado à noite, ele poderia perder a placa de vídeo depois de horas com a tela apagada. */
export async function preBaixar(prog = () => {}) {
  const cache = await caches.open('dp-ia-1.4.0'); // mesmo nome do sw.js
  let feito = 0;
  for (let i = 0; i < ARQUIVOS.length; i++) {
    const url = BASE + ARQUIVOS[i];
    if (!(await caches.match(url, { ignoreSearch: true }))) { // inclui a cópia do Forja, se houver
      const buf = await baixar(url, x => prog(feito + PESOS[i] * x));
      await cache.put(url, new Response(buf, { headers: { 'Content-Type': TIPOS[url.split('.').pop()] } }));
    }
    feito += PESOS[i]; prog(feito);
  }
}

/** Carrega o detector (uma vez só). prog recebe 0..1. */
export async function carregarModelo(prog = () => {}) {
  if (det) { prog(1); return det; }
  if (carregando) return carregando;
  carregando = (async () => {
    let pw = 0, pm = 0;
    const p = () => prog(pw * 0.7 + pm * 0.3);
    const [, wasm, modelo] = await Promise.all([
      import(BASE + 'vision_bundle.js').then(m => { lib = m; }),
      baixar(BASE + 'vision_wasm_internal.wasm', x => { pw = x; p(); }),
      baixar(BASE + 'pose_landmarker_lite.task', x => { pm = x; p(); })
    ]);
    const wasmUrl = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
    const arquivos = { wasmLoaderPath: BASE + 'vision_wasm_internal.js', wasmBinaryPath: wasmUrl };
    const op = delegate => ({
      baseOptions: { modelAssetBuffer: new Uint8Array(modelo), delegate },
      runningMode: 'VIDEO', numPoses: 1,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    try { det = await lib.PoseLandmarker.createFromOptions(arquivos, op('GPU')); }
    catch (e) { console.warn('IA: GPU indisponível, usando CPU.', e); det = await lib.PoseLandmarker.createFromOptions(arquivos, op('CPU')); }
    return det;
  })();
  try { return await carregando; } catch (e) { carregando = null; throw e; }
}

export function detectar(video) {
  ultimoTs = Math.max(ultimoTs + 1, Math.round(performance.now()));
  return det.detectForVideo(video, ultimoTs).landmarks?.[0] || null;
}

// Índices do MediaPipe: ombro, cotovelo, punho, quadril, joelho, tornozelo (esquerdo / direito)
const LADOS = { e: [11, 13, 15, 23, 25, 27], d: [12, 14, 16, 24, 26, 28] };
export const OSSOS = [[0, 1], [1, 2], [0, 3], [3, 4], [4, 5]];

const ang = (a, b, c) => {
  const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
  const cos = (v1x * v2x + v1y * v2y) / (Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
};

/**
 * Contador de flexões, com o celular no chão, de lado para a pessoa.
 * Só conta se o corpo estiver na horizontal (prancha), reto, e o cotovelo
 * fizer o ciclo esticado → dobrado → esticado com os ombros descendo de verdade.
 * rigida: exige descer mais.
 */
export function criarContador(rigida = false) {
  const LIM_CIMA = 145, LIM_BAIXO = rigida ? 90 : 105, QUEDA = rigida ? 0.72 : 0.82;
  let fase = 'espera', cotSuave = null, distTopo = 0, menorCot = 180, menorDist = 1e9, tBaixo = 0;
  let reps = 0;

  /** lm: pontos normalizados; w,h: tamanho do vídeo em px. Devolve {reps, dica, pts, ok, nova}. */
  return function passo(lm, w, h, t = performance.now()) {
    if (!lm) { return { reps, dica: 'Não estou vendo você. Acenda a luz e fique de lado para a câmera, com o corpo inteiro na tela.', pts: null, ok: false }; }
    const vis = i => lm[i]?.visibility ?? 0;
    const lado = LADOS.e.reduce((s, i) => s + vis(i), 0) >= LADOS.d.reduce((s, i) => s + vis(i), 0) ? LADOS.e : LADOS.d;
    const P = lado.map(i => ({ x: lm[i].x * w, y: lm[i].y * h, v: vis(i) }));
    const [om, co, pu, qu, jo, to] = P;
    const pe = to.v > 0.3 ? to : jo;
    if (om.v < 0.5 || co.v < 0.4 || pu.v < 0.4 || qu.v < 0.5 || pe.v < 0.3) {
      return { reps, dica: 'Afaste o celular: preciso ver ombro, braço, quadril e pernas.', pts: P, ok: false };
    }
    const comp = Math.hypot(pe.x - om.x, pe.y - om.y) || 1;
    const inclin = Math.atan2(Math.abs(pe.y - om.y), Math.abs(pe.x - om.x)) * 180 / Math.PI;
    const quadril = ang(om, qu, pe);
    const prancha = inclin < 40 && quadril > 135;
    const cot = ang(om, co, pu);
    cotSuave = cotSuave == null ? cot : cotSuave * 0.5 + cot * 0.5;
    const dist = (pu.y - om.y) / comp; // ombro acima do punho, em fração do tamanho do corpo
    let dica = '', nova = false;

    if (!prancha) {
      dica = inclin >= 40 ? 'Deite na posição de flexão (prancha).' : 'Corpo reto: não dobre o quadril.';
      if (fase === 'baixo') fase = 'espera';
      return { reps, dica, pts: P, ok: false };
    }
    if (fase === 'espera') {
      if (cotSuave > LIM_CIMA) { fase = 'cima'; distTopo = dist; }
      dica = 'Estique os braços para começar.';
    } else if (fase === 'cima') {
      if (cotSuave > LIM_CIMA) distTopo = Math.max(distTopo * 0.98, dist);
      menorCot = Math.min(menorCot, cotSuave); menorDist = Math.min(menorDist, dist);
      if (cotSuave < LIM_BAIXO && dist < distTopo * QUEDA) { fase = 'baixo'; tBaixo = t; dica = 'Isso! Agora suba.'; }
      else if (menorCot < LIM_CIMA - 15) dica = 'Desça mais, até quase encostar o peito.';
      else dica = 'Desça.';
    } else if (fase === 'baixo') {
      dica = 'Suba até esticar os braços.';
      if (cotSuave > LIM_CIMA && t - tBaixo > 250) {
        reps++; nova = true; fase = 'cima'; distTopo = dist; menorCot = 180; menorDist = 1e9; dica = '';
      }
    }
    if (fase === 'cima' && cotSuave > LIM_CIMA && menorCot < 180 && menorCot >= LIM_BAIXO && menorCot < LIM_CIMA - 15) {
      dica = 'Essa não valeu: desça mais.'; menorCot = 180;
    }
    return { reps, dica, pts: P, ok: true, nova };
  };
}
