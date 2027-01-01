/* Conversa com a câmera do celular pelo Chrome: escolhe a lente certa, fotografa em tamanho cheio, foca, clareia e acende a luz.
   O Chrome muda de um aparelho para outro, então tudo aqui tem plano B. */

const prazo = (p, ms, o = 'demorou demais') => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error(o)), ms))]);
const espera = ms => new Promise(o => setTimeout(o, ms));
const TAN_LONGO = 0.641; // meia abertura da câmera principal (27 mm) no lado comprido da foto 4:3

export class Camera {
  constructor(video) { this.v = video; this.trilha = null; this.cams = []; this.frontal = false; this.uw = false; this.diario = {}; }
  get aberta() { return !!this.trilha && this.trilha.readyState === 'live'; }
  get cap() { try { return this.trilha?.getCapabilities?.() || {}; } catch { return {}; } }
  get conf() { try { return this.trilha?.getSettings?.() || {}; } catch { return {}; } }
  /** Meia abertura horizontal e vertical do que aparece no vídeo. */
  get abertura() { const w = this.v.videoWidth || 3, h = this.v.videoHeight || 4, l = TAN_LONGO * (this.uw ? 27 / 13 : 1), c = l * Math.min(w, h) / Math.max(w, h); return h >= w ? { tanV: l, tanH: c } : { tanV: c, tanH: l }; }

  fechar() { this.trilha?.stop(); this.v.srcObject?.getTracks().forEach(t => t.stop()); this.v.srcObject = null; this.trilha = null; this.ic = null; this.pc = null; }

  async abrir({ frontal = false, uw = false } = {}) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sem câmera no navegador'), { name: 'NotSupportedError' });
    const vez = this.vez = (this.vez || 0) + 1; this.fechar(); this.frontal = frontal; this.uw = uw && !frontal;
    const base = { width: { ideal: 1920 }, height: { ideal: 1440 }, aspectRatio: { ideal: 4 / 3 }, frameRate: { ideal: 30, max: 30 }, resizeMode: { ideal: 'none' } }, pede = c => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...base, ...c } });
    let fl; const alvo = this.escolher(frontal, this.uw);
    try { fl = await pede(alvo ? { deviceId: { exact: alvo.id } } : { facingMode: { ideal: frontal ? 'user' : 'environment' } }); }
    catch (e) { if (['NotAllowedError', 'NotFoundError', 'SecurityError'].includes(e.name)) throw e; await espera(350); fl = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: frontal ? 'user' : 'environment' } } }); }
    if (vez !== this.vez) { fl.getTracks().forEach(t => t.stop()); return false; }
    if (!this.cams.length) { // só agora os nomes das câmeras aparecem
      await this.listar(); const certa = this.escolher(frontal, this.uw), id = fl.getVideoTracks()[0].getSettings?.().deviceId;
      if (certa && id && certa.id !== id) { fl.getTracks().forEach(t => t.stop()); await espera(120); try { fl = await pede({ deviceId: { exact: certa.id } }); } catch { fl = await pede({ facingMode: { ideal: frontal ? 'user' : 'environment' } }); } }
      if (vez !== this.vez) { fl.getTracks().forEach(t => t.stop()); return false; }
    }
    { // 16:9 joga fora um quarto do sensor: insiste no 4:3 de verdade ("none" proíbe o Chrome de só recortar o 16:9)
      const c = fl.getVideoTracks()[0].getSettings?.() || {}, r = Math.max(c.width, c.height) / Math.min(c.width, c.height), lado = c.deviceId ? { deviceId: { exact: c.deviceId } } : { facingMode: { ideal: frontal ? 'user' : 'environment' } };
      if (r > 1.4) { fl.getTracks().forEach(t => t.stop()); await espera(120); fl = null; for (const x of [{ ...base, aspectRatio: { min: 1.3, max: 1.37 }, resizeMode: { exact: 'none' } }, base, {}]) try { fl = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...x, ...lado } }); break; } catch (e) { this.diario.quatroTercos = e.name; await espera(120); } if (!fl) throw Object.assign(new Error('a câmera não voltou'), { name: 'NotReadableError' }); }
      if (vez !== this.vez) { fl.getTracks().forEach(t => t.stop()); return false; }
    }
    this.trilha = fl.getVideoTracks()[0]; this.v.srcObject = fl; this.v.muted = true; this.v.playsInline = true;
    await prazo(new Promise(o => { if (this.v.readyState >= 2) o(); else this.v.onloadeddata = () => o(); }), 6000, 'a câmera não mandou imagem').catch(e => { if (!this.v.videoWidth) throw e; }); try { await this.v.play(); } catch { /* o toque do usuário libera */ }
    if (window.ImageCapture) try { this.ic = new ImageCapture(this.trilha); prazo(this.ic.getPhotoCapabilities(), 4000).then(p => { this.pc = p; }).catch(() => {}); } catch { this.ic = null; }
    this.evAgora = 0; this.naMao = this.flashou = false; this.folga = null; this.contando = true; if (this.cap.focusMode?.includes('continuous') && this.conf.focusMode !== 'continuous') this.por({ focusMode: 'continuous' });
    return true;
  }
  async listar() {
    const l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    this.cams = l.map((d, i) => { const n = /camera2? ?(\d+)/i.exec(d.label), f = /front|user|frontal|selfie/i.test(d.label), t = /back|rear|environment|traseira/i.test(d.label); return { id: d.deviceId, nome: d.label, n: n ? +n[1] : i, frente: f, tras: t || (!f && l.length < 3) }; });
    return this.cams;
  }
  /** Principal = a traseira de número mais baixo; grande-angular = a traseira seguinte. */
  escolher(frontal, uw) { const l = this.cams.filter(c => c.id && (frontal ? c.frente : c.tras)).sort((a, b) => a.n - b.n); return uw ? l[1] || l[0] : l[0]; }
  get temUw() { return this.cams.filter(c => c.tras).length > 1; }
  get temFrontal() { return !this.cams.length || this.cams.some(c => c.frente); }

  async por(c) { this.contando = false; try { await this.trilha.applyConstraints({ advanced: [c] }); return true; } catch { return false; } }
  /** Exposição em pontos. Devolve o que o aparelho aceitou. */
  async ev(v) { const e = this.cap.exposureCompensation; if (this.naMao) return this.evAgora || 0; if (!e || e.max == null || e.max === e.min) return 0; const p = e.step || 0.1, x = Math.max(e.min, Math.min(e.max, Math.round(v / p) * p)); if (Math.abs(x - (this.evAgora || 0)) < p * 0.9) return this.evAgora || 0; if (await this.por({ exposureMode: 'continuous', exposureCompensation: x }) || await this.por({ exposureCompensation: x })) this.evAgora = x; return this.evAgora || 0; }
  /** Foca no ponto (0..1 da imagem do vídeo, sem espelho). O Chrome lê o ponto na posição do sensor, que é deitado. */
  async focar(x, y) {
    const c = this.cap, em = this.v.videoHeight >= this.v.videoWidth, p = !em ? { x, y } : this.frontal ? { x: 1 - y, y: x } : { x: y, y: 1 - x }, a = {};
    if ('pointsOfInterest' in (navigator.mediaDevices.getSupportedConstraints?.() || {})) a.pointsOfInterest = [p]; if (c.focusMode?.includes('single-shot')) a.focusMode = 'single-shot'; if (!Object.keys(a).length) return false;
    const ok = await this.por(a); clearTimeout(this.tFoco); this.tFoco = setTimeout(() => { if (this.cap.focusMode?.includes('continuous')) this.por({ focusMode: 'continuous', pointsOfInterest: [] }); }, 4500); return ok;
  }
  /** O Chrome deixa escolher tempo e ISO neste celular? exposureTime vem em décimos de milésimo de segundo. Depois de duas recusas, não insiste mais. */
  get podeManual() { const c = this.cap; return (this.recusas || 0) < 2 && !this.flashou && !!c.exposureMode?.includes('manual') && c.exposureTime?.max >= 500 && c.iso?.max >= 800; }
  /** Tempo que o automático está usando, em ms, ou 0 se não dá para saber: o Chrome só atualiza esse número até o primeiro ajuste depois de abrir ou de fotografar. */
  async tempoAgora() { if (!this.contando) return 0; try { await prazo(this.ic.getPhotoSettings(), 700); } catch { return 0; } return (this.conf.exposureTime || 0) / 10; }
  /** Intervalo entre os quadros do vídeo, em ms (0 = não deu para medir). No escuro o automático estica a exposição até ele. */
  ritmo(n = 4) {
    const v = this.v; if (!v.requestVideoFrameCallback) return Promise.resolve(0);
    return prazo(new Promise(o => { let a = null, q = 0; const f = (agora, m) => { const t = m?.mediaTime ? m.mediaTime * 1000 : agora, k = m?.presentedFrames || ++q; if (!a) a = { t, k }; else if (k - a.k >= n) return o((t - a.t) / (k - a.k)); v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); }), 1500).catch(() => 0);
  }
  /** Exposição na mão: tempo em ms e ISO. Devolve o que foi pedido, ou null se o celular recusou. */
  async manual(ms, iso) {
    const c = this.cap, t = Math.max(c.exposureTime.min, Math.min(c.exposureTime.max, Math.round(ms * 10))), i = Math.round(Math.max(c.iso.min, Math.min(c.iso.max, iso))), tudo = { exposureMode: 'manual', exposureTime: t, iso: i }, p = x => prazo(this.por(x), 1500).catch(() => false);
    this.naMao = true; if (!await p(tudo) || this.conf.exposureMode === 'continuous') { await p({ exposureMode: 'manual' }); if (!await p(tudo)) return null; } return { ms: t / 10, iso: i }; // há celular que só aceita o tempo depois do modo
  }
  async automatica() { const e = this.evAgora || 0; this.naMao = false; return prazo(this.por({ exposureMode: 'continuous', ...(e ? { exposureCompensation: e } : {}) }), 1500).catch(() => false); }
  get temTocha() { return !!this.cap.torch; }
  async tocha(l) { if (this.temTocha) { await this.por({ torch: !!l }); this.acesa = !!l; } }

  /** Quadro do vídeo agora, no tamanho cheio do vídeo ou reduzido. */
  quadro(w, h) { return createImageBitmap(this.v, w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' } : undefined); }

  /** Foto no maior tamanho que o celular oferece. teto: lado máximo em pixels (no escuro, pixels agrupados captam mais luz). Devolve {blob, bitmap, origem}. Se o Chrome falhar, devolve o quadro do vídeo. */
  async foto({ flash = false, teto = Infinity } = {}) {
    const t0 = performance.now(), erros = [];
    if (this.ic && this.trilha?.readyState === 'live') {
      if (!this.pc) try { this.pc = await prazo(this.ic.getPhotoCapabilities(), 1500); } catch (e) { erros.push('cap: ' + e.message); }
      const op = {}, W = this.pc?.imageWidth?.max, H = this.pc?.imageHeight?.max; if (W && H) { const k = Math.min(1, teto / Math.max(W, H)); op.imageWidth = Math.round(W * k); op.imageHeight = Math.round(H * k); }
      const luz = this.pc?.fillLightMode || []; if (flash && luz.includes('flash')) op.fillLightMode = 'flash'; else if (luz.includes('off')) op.fillLightMode = 'off';
      for (const o of [op, op.fillLightMode ? { fillLightMode: op.fillLightMode } : {}]) {
        try { const blob = await prazo(this.ic.takePhoto(o), 7000), bitmap = await createImageBitmap(blob), exif = await dadosDaFoto(blob); if (Math.max(bitmap.width, bitmap.height) < 600) throw new Error('foto pequena'); this.contando = true; if (o.fillLightMode) this.flashou = o.fillLightMode === 'flash'; this.diario.foto = { exif, w: bitmap.width, h: bitmap.height, kb: Math.round(blob.size / 1024), ms: Math.round(performance.now() - t0), pediu: o, erros }; return { blob, bitmap, exif, origem: 'foto' }; }
        catch (e) { erros.push(e.name + ': ' + e.message); if (this.trilha?.readyState !== 'live') break; }
      }
    }
    const bitmap = await this.quadro(), blob = await paraJpeg(bitmap, 0.95); this.diario.foto = { w: bitmap.width, h: bitmap.height, video: true, ms: Math.round(performance.now() - t0), erros }; return { blob, bitmap, origem: 'video' };
  }
}

/** Tempo (ms) e ISO que a câmera gravou no arquivo, ou null. */
export async function dadosDaFoto(blob) {
  const v = new DataView(await blob.slice(0, 131072).arrayBuffer()); let p = 2; try {
    if (v.getUint16(0) !== 0xffd8) return null;
    for (; p < v.byteLength - 16; p += 2 + v.getUint16(p + 2)) {
      const m = v.getUint16(p); if (m < 0xffc0 || m === 0xffda) return null; if (m !== 0xffe1 || v.getUint32(p + 4) !== 0x45786966) continue;
      const b = p + 10, le = v.getUint16(b) === 0x4949, u2 = o => v.getUint16(b + o, le), u4 = o => v.getUint32(b + o, le), ifd = o => { const r = {}; for (let i = 0, n = u2(o); i < n; i++) r[u2(o + 2 + i * 12)] = o + 10 + i * 12; return r; }, a = ifd(u4(4)); if (!a[0x8769]) return null;
      const x = ifd(u4(a[0x8769])), t = x[0x829a] && u4(x[0x829a]); return { ms: t && u4(t + 4) ? +(u4(t) / u4(t + 4) * 1000).toFixed(1) : null, iso: x[0x8827] ? u2(x[0x8827]) : null };
    }
  } catch { /* arquivo sem etiqueta */ } return null;
}

export async function paraJpeg(b, q = 0.92, tipo = 'image/jpeg') {
  if (b instanceof HTMLCanvasElement) return new Promise((o, n) => b.toBlob(x => x ? o(x) : n(new Error('sem memória para gravar a foto')), tipo, q));
  const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d', { alpha: false }).drawImage(b, 0, 0); const r = await paraJpeg(c, q, tipo); c.width = c.height = 0; return r;
}

const MW = 30, MH = 30;
function cinza(img, rot, esp, corte, mw = MW, mh = MH) { const c = document.createElement('canvas'); c.width = mw; c.height = mh; const x = c.getContext('2d', { willReadFrequently: true }), w = img.width || img.videoWidth, h = img.height || img.videoHeight; x.imageSmoothingQuality = 'medium'; x.translate(mw / 2, mh / 2); if (esp) x.scale(-1, 1); x.rotate(rot * Math.PI / 2); const s = corte || { x: 0, y: 0, w: 1, h: 1 }; const dw = rot % 2 ? mh : mw, dh = rot % 2 ? mw : mh; x.drawImage(img, s.x * w, s.y * h, s.w * w, s.h * h, -dw / 2, -dh / 2, dw, dh); const d = x.getImageData(0, 0, mw, mh).data, g = new Float32Array(mw * mh); for (let i = 0; i < g.length; i++) g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; return g; }
const correl = (a, b) => { let ma = 0, mb = 0; for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i]; } ma /= a.length; mb /= a.length; let ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) { const u = a[i] - ma, v = b[i] - mb; ab += u * v; aa += u * u; bb += v * v; } return { r: ab / Math.sqrt(aa * bb + 1e-6), ma, mb }; };
/** Pedaço da imagem de proporção a que também aparece na de proporção b. As duas guardam o lado comprido do sensor; a mais estreita corta o curto. */
export const comum = (a, b) => { const la = Math.min(a, 1 / a), lb = Math.min(b, 1 / b), k = la > lb + 0.005 ? lb / la : 1; return a <= 1 ? { x: 0.5 - k / 2, y: 0, w: k, h: 1 } : { x: 0, y: 0.5 - k / 2, w: 1, h: k }; };
/** Compara a foto com o que se via no visor: descobre giro, espelho e diferença de claridade, sem confiar na etiqueta do arquivo. */
export function conferir(foto, visor) {
  const vw = visor.width || visor.videoWidth, vh = visor.height || visor.videoHeight, pv = vw / vh, ps = foto.width / foto.height, emV = vh >= vw, B = cinza(visor, 0, false, comum(pv, ps)); let m = null;
  for (let rot = 0; rot < 4; rot++) { const em = (rot % 2 ? foto.width : foto.height) >= (rot % 2 ? foto.height : foto.width); for (const esp of [false, true]) { const c = correl(cinza(foto, rot, esp, comum(ps, pv)), B), p = c.r - (em !== emV ? 0.25 : 0) - (rot ? 0.05 : 0) - (esp ? 0.06 : 0); if (!m || p > m.p) m = { p, rot, espelho: esp, r: c.r, claridade: (c.ma + 1) / (c.mb + 1) }; } }
  if (m.r < 0.45) { const em = foto.height >= foto.width; return { rot: em === emV ? 0 : 1, espelho: false, r: m.r, claridade: m.claridade, duvida: true }; } return m;
}
/** Pedaço da foto, já na posição do vídeo, que o visor mostrava. Em alguns celulares a estabilização recorta o vídeo e a foto enxerga mais que o visor. Devolve {x, y, w, h, r, igual} ou null. */
export function janela(foto, visor, conf) {
  const vw = visor.width || visor.videoWidth, vh = visor.height || visor.videoHeight, pv = vw / vh, pf = conf.rot % 2 ? foto.height / foto.width : foto.width / foto.height, F = comum(pf, pv), V = comum(pv, pf); if (Math.min(V.w, V.h) < 0.995) return null;
  const n = 56, W = pv < 1 ? Math.round(n * pv) : n, H = pv < 1 ? n : Math.round(n / pv), B = cinza(visor, 0, false, null, W, H), L = 80, aw = pf < 1 ? Math.round(L * pf) : L, ah = pf < 1 ? L : Math.round(L / pf), A = cinza(foto, conf.rot, conf.espelho, null, aw, ah), T = new Float32Array(W * H);
  const nota = (s, dx, dy) => { const w = F.w * s, h = F.h * s, x0 = F.x + (F.w - w) / 2 + dx, y0 = F.y + (F.h - h) / 2 + dy; for (let y = 0; y < H; y++) { const v = Math.max(0, Math.min(ah - 1.001, (y0 + (y + 0.5) / H * h) * ah - 0.5)), b = Math.floor(v), q = v - b; for (let x = 0; x < W; x++) { const u = Math.max(0, Math.min(aw - 1.001, (x0 + (x + 0.5) / W * w) * aw - 0.5)), a = Math.floor(u), p = u - a, i = b * aw + a; T[y * W + x] = (A[i] * (1 - p) + A[i + 1] * p) * (1 - q) + (A[i + aw] * (1 - p) + A[i + aw + 1] * p) * q; } } return correl(T, B).r; };
  const r0 = nota(1, 0, 0); let m = { r: r0, s: 1, dx: 0, dy: 0 }; const tenta = (s, dx, dy) => { const r = nota(s, dx, dy); if (r > m.r) m = { r, s, dx, dy }; };
  for (let s = 1.03; s > 0.7; s -= 0.03) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) tenta(s, i * 0.025, j * 0.025);
  for (const p of [0.012, 0.005]) { const c = m; for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) tenta(c.s + k * p, c.dx + i * p, c.dy + j * p); }
  if (m.r < r0 + 0.003 || m.r < 0.6) m = { r: r0, s: 1, dx: 0, dy: 0 }; const w = F.w * m.s, h = F.h * m.s; return { x: F.x + (F.w - w) / 2 + m.dx, y: F.y + (F.h - h) / 2 + m.dy, w, h, r: m.r, igual: m.s === 1 && !m.dx && !m.dy };
}
