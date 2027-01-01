/* A revelação: aplica recorte, luz, lente e filme na placa de vídeo (WebGL2).
   O mesmo código desenha o visor ao vivo e a foto final. Coordenadas com y para baixo. */
import { tabela, TAB, K_LOG, LOG_MAX } from './filmes.js';

const V = `#version 300 es
in vec2 p; out vec2 uv; uniform float vira; void main(){ uv = vec2(p.x*.5+.5, vira>0. ? .5-p.y*.5 : p.y*.5+.5); gl_Position = vec4(p,0.,1.); }`;
const CAB = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler3D; in vec2 uv; out vec4 cor; const vec3 Y = vec3(.2126,.7152,.0722);
vec3 lin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 cod(vec3 c){ c = max(c, 0.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
`;
const FONTE = `uniform sampler2D src; uniform mat3 M; uniform float gama;
vec2 mapa(vec2 p){ vec3 q = M*vec3(p,1.); return q.xy/q.z; }
vec3 pega(vec2 p){ vec3 c = texture(src, mapa(p)).rgb; return gama>0. ? lin(c) : c; }
`;
// foto parada: quatro amostras por pixel, num tamanho acima do necessário, e depois um realce do contorno
const FINO = `uniform vec2 pxs; uniform float afia;
vec3 fino(vec2 p){ if(pxs.x<=0.) return pega(p); return .25*(texture(src, mapa(p+vec2(.125,.375)*pxs), -.9).rgb+texture(src, mapa(p+vec2(-.375,.125)*pxs), -.9).rgb+texture(src, mapa(p+vec2(.375,-.125)*pxs), -.9).rgb+texture(src, mapa(p+vec2(-.125,-.375)*pxs), -.9).rgb); }
vec3 realce(vec3 c, vec2 p){ vec3 d = c-.5*(texture(src, mapa(p), 1.).rgb+texture(src, mapa(p), 1.8).rgb); float l = dot(c, Y)*.3+.002; return max(c+clamp(d*afia, -l, l), 0.); }
`;
const F = {
  // miniatura linear do recorte: base para luz, halo, névoa e desfoque
  mini: CAB + FONTE + `uniform vec2 px; uniform float taps;
void main(){ vec3 s = vec3(0.); float n = max(1., taps); for(float y=0.; y<n; y++) for(float x=0.; x<n; x++) s += min(pega(uv + ((vec2(x,y)+.5)/n-.5)*px), vec3(8.)); cor = vec4(s/(n*n), 1.); }`,
  brilho: CAB + `uniform sampler2D t; uniform vec3 ex; uniform vec3 pr; uniform float lim0;
void main(){ vec3 c = max(texture(t, uv).rgb-pr, 0.)*ex; float l = max(c.r, max(c.g, c.b)); float k = max(0., l-lim0)/(l+1e-4); cor = vec4(c*k*(1.+smoothstep(.85,1.05,l)*2.), 1.); }`,
  borra: CAB + `uniform sampler2D t; uniform vec2 d;
void main(){ vec4 s = texture(t, uv)*.1964; s += (texture(t, uv+d*1.4118)+texture(t, uv-d*1.4118))*.2969; s += (texture(t, uv+d*3.2941)+texture(t, uv-d*3.2941))*.0945; s += (texture(t, uv+d*5.1765)+texture(t, uv-d*5.1765))*.0104; cor = s; }`,
  caixa: CAB + `uniform sampler2D t; uniform vec2 d; void main(){ vec4 s = vec4(0.); for(float i=-4.; i<=4.; i++) s += texture(t, uv+d*i); cor = s/9.; }`,
  risco: CAB + `uniform sampler2D t; uniform vec2 d; uniform float q; void main(){ vec4 s = vec4(0.); float w = 0.; for(float i=0.; i<6.; i++){ float k = pow(q, i); s += (texture(t, uv+d*i)+texture(t, uv-d*i))*k*.5; w += k; } cor = s/w; }`,
  pontos: CAB + `uniform sampler2D t, m; void main(){ cor = vec4(max(texture(t, uv).rgb-texture(m, uv).rgb*1.35, 0.), 1.); }`, // só lâmpada e reflexo pequeno, não o céu inteiro
  soma: CAB + `uniform sampler2D t; uniform float k; void main(){ cor = texture(t, uv)*k; }`,
  // filtro guiado: separa claridade geral de detalhe sem criar auréola
  g1: CAB + `uniform sampler2D t; uniform vec3 ex, pr; void main(){ float l = log2(dot(max(texture(t, uv).rgb-pr, 0.)*ex, Y)+.0004); cor = vec4(l, l*l, 0., 1.); }`,
  g2: CAB + `uniform sampler2D t; uniform float eps; void main(){ vec4 s = texture(t, uv); float v = max(0., s.y-s.x*s.x), a = v/(v+eps); cor = vec4(a, s.x*(1.-a), 0., 1.); }`,
  // recorte da pessoa: a cor da foto, já sem ruído, e o recorte do modelo no alfa. Depois cada ponto da borda vai para o lado dos vizinhos de cor parecida
  guia: CAB + FONTE + `uniform sampler2D k; uniform vec2 px; uniform vec4 reg; void main(){ vec3 s = vec3(0.); for(float y=0.; y<3.; y++) for(float x=0.; x<3.; x++) s += min(pega(uv+((vec2(x,y)+.5)/3.-.5)*px*1.4), vec3(1.)); cor = vec4(cod(s/9.), texture(k, reg.xy+mapa(uv)*reg.zw).r); }`,
  apura: CAB + `uniform sampler2D t; uniform vec2 px; uniform float raio;
void main(){ vec4 c = texture(t, uv); float s = 0., w = 0., a0 = 1., a1 = 0., z = .03+.07*dot(c.rgb, vec3(.33)); z = 1./(z*z);
 for(int i=0;i<48;i++){ float a = float(i)*2.39996323, q = sqrt((float(i)+.5)/48.); vec4 g = texture(t, uv+vec2(cos(a),sin(a))*q*raio*px); vec3 d = g.rgb-c.rgb; float f = abs(g.a-.5)*2., k = exp(-dot(d,d)*z)*(f*f+.03)*(1.-.6*q); s += g.a*k; w += k; a0 = min(a0, g.a); a1 = max(a1, g.a); }
 cor = vec4(c.rgb, a1-a0<.1 ? c.a : (s+c.a*.06)/(w+.06)); }`,
  // fundo desfocado: disco de amostras que ignora a pessoa
  fundo: CAB + FONTE + `uniform sampler2D k; uniform vec2 asp; uniform float raio, pe, lod;
float masc(vec2 p){ return smoothstep(.06, .94, texture(k, p).a); }
void main(){ float r = raio; if(pe<.97) r *= mix(.12, 1., clamp(abs(pe-uv.y)/.32, 0., 1.)); vec3 s = vec3(0.); float w = 0.;
 for(float i=0.; i<56.; i++){ float a = i*2.39996323, q = sqrt((i+.5)/56.)*r; vec2 p = uv+vec2(cos(a),sin(a))*q*asp; vec2 pp = clamp(p, vec2(0.), vec2(1.)); vec3 c = textureLod(src, mapa(pp), lod).rgb; if(gama>0.) c = lin(c); float m = masc(pp); float e = (1.-smoothstep(.08,.6,m))*(1.+4.*smoothstep(.55,1.,max(c.r,max(c.g,c.b))))+.0008; s += c*e; w += e; }
 cor = vec4(s/w, 1.); }`,
  final: CAB + FONTE + FINO + `uniform sampler2D gr, tA, tH, tN, tE, tG, tK, tD; uniform sampler3D lut;
uniform vec3 ex, pr, graoU; uniform vec2 asp, desl; uniform float forca, sombras, realces, clareza, halo, nevoa, estrela, anam, vinheta, ca, plast, desfoca, comG, sat, contr, pele, vaz, vazL, luzes, seco;
uniform vec4 janela;
float r2(vec2 p){ vec2 d = (p-.5)/asp; return dot(d,d)/(.25/asp.x/asp.x+.25/asp.y/asp.y); }
void main(){
 vec2 q = uv, qj = luzes>0. ? (uv-janela.xy)/janela.zw : uv; float r = r2(clamp(qj, 0., 1.)); vec3 c;
 if(ca>0.){ vec2 d = (q-.5)*r*ca; c = vec3(fino(q+d).r, fino(q).g, fino(q-d).b); } else c = fino(q);
 if(afia>0.) c = realce(c, q);
 if(plast>0.){ float b = smoothstep(.28,1.,r)*plast; if(b>0.){ vec2 d = (q-.5)*b*.05, t = vec2(-d.y,d.x)*.7; vec3 s = c; for(float i=1.; i<=5.; i++){ float k = i/5.; s += pega(q-d*k)+pega(q+d*k*.6)+pega(q+t*k)+pega(q-t*k); } c = s/21.; } }
 if(desfoca>0.)c = mix(texture(tD, q).rgb, c, smoothstep(.06, .94, texture(tK, q).a));
 c = max(c-pr, 0.)*ex;
 float l = log2(dot(c,Y)+.0004);
 if(comG>0.){ vec2 ab = texture(tG, q).xy; float base = ab.x*l+ab.y; float alvo = base+sombras*min(2.6, max(0., -2.3-base))*smoothstep(-11.2,-7.5,base)-realces*max(0., base+1.25); c *= exp2(alvo+(l-base)*(1.+clareza)-l); }
 if(nevoa>0.){ vec3 n = max(texture(tN, q).rgb-pr, 0.)*ex; c += max(n-c, 0.)*nevoa*.5+n*n*nevoa*.12; }
 if(halo>0.) c += texture(tH, q).rgb*vec3(1.,.27,.06)*halo;
 if(estrela>0.) c += texture(tE, q).rgb*mix(vec3(1.,.95,.88), vec3(.28,.5,1.15), anam)*estrela;
 c *= exp2(-vinheta*r*(.7+r)*1.15);
 float y0 = dot(c,Y); c = max(vec3(0.), mix(vec3(y0), c, sat)); if(contr!=0.){ float k = pow(max(y0,1e-5)/.18, contr*.45); c *= k; }
 vec3 e = log2(1.+c*${K_LOG.toFixed(1)})/${LOG_MAX.toFixed(6)};
 vec3 f = texture(lut, clamp(e,0.,1.)*${((TAB - 1) / TAB).toFixed(7)}+${(0.5 / TAB).toFixed(7)}).rgb;
 if(forca<1.){ vec3 s = cod(c); s = mix(s, 1.-exp(-(s-.8)/.2)*.2, step(.8, s)); f = mix(s, f, forca); }
 if(vaz>0.){ vec2 v = clamp(qj, 0., 1.); float b = vazL<.5 ? v.x : vazL<1.5 ? 1.-v.x : 1.-v.y; float a = vazL<1.5 ? v.y : v.x; float o = .16+.10*sin(a*5.1+desl.x*9.)+.06*sin(a*13.+desl.y*7.); float k = exp(-pow(max(0.,b)/max(.03,o), 1.6))*vaz; vec3 lk = mix(vec3(1.,.72,.3), vec3(.95,.22,.08), smoothstep(0.,o*1.2,b)); f = 1.-(1.-f)*(1.-lk*k); }
 if(graoU.x>0.){ vec2 gp = q/asp*min(asp.x,asp.y); vec3 n1 = texture(gr, gp*graoU.y+desl).rgb-.5, n2 = texture(gr, gp.yx*graoU.y*.617+desl.yx+.37).rgb-.5; vec3 n = (n1+n2*.75)*2.6; float L = dot(f,Y); float a = graoU.x*mix(.5,1.,smoothstep(0.,.22,L))*mix(1.,.28,smoothstep(.5,1.,L)); f += mix(vec3(n.r), n, graoU.z)*a; }
 if(luzes>0.){ if(qj.x<0.||qj.y<0.||qj.x>1.||qj.y>1.) f = mix(f, vec3(dot(f,Y))*.75+f*.25, luzes)*mix(1., .38, luzes); vec2 m = mapa(q); if(m.x<0.||m.y<0.||m.x>1.||m.y>1.) f = vec3(.067,.047,.086); }
 f += (texture(gr, gl_FragCoord.xy/256.).b-.5)/200.;
 cor = vec4(clamp(f,0.,1.), 1.);
}`
};

/** Ruído com o tamanho de um grão de filme: três canais independentes, média 0,5. */
function fazerGrao(n = 256) {
  let s = 1234567; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const d = new Uint8Array(n * n * 4);
  for (let c = 0; c < 4; c++) {
    const a = new Float32Array(n * n), b = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd() + rnd() + rnd() + rnd() - 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + n - 1) % n, v = (x + 1) % n, o = ((y + n - 1) % n) * n, p = ((y + 1) % n) * n, i = y * n; b[i + x] = a[i + x] * 0.5 + (a[i + u] + a[i + v] + a[o + x] + a[p + x]) * 0.19 + (a[o + u] + a[o + v] + a[p + u] + a[p + v]) * 0.07; }
    let e = 0; for (const x of b) e += x * x; e = Math.sqrt(e / b.length); for (let i = 0; i < b.length; i++) d[i * 4 + c] = Math.max(0, Math.min(255, 128 + b[i] / e * 40)); // desvio ~0,157
  }
  return d;
}
let graoPronto = null;

export const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** Produto de matrizes 3x3 por linhas. */
export const mul = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
export const aplica = (m, x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };

/** Leva a posição na foto pronta para a posição no arquivo de origem.
    q: recorte na imagem em pé · rot: quartos de volta da origem · espelho · giro: quanto o celular estava tombado, em graus (+ horário) · queda: quanto apontava para cima, em graus · tanV/tanH: abertura da lente (imagem em pé) */
export function matriz({ q = { x: 0, y: 0, w: 1, h: 1 }, rot = 0, espelho = false, giro = 0, queda = 0, tanV = 0.641, tanH = 0.481 }) {
  const corte = [q.w, 0, q.x, 0, q.h, q.y, 0, 0, 1]; let m = corte;
  if (giro || queda) {
    const K = [2 * tanH, 0, -tanH, 0, 2 * tanV, -tanV, 0, 0, 1], Ki = [0.5 / tanH, 0, 0.5, 0, 0.5 / tanV, 0.5, 0, 0, 1]; // imagem <-> raios
    const g = -giro * Math.PI / 180, c = Math.cos(g), s = Math.sin(g), R1 = [c, -s, 0, s, c, 0, 0, 0, 1];
    const a = -queda * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), R2 = [1, 0, 0, 0, ca, -sa, 0, sa, ca];
    m = mul(Ki, mul(R1, mul(R2, mul(K, corte))));
  }
  if (espelho) m = mul([-1, 0, 1, 0, 1, 0, 0, 0, 1], m);
  const r = ((rot % 4) + 4) % 4; // origem deitada: rot = quartos de volta (horário) para ficar em pé
  if (r === 1) m = mul([0, 1, 0, -1, 0, 1, 0, 0, 1], m); else if (r === 2) m = mul([-1, 0, 1, 0, -1, 1, 0, 0, 1], m); else if (r === 3) m = mul([0, -1, 1, 1, 0, 0, 0, 0, 1], m);
  return m;
}
/** Encolhe e desloca o recorte até que os quatro cantos caiam dentro da imagem, já endireitada. */
export function encaixar(op) {
  let q = { ...op.q }; const p = { ...op, rot: 0, espelho: false }; if (op.queda) q.y -= Math.tan(op.queda * Math.PI / 180) / (2 * (op.tanV ?? 0.641)); // a câmera de nível olha para o horizonte; o recorte sobe junto
  for (let i = 0; i < 80; i++) {
    const m = matriz({ ...p, q }); let ex = 0, dx = 0, dy = 0;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const [x, y] = aplica(m, u, v); const a = Math.max(-x, 0) - Math.max(x - 1, 0), b = Math.max(-y, 0) - Math.max(y - 1, 0); if (Math.abs(a) > Math.abs(dx)) dx = a; if (Math.abs(b) > Math.abs(dy)) dy = b; ex = Math.max(ex, Math.abs(a), Math.abs(b)); }
    if (ex < 0.0008) break;
    const k = i < 24 ? 0.997 : 0.985; q = { x: q.x + dx * 0.7 + q.w * (1 - k) / 2, y: q.y + dy * 0.7 + q.h * (1 - k) / 2, w: q.w * k, h: q.h * k };
  }
  return q;
}

export class Revelador {
  constructor(tela) {
    this.tela = tela; const gl = this.gl = tela.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('sem WebGL2');
    this.perdido = false; tela.addEventListener?.('webglcontextlost', e => { e.preventDefault(); this.perdido = true; }); tela.addEventListener?.('webglcontextrestored', () => { this.montar(); this.perdido = false; this.aoVoltar?.(); });
    this.montar();
  }
  montar() {
    const gl = this.gl; this.fx = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.max = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)); this.P = {}; this.T = {}; this.L = new Map(); this.chave = {};
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DITHER); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.src = this.textura(gl.LINEAR); this.lutT = null;
    graoPronto ||= fazerGrao(); this.gr = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.gr); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, graoPronto); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.nada = this.textura(gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  }
  textura(f) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  prog(n) {
    if (this.P[n]) return this.P[n]; const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F[n]]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(n + ': ' + gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(n + ': ' + gl.getProgramInfoLog(p));
    const u = {}, q = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < q; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return this.P[n] = { p, u };
  }
  /** Tela de trabalho em meia precisão, reaproveitada pelo nome. */
  alvo(n, w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); const gl = this.gl, a = this.T[n]; if (a && a.w === w && a.h === h) return a;
    if (a) { gl.deleteTexture(a.t); gl.deleteFramebuffer(a.f); }
    const t = this.textura(gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return this.T[n] = { t, f, w, h };
  }
  passa(n, alvo, us, soma) {
    const gl = this.gl, { p, u } = this.prog(n); gl.bindFramebuffer(gl.FRAMEBUFFER, alvo ? alvo.f : null); const w = alvo ? alvo.w : this.tela.width, h = alvo ? alvo.h : this.tela.height; gl.viewport(0, 0, w, h); gl.useProgram(p); let un = 0;
    for (const k in u) {
      const [l, t] = u[k]; let v = k === 'vira' ? (alvo ? 0 : 1) : us[k];
      if (t === gl.SAMPLER_2D || t === gl.SAMPLER_3D) { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(t === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, v || this.nada); gl.uniform1i(l, un++); continue; }
      v ??= 0; if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v || [0, 0]); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v || [0, 0, 0]); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v || [0, 0, 1, 1]); else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, true, v);
    }
    if (soma) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } gl.drawArrays(gl.TRIANGLES, 0, 3); if (soma) gl.disable(gl.BLEND);
  }
  /** Imagem de origem. viva = quadro de vídeo (rápido); senão, foto parada com pirâmide de tamanhos. */
  fonte(img, w, h, viva = false) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.src); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, viva ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
    if (viva) { if (this.sw === w && this.sh === h && this.viva) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); } }
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    this.sw = w; this.sh = h; this.viva = viva; this.reg = null; this.versao = (this.versao || 0) + 1; if (!viva) this.comMascara = false;
  }
  /** Matriz para o pedaço do original que está na placa. */
  naRegiao(M) { const g = this.reg; return g ? mul([1 / g[2], 0, -g[0] / g[2], 0, 1 / g[3], -g[1] / g[3], 0, 0, 1], M) : M; }
  /** Máscara da pessoa no quadro inteiro da origem (0..1). */
  mascara(m) {
    const gl = this.gl; if (!m) { this.comMascara = false; return; } this.mk ||= this.textura(gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, this.mk);
    let d = m.a; if (!(d instanceof Uint8Array)) { d = new Uint8Array(m.w * m.h); for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, m.a[i] * 255)); } gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, m.w, m.h, 0, gl.RED, gl.UNSIGNED_BYTE, d); this.comMascara = true; this.versao++;
  }
  tabelaDe(f) {
    let t = this.L.get(f.id); if (t) { this.L.delete(f.id); this.L.set(f.id, t); return t; } const gl = this.gl; t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, TAB, TAB, TAB, 0, gl.RGBA, gl.FLOAT, tabela(f)); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    this.L.set(f.id, t); if (this.L.size > 32) { const [k, v] = this.L.entries().next().value; gl.deleteTexture(v); this.L.delete(k); } return t;
  }
  desfoca(a, b, voltas, passo = 1) { for (let i = 0; i < voltas; i++) { this.passa('borra', b, { t: a.t, d: [passo / a.w, 0] }); this.passa('borra', a, { t: b.t, d: [0, passo / a.h] }); } }

  /** Desenha a foto na tela.
      op: {W, H, M, filme, forca, aj:{ev,wb,preto,sombras,realces,clareza,sat,contraste}, lente:{vinheta,ca,nevoa,estrela,anam,plastica}, fundo:{forca,pe}, grao, semente, vaza:{forca,lado}, janela, luzes} */
  desenhar(op) {
    if (this.perdido) return; const gl = this.gl, { W, H, filme: f, aj = {}, lente: le = {} } = op, M = this.naRegiao(op.M || I3), tela = this.tela;
    if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; } if (!this.viva && (gl.drawingBufferWidth !== W || gl.drawingBufferHeight !== H)) throw new Error('a foto não coube na placa de vídeo');
    const J = op.janela, ar = J ? W * J.w / (H * J.h) : W / H, aq = W / H; // no visor, a foto é só a janela
    const e = 2 ** (aj.ev || 0), ex = (aj.wb || [1, 1, 1]).map(x => x * e * (aj.ganho || 1)), pr = [aj.preto || 0, aj.preto || 0, aj.preto || 0], gama = this.viva ? 1 : 0, base = { src: this.src, M, gama };
    const maior = this.viva ? 256 : 480, aw = aq > 1 ? maior : maior * aq, ah = aq > 1 ? maior / aq : maior, halo = (f.halo || 0) * (op.forca ?? 1) + (le.halo || 0);
    const us = { ...base, gr: this.gr, lut: this.tabelaDe(f), ex, pr, asp: [ar > 1 ? 1 / ar : 1, ar > 1 ? 1 : ar], forca: op.forca ?? 1, sat: aj.sat ?? 1, contr: aj.contraste || 0, ca: le.ca || 0, plast: le.plastica || 0, vinheta: (le.vinheta || 0) + (f.vinheta || 0) * (op.forca ?? 1), janela: J ? [J.x, J.y, J.w, J.h] : null, luzes: J ? op.luzes ?? 1 : 0, pxs: this.viva ? null : [1 / W, 1 / H], afia: this.viva ? 0 : op.afia || 0 };
    if (this.fx) {
      const A = this.alvo('A', aw, ah), quer = JSON.stringify([this.versao, M, aw, ah, W, H]);
      if (this.viva || this.chave.A !== quer) { const k = Math.max(1, Math.min(4, Math.round(Math.hypot(M[0], M[1]) * (this.sw || 1) / aw / 2))); this.passa('mini', A, { ...base, px: [1 / A.w, 1 / A.h], taps: this.viva ? k : 2 }); this.chave.A = quer; this.chave.K = null; }
      us.tA = A.t;
      if (aj.sombras || aj.realces || aj.clareza) {
        const gw = A.w / 2, gh = A.h / 2, G = this.alvo('G', gw, gh), g = this.alvo('g', gw, gh), d = [1 / G.w, 1 / G.h];
        this.passa('g1', G, { t: A.t, ex, pr }); this.passa('caixa', g, { t: G.t, d: [d[0], 0] }); this.passa('caixa', G, { t: g.t, d: [0, d[1]] }); this.passa('g2', g, { t: G.t, eps: 0.35 }); this.passa('caixa', G, { t: g.t, d: [d[0], 0] }); this.passa('caixa', g, { t: G.t, d: [0, d[1]] });
        Object.assign(us, { tG: g.t, comG: 1, sombras: aj.sombras || 0, realces: aj.realces || 0, clareza: aj.clareza || 0 });
      }
      if (halo > 0 || le.estrela) {
        const B = this.alvo('B', A.w / 2, A.h / 2), b = this.alvo('b', A.w / 2, A.h / 2); this.passa('brilho', B, { t: A.t, ex, pr, lim0: 0.62 });
        if (le.estrela) {
          const Z = this.alvo('Z', A.w / 2, A.h / 2), z = this.alvo('z', A.w / 2, A.h / 2); this.passa('soma', Z, { t: B.t, k: 1 }); this.desfoca(Z, z, 3, 1.6); this.passa('pontos', z, { t: B.t, m: Z.t });
          const S = this.alvo('S', A.w / 2, A.h / 2), s = this.alvo('s', A.w / 2, A.h / 2), O = this.alvo('O', A.w / 2, A.h / 2); gl.bindFramebuffer(gl.FRAMEBUFFER, O.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); const an = le.anam ? [0] : [0.26, 0.26 + Math.PI / 3, 0.26 + 2 * Math.PI / 3];
          for (const a of an) { const dx = Math.cos(a) / S.w, dy = Math.sin(a) / S.h * (S.h / S.w) * (S.w / S.h), l = (le.anam ? 1.7 : 1) * S.h / 240; this.passa('risco', S, { t: z.t, d: [dx * l, dy * l], q: 0.9 }); this.passa('risco', s, { t: S.t, d: [dx * 5 * l, dy * 5 * l], q: 0.8 }); if (le.anam) { this.passa('risco', S, { t: s.t, d: [dx * 16 * l, dy * 16 * l], q: 0.8 }); this.passa('soma', O, { t: S.t, k: 1 }, true); } else this.passa('soma', O, { t: s.t, k: 1 }, true); }
          Object.assign(us, { tE: O.t, estrela: le.estrela * (le.anam ? 5 : 4.5), anam: le.anam ? 1 : 0 });
        }
        if (halo > 0) { this.desfoca(B, b, 2, 1); Object.assign(us, { tH: B.t, halo: halo * 0.85 }); }
      }
      if (le.nevoa) { const N = this.alvo('N', A.w / 4, A.h / 4), n = this.alvo('n', A.w / 4, A.h / 4); this.passa('soma', N, { t: A.t, k: 1 }); this.desfoca(N, n, 3, 1); Object.assign(us, { tN: N.t, nevoa: le.nevoa }); }
      if (op.fundo?.forca && this.comMascara) {
        const L = Math.min(1024, Math.max(W, H)), kw = aq > 1 ? L : L * aq, kh = aq > 1 ? L / aq : L, K = this.alvo('K', kw, kh), k = this.alvo('k', kw, kh), D = this.alvo('D', ar > 1 ? Math.min(1100, W) : Math.min(1100, H) * ar, ar > 1 ? Math.min(1100, W) / ar : Math.min(1100, H)), px = [1 / K.w, 1 / K.h], chK = this.chave.A + JSON.stringify(op.fundo);
        if (this.chave.K !== chK) {
          this.passa('guia', K, { ...base, k: this.mk, px, reg: this.reg }); this.passa('apura', k, { t: K.t, px, raio: L * 0.014 }); this.passa('apura', K, { t: k.t, px, raio: L * 0.007 });
          const e = Math.max(M[0] ** 2 + M[3] ** 2, M[1] ** 2 + M[4] ** 2) ** 0.5 * Math.max(this.sw, this.sh) / Math.max(D.w, D.h); this.passa('fundo', D, { ...base, k: K.t, asp: us.asp, raio: 0.034 * op.fundo.forca, pe: op.fundo.pe ?? 1, lod: Math.max(0, Math.log2(e) + 1) }); this.chave.K = chK;
        }
        Object.assign(us, { tK: K.t, tD: D.t, desfoca: 1 });
      }
    }
    const g = (f.grao || 0) * (op.grao ?? 1) * (op.forca ?? 1), s = op.semente ?? 0.5;
    us.graoU = [g * 1.05, (1440 / 256) / (f.tam || 1), f.gcor || 0]; us.desl = [s * 7.13 % 1, s * 3.71 % 1];
    if (op.vaza?.forca) { us.vaz = op.vaza.forca; us.vazL = op.vaza.lado || 0; }
    this.passa('final', null, us);
  }
  /** Cor média e claridade do recorte, para o ajuste automático. Devolve RGBA 8 bits, em pé. */
  lerMini(M, w = 72, h = 96) {
    const gl = this.gl, t = this.textura(gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    F.leitura ||= CAB + FONTE + `uniform vec2 px; void main(){ vec3 s = vec3(0.); for(float y=0.; y<4.; y++) for(float x=0.; x<4.; x++) s += pega(uv+((vec2(x,y)+.5)/4.-.5)*px); cor = vec4(cod(s/16.),1.); }`;
    this.passa('leitura', { t, f, w, h }, { src: this.src, M: this.naRegiao(M), gama: this.viva ? 1 : 0, px: [1 / w, 1 / h] }); const d = new Uint8ClampedArray(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.deleteFramebuffer(f); gl.deleteTexture(t); return d;
  }
  soltar() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
