/* Pilha de quadros: soma vários quadros do vídeo, já alinhados, para tirar o ruído da noite e do contraluz.
   Cada quadro é comparado com o primeiro; o que se mexeu fica de fora da soma, para não virar fantasma. */

const V = `#version 300 es
in vec2 p; out vec2 uv; uniform float vira; void main(){ uv = vec2(p.x*.5+.5, vira>0. ? .5-p.y*.5 : p.y*.5+.5); gl_Position = vec4(p,0.,1.); }`;
const CAB = `#version 300 es
precision highp float; in vec2 uv; out vec4 cor; const vec3 Y = vec3(.2126,.7152,.0722);
vec3 lin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 cod(vec3 c){ c = max(c, 0.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
`;
const F = {
  cinza: CAB + `uniform sampler2D t; uniform vec2 px; void main(){ float s = 0.; for(float y=0.; y<4.; y++) for(float x=0.; x<4.; x++) s += dot(texture(t, uv+((vec2(x,y)+.5)/4.-.5)*px).rgb, Y); s /= 16.; cor = vec4(s, s, s, 1.); }`,
  media: CAB + `uniform sampler2D t; uniform vec2 px; void main(){ vec3 s = vec3(0.); for(float y=0.; y<4.; y++) for(float x=0.; x<4.; x++) s += texture(t, uv+((vec2(x,y)+.5)/4.-.5)*px*1.5).rgb; cor = vec4(s/16., 1.); }`,
  // soma com peso: igual ao primeiro quadro entra inteiro, diferente fica de fora
  soma: CAB + `uniform sampler2D t, mt, mr; uniform vec3 a, b; uniform float primeiro, tol;
void main(){ vec2 q = vec2(dot(a, vec3(uv,1.)), dot(b, vec3(uv,1.))); vec3 c = texture(t, q).rgb; float w = 1.;
 if(primeiro<.5){ if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) w = 0.; else { vec3 m = texture(mt, q).rgb, r = texture(mr, uv).rgb; vec3 d = abs(m-r); float l = dot(r, Y); float t0 = tol*(1.+.5*(1.-smoothstep(0.,.35,l))); w = 1.-smoothstep(t0, t0*2.4, max(d.g, max(d.r, d.b)*.8)); } }
 cor = vec4(lin(c)*w, w); }`,
  fim: CAB + `uniform sampler2D t; uniform float ganho; uniform vec2 px; uniform float nit;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec4 s = texture(t, uv); vec3 c = s.rgb/max(s.a, 1e-3); if(nit>0.){ vec3 v = vec3(0.); for(int i=0;i<4;i++){ vec2 d = vec2(i<2?float(i*2-1):0., i<2?0.:float(i*2-5))*px; vec4 k = texture(t, uv+d); v += k.rgb/max(k.a,1e-3); } vec3 dt = c-v*.25; float lm = dot(c,Y)*.5+.004; c = max(c+clamp(dt*nit, -lm, lm), 0.); }
 c *= ganho; float m = max(c.r, max(c.g, c.b)); if(m>.8) c *= (.8+.2*(1.-exp(-(m-.8)/.2)))/m; cor = vec4(cod(c)+(h(gl_FragCoord.xy)-.5)/255., 1.); }`
};

export class Pilha {
  constructor() {
    this.tela = document.createElement('canvas'); const gl = this.gl = this.tela.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('placa sem meia precisão');
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.disable(gl.DITHER); this.P = {}; this.n = 0;
  }
  prog(n) { if (this.P[n]) return this.P[n]; const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F[n]]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(n + ': ' + gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return this.P[n] = p; }
  tex(w, h, meia, dados = null) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (w) gl.texImage2D(gl.TEXTURE_2D, 0, meia ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, meia ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, dados); return t; }
  alvo(w, h, meia) { const gl = this.gl, t = this.tex(w, h, meia), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  passa(n, d, us) {
    const gl = this.gl, p = this.prog(n); gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.f : null); gl.viewport(0, 0, d ? d.w : this.tela.width, d ? d.h : this.tela.height); let u = 0; const L = k => gl.getUniformLocation(p, k); gl.uniform1f(L('vira'), d ? 0 : 1);
    for (const [k, v] of Object.entries(us)) { const l = L(k); if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, u++); } else if (typeof v === 'number') gl.uniform1f(l, v); else gl['uniform' + v.length + 'fv'](l, v); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  zerar(w, h) {
    const gl = this.gl; if (this.w !== w || this.h !== h) { for (const a of [this.S, this.C, this.Ma, this.Mr]) if (a) { gl.deleteTexture(a.t); gl.deleteFramebuffer(a.f); } this.w = w; this.h = h; this.S = this.alvo(w, h, true); const e = 240 / Math.max(w, h); this.gw = Math.round(w * e); this.gh = Math.round(h * e); this.C = this.alvo(this.gw, this.gh, false); this.Ma = this.alvo(Math.round(w / 6), Math.round(h / 6), false); this.Mr = this.alvo(Math.round(w / 6), Math.round(h / 6), false); this.q ||= this.tex(); this.pronta = false; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.S.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.n = 0; this.ref = null; this.mov = []; this.piso = 1e9;
  }
  cinza() { const gl = this.gl, { gw, gh } = this; this.passa('cinza', this.C, { t: this.q, px: [1 / gw, 1 / gh] }); const d = new Uint8Array(gw * gh * 4); gl.readPixels(0, 0, gw, gh, gl.RGBA, gl.UNSIGNED_BYTE, d); const g = new Float32Array(gw * gh); for (let i = 0; i < g.length; i++) g[i] = d[i * 4]; return borrar(g, gw, gh); }

  /** Soma um quadro (vídeo, canvas ou ImageBitmap). Devolve quanto ele se deslocou, ou null se não deu para alinhar. */
  somar(img, w, h) {
    const gl = this.gl; if (!this.n && !this.ref) this.zerar(w, h); gl.bindTexture(gl.TEXTURE_2D, this.q); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); const g = this.cinza(); let m = [1, 0, 0, 0, 1, 0], sobra = 0;
    this.passa('media', this.n ? this.Ma : this.Mr, { t: this.q, px: [6 / w, 6 / h] });
    if (this.n) { const r = alinhar(this.ref, g, this.gw, this.gh, this.mov.at(-1)); if (!r) return null; m = r.m; sobra = r.sobra; this.mov.push(r.d); this.piso = Math.min(this.piso, sobra); } else { this.ref = g; let v = 0; for (let i = 1; i < g.length; i++) v += Math.abs(g[i] - g[i - 1]); this.ruido = v / g.length; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.passa('soma', this.S, { t: this.q, mt: this.Ma.t, mr: this.Mr.t, a: m.slice(0, 3), b: m.slice(3), primeiro: this.n ? 0 : 1, tol: Math.max(0.018, Math.min(0.055, Math.sqrt(this.piso) / 255 * 2.6 + 0.01)) }); gl.disable(gl.BLEND); this.n++; return { d: this.mov.at(-1) || [0, 0], sobra };
  }
  /** Fecha a soma e devolve um canvas com o resultado. ganho clareia sem criar ruído, porque a soma tem mais precisão que um quadro. */
  fechar({ ganho = 1, nitidez = 0.5 } = {}) { const t = this.tela; t.width = this.w; t.height = this.h; this.passa('fim', null, { t: this.S.t, ganho, px: [1 / this.w, 1 / this.h], nit: this.n > 3 ? nitidez : 0 }); return t; }
  /** Claridade média da soma (0..1 linear), para decidir o ganho. */
  claridade() { const g = this.ref; let s = 0; for (const x of g) { const c = x / 255; s += c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; } return s / g.length; }
}

function borrar(g, w, h) { const a = new Float32Array(g.length), b = new Float32Array(g.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; a[i] = (g[i] * 2 + g[x ? i - 1 : i] + g[x < w - 1 ? i + 1 : i]) / 4; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; b[i] = (a[i] * 2 + a[y ? i - w : i] + a[y < h - 1 ? i + w : i]) / 4; } return b; }
function metade(g, w, h) { const W = w >> 1, H = h >> 1, o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * 2 * w + x * 2; o[y * W + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1]) / 4; } return [o, W, H]; }

/** Diferença média entre um pedaço de A e o mesmo pedaço de B deslocado. Diferença grande conta com teto: assim quem passa andando não puxa o alinhamento. */
function dif(A, B, w, h, x0, y0, x1, y1, dx, dy, p) {
  let s = 0, n = 0; const xa = Math.max(x0, -dx), xb = Math.min(x1, w - dx), ya = Math.max(y0, -dy), yb = Math.min(y1, h - dy); if ((xb - xa) * (yb - ya) < (x1 - x0) * (y1 - y0) * 0.45) return 1e9;
  for (let y = ya; y < yb; y += p) { const i = y * w, j = (y + dy) * w + dx; for (let x = xa; x < xb; x += p) { const d = A[i + x] - B[j + x], q = d * d; s += q < 196 ? q : 196; n++; } } return s / n;
}
function busca(A, B, w, h, c, dx, dy, r, p) { let m = 1e18, bx = dx, by = dy; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const s = dif(A, B, w, h, ...c, dx + u, dy + v, p); if (s < m) { m = s; bx = dx + u; by = dy + v; } } return [bx, by, m]; }
/** Acha para onde a imagem foi: pirâmide para o deslocamento geral, depois ladrilhos para giro e ajuste fino. */
export function alinhar(A, B, w, h, antes = [0, 0]) {
  const [A1, w1, h1] = metade(A, w, h), [B1] = metade(B, w, h), [A2, w2, h2] = metade(A1, w1, h1), [B2] = metade(B1, w1, h1), px = antes[0] * w2, py = antes[1] * h2;
  // mão treme pouco de um quadro para o outro: na dúvida (cena escura e lisa), vence o deslocamento mais perto do anterior
  let m = 1e18, soma = 0, n = 0, x = 0, y = 0; const c2 = [0, 0, w2, h2], r = 7, cx = Math.round(px), cy = Math.round(py), custos = [];
  for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const s = dif(A2, B2, w2, h2, ...c2, cx + u, cy + v, 1); if (s < 1e8) { custos.push([s, cx + u, cy + v]); soma += s; n++; } }
  const med = soma / (n || 1); for (const [s, a, b] of custos) { const k = s + med * 0.0035 * ((a - px) ** 2 + (b - py) ** 2); if (k < m) { m = k; x = a; y = b; } }
  [x, y] = busca(A1, B1, w1, h1, [0, 0, w1, h1], x * 2, y * 2, 2, 2); const [gx, gy, base] = busca(A, B, w, h, [0, 0, w, h], x * 2, y * 2, 2, 3);
  if (base > 120) return null;
  const P = [], nx = w > h ? 5 : 4, ny = w > h ? 4 : 5;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [Math.round(i * w / nx), Math.round(j * h / ny), Math.round((i + 1) * w / nx), Math.round((j + 1) * h / ny)]; let vx = 0, vy = 0; // textura do ladrilho: sem ela não dá para medir
    for (let b = c[1] + 1; b < c[3] - 1; b += 2) for (let a = c[0] + 1; a < c[2] - 1; a += 2) { const k = b * w + a; vx += (A[k + 1] - A[k - 1]) ** 2; vy += (A[k + w] - A[k - w]) ** 2; } const q = (c[2] - c[0]) * (c[3] - c[1]) / 4; vx /= q; vy /= q; if (Math.min(vx, vy) < 1.2) continue;
    const [bx, by, m] = busca(A, B, w, h, c, gx, gy, 2, 1); if (Math.abs(bx - gx) === 2 && Math.abs(by - gy) === 2) continue;
    const sub = (e, d) => { const den = e - 2 * m + d; return den > 1e-6 ? Math.max(-0.5, Math.min(0.5, 0.5 * (e - d) / den)) : 0; };
    P.push([(c[0] + c[2]) / 2, (c[1] + c[3]) / 2, bx + sub(dif(A, B, w, h, ...c, bx - 1, by, 1), dif(A, B, w, h, ...c, bx + 1, by, 1)), by + sub(dif(A, B, w, h, ...c, bx, by - 1, 1), dif(A, B, w, h, ...c, bx, by + 1, 1)), Math.min(vx, vy, 60)]);
  }
  let t = [0, 1, gx, gy]; // [giro, escala, dx, dy] em pixels da miniatura
  for (let volta = 0; volta < 3 && P.length >= 4; volta++) {
    let sw = 0, ux = 0, uy = 0, vx = 0, vy = 0; const L = P.map(p => { let k = p[4]; if (volta) { const [px, py] = leva(t, p[0], p[1], w, h), e = Math.hypot(px - p[0] - p[2], py - p[1] - p[3]); k *= e > 0.9 ? 0 : 1 - (e / 0.9) ** 2; } sw += k; ux += k * p[0]; uy += k * p[1]; vx += k * (p[0] + p[2]); vy += k * (p[1] + p[3]); return [...p, k]; });
    if (sw < 1e-3) break; ux /= sw; uy /= sw; vx /= sw; vy /= sw; let a = 0, b = 0, d = 0; for (const p of L) { const X = p[0] - ux, Yy = p[1] - uy, U = p[0] + p[2] - vx, W = p[1] + p[3] - vy; a += p[5] * (X * U + Yy * W); b += p[5] * (X * W - Yy * U); d += p[5] * (X * X + Yy * Yy); }
    const ang = Math.atan2(b, a), esc = Math.max(0.97, Math.min(1.03, Math.hypot(a, b) / d)), c = Math.cos(ang) * esc, s = Math.sin(ang) * esc; if (Math.abs(ang) > 0.12) break;
    t = [ang, esc, vx - (c * (ux - w / 2) - s * (uy - h / 2)) - w / 2, vy - (s * (ux - w / 2) + c * (uy - h / 2)) - h / 2];
  }
  const c = Math.cos(t[0]) * t[1], s = Math.sin(t[0]) * t[1]; // de 0..1 da referência para 0..1 do quadro novo
  return { m: [c, -s * h / w, (-c * w / 2 + s * h / 2 + w / 2 + t[2]) / w, s * w / h, c, (-s * w / 2 - c * h / 2 + h / 2 + t[3]) / h], d: [t[2] / w, t[3] / h], giro: t[0], sobra: base };
}
const leva = (t, x, y, w, h) => { const c = Math.cos(t[0]) * t[1], s = Math.sin(t[0]) * t[1], a = x - w / 2, b = y - h / 2; return [c * a - s * b + w / 2 + t[2], s * a + c * b + h / 2 + t[3]]; };
