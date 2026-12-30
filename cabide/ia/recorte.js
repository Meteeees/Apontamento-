'use strict';
// Worker: acha a peça na foto com o modelo U²-Net pequeno (u2netp). Tudo roda no aparelho.
importScripts('ort.wasm.min.js');
const aqui = f => new URL(f, self.location.href).href;
const TOTAL = 17360902; // bytes do motor + modelo, para mostrar o andamento
let feito = 0, sessao;
async function baixar(f) {
  const r = await fetch(aqui(f));
  if (!r.ok) throw new Error(f + ' ' + r.status);
  if (!r.body) return r.arrayBuffer();
  const partes = [], leitor = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); n += value.length; feito += value.length; postMessage({ andamento: Math.min(1, feito / TOTAL) }); }
  const u = new Uint8Array(n); let i = 0; for (const p of partes) { u.set(p, i); i += p.length; }
  return u.buffer;
}
// O modelo vai em texto porque o servidor do artefato não entrega arquivo .onnx.
const binario = b => { const t = atob(new TextDecoder().decode(b)), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
const preparar = () => sessao ||= (async () => {
  const [wasm, modelo] = await Promise.all([baixar('ort-wasm-simd-threaded.wasm'), baixar('u2netp.b64.txt')]);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = wasm;
  ort.env.wasm.wasmPaths = { mjs: aqui('ort-wasm-simd-threaded.mjs') };
  return ort.InferenceSession.create(binario(modelo), { executionProviders: ['wasm'] });
})();
onmessage = async ({ data: { id, rgba } }) => {
  try {
    const s = await preparar(), N = 320 * 320, x = new Float32Array(N * 3);
    let max = 1; for (let i = 0; i < rgba.length; i++) if (i % 4 < 3 && rgba[i] > max) max = rgba[i];
    for (let i = 0; i < N; i++) { x[i] = (rgba[i * 4] / max - .485) / .229; x[N + i] = (rgba[i * 4 + 1] / max - .456) / .224; x[2 * N + i] = (rgba[i * 4 + 2] / max - .406) / .225; }
    const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 320, 320]) });
    const m = Float32Array.from(r[s.outputNames[0]].data.subarray(0, N));
    let a = 9, b = -9; for (const v of m) { if (v < a) a = v; if (v > b) b = v; }
    for (let i = 0; i < N; i++) m[i] = (m[i] - a) / (b - a || 1);
    postMessage({ id, mascara: m }, [m.buffer]);
  } catch (e) { postMessage({ id, erro: String(e && e.message || e) }); }
};
