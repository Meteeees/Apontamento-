/* Limpeza da foto cheia. Separa a imagem em tamanhos de detalhe (pirâmide de Laplace), mede o ruído de cada um na própria foto e tira só o que está na altura do ruído.
   De noite junta à foto de 12 MP a pilha de quadros do vídeo, que tem menos pixels e bem menos ruído: onde as duas mostram a mesma coisa vale a pilha, onde algo se mexeu vale a foto. */
import { F, CAB, alinhar, detalhe } from './empilhar.js';
import { matriz } from './revelar.js';

const COR = CAB + `
vec3 ida(vec3 c){ return vec3(dot(c, vec3(.25,.5,.25)), (c.r-c.b)*.5+.5, dot(c, vec3(-.25,.5,-.25))+.5); }
vec3 volta(vec3 y){ float t = y.x-y.z+.5; return vec3(t+y.y-.5, y.x+y.z-.5, t-y.y+.5); }
float ru(vec4 n, float y){ return y<.18 ? mix(n.x, n.y, clamp((y-.07)/.11, 0., 1.)) : y<.35 ? mix(n.y, n.z, (y-.18)/.17) : mix(n.z, n.w, clamp((y-.35)/.3, 0., 1.)); }
// onde a região é cheia de textura o olho não vê ruído, e limpar ali só apagaria detalhe
vec2 calma(sampler2D te, vec2 n){ return 1.-.85*smoothstep(vec2(1.5), vec2(5.), texture(te, uv).yz/256./n); }
// junto de um contorno a média em volta não separa ruído de detalhe: lá a comparação é só ao longo da linha. xy: direção da linha, z: quanto é contorno
vec3 linha(sampler2D s1, vec2 px, float n){ vec2 g = vec2(texture(s1, uv+vec2(2.,0.)*px).x-texture(s1, uv-vec2(2.,0.)*px).x, texture(s1, uv+vec2(0.,2.)*px).x-texture(s1, uv-vec2(0.,2.)*px).x); float m = dot(g, g); return vec3(vec2(-g.y, g.x)/sqrt(m+1e-9), smoothstep(6., 30., m/n)); }
// ponto sozinho, fora da faixa dos oito vizinhos e sem passar muito do ruído, é defeito e não detalhe
vec3 semPonto(vec3 c, vec3 mn, vec3 mx, vec2 n){ vec3 l = clamp(c, mn, mx), e = abs(c-l); return vec3(e.x<6.*sqrt(n.x) ? l.x : c.x, max(e.y, e.z)<6.*sqrt(n.y) ? l.yz : c.yz); }
`, TOQUES = `const vec2 T[21] = vec2[21](vec2(0.), vec2(1.,0.), vec2(-1.,0.), vec2(0.,1.), vec2(0.,-1.), vec2(1.,1.), vec2(-1.,1.), vec2(1.,-1.), vec2(-1.,-1.), vec2(2.,0.), vec2(-2.,0.), vec2(0.,2.), vec2(0.,-2.), vec2(2.,1.), vec2(-2.,-1.), vec2(1.,2.), vec2(-1.,-2.), vec2(2.,-1.), vec2(-2.,1.), vec2(1.,-2.), vec2(-1.,2.));
`;
Object.assign(F, {
  // metade do tamanho, com filtro 1-3-3-1
  desce: COR + `uniform sampler2D t; uniform vec2 px; uniform float prim;
void main(){ vec4 s = vec4(0.); for(int i=0;i<4;i++){ vec4 c = texture(t, uv+vec2(i%2==0?-.75:.75, i<2?-.75:.75)*px); s += prim>.5 ? vec4(ida(c.rgb), 1.) : c; } cor = s*.25; }`,
  // pilha levada para a posição da foto: recorte nítido (Catmull-Rom) com o ajuste fino de cada região
  leva: COR + `uniform sampler2D t, fl; uniform vec3 a, b, pe, pd; uniform vec2 tam; uniform float n;
void main(){ vec2 q = vec2(dot(a, vec3(uv,1.)), dot(b, vec3(uv,1.)))+texture(fl, vec2(dot(pe, vec3(uv,1.)), dot(pd, vec3(uv,1.)))).xy, p = q*tam-.5, f = fract(p), i = floor(p)+.5;
 vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f), w = w1+w2, m = (i+w2/w)/tam, z = (i-1.)/tam, u = (i+2.)/tam;
 vec4 s = texture(t, vec2(m.x,z.y))*w.x*w0.y+texture(t, vec2(z.x,m.y))*w0.x*w.y+texture(t, m)*w.x*w.y+texture(t, vec2(u.x,m.y))*w3.x*w.y+texture(t, vec2(m.x,u.y))*w.x*w3.y;
 s /= w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y; float d = step(0.,q.x)*step(0.,q.y)*step(q.x,1.)*step(q.y,1.); cor = vec4(ida(min(cod(max(s.rgb/max(s.a,1e-3), 0.)), 1.)), clamp(s.a/n, 0., 1.)*d); }`,
  // energia de cada tamanho de detalhe em ladrilhos de 16 pixels: claridade, luz, cor e diferença para a pilha
  energia: COR + `uniform sampler2D s, s1, k, k1, ab; uniform vec2 px; uniform float comK, prim;
void main(){ vec2 o = floor(gl_FragCoord.xy); vec4 r = vec4(0.); float n = 0.;
 for(int j=0;j<8;j++) for(int i=0;i<8;i++){ vec2 u = (o*16.+vec2(float(i),float(j))*2.+.5)*px; if(u.x<1. && u.y<1.){ vec3 c = texture(s, u).rgb; if(prim>.5) c = ida(c); vec3 b = c-texture(s1, u).rgb; r += vec4(c.x, b.x*b.x*256., dot(b.yz,b.yz)*256., 0.); if(comK>.5){ float d = (texture(k, u).x-texture(k1, u).x)*texture(ab, u).x-b.x; r.w += d*d*256.; } n++; } }
 cor = r/max(n, 1.); }`,
  // onde algo se mexeu entre a pilha e a foto: 1 parado, 0 mexeu
  mexeu: COR + TOQUES + `uniform sampler2D s, k, st, kt, ab; uniform vec2 px; uniform vec4 nY; uniform float nf;
void main(){ float D = 0., C = 0.; vec3 a = texture(ab, uv).rgb; for(int i=0;i<13;i++){ vec2 u = uv+T[i]*px*1.5; vec3 g = texture(s, u).rgb-texture(st, u).rgb, d = (texture(k, u).rgb-texture(kt, u).rgb)*a-g; D += d.x*d.x+.5*dot(d.yz, d.yz); C += abs(g.x); }
 float y = texture(s, uv).x, t = .009+.07*C/13.; cor = vec4(1.-smoothstep(1.3, 3.6, D/13./(ru(nY, y)*(1.+1./nf)+t*t))); }`,
  encolhe: CAB + `uniform sampler2D t; uniform vec2 px;
void main(){ float m = 1.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++) if(i*i+j*j<7) m = min(m, texture(t, uv+vec2(float(i),float(j))*px*1.5).x); cor = vec4(m); }`,
  // junta um tamanho de detalhe: pilha onde confere com a foto, e o que sobrar na altura do ruído sai
  junta: COR + TOQUES + `uniform sampler2D s, s1, k, k1, r, ab, mv, te; uniform vec2 px, forca; uniform vec4 nY, nC; uniform float comK, nf, t, anel, fio;
void main(){ vec3 s0 = texture(s1, uv).rgb, c0, mn = vec3(1.), mx = vec3(0.); vec2 n = vec2(ru(nY, s0.x), ru(nC, s0.x))+1e-7, v = vec2(0.), o = vec2(0.), d2 = vec2(0.), vk = vec2(0.); vec3 b = vec3(0.), bk = vec3(0.), a = vec3(1.); float pk = 0.; if(comK>.5){ a = texture(ab, uv).rgb; pk = texture(k, uv).a*texture(mv, uv).x; }
 for(int i=1;i<9;i++){ c0 = texture(s, uv+T[i]*px).rgb; mn = min(mn, c0); mx = max(mx, c0); } c0 = semPonto(texture(s, uv).rgb, mn, mx, n);
 for(int i=0;i<21;i++){ vec2 u = uv+T[i]*px; vec3 c = (i==0 ? c0 : texture(s, u).rgb)-texture(s1, u).rgb; vec2 q2 = vec2(c.x*c.x, dot(c.yz,c.yz)); if(i<9) v += q2; else o += q2; if(i==0) b = c; if(pk>.15){ vec3 q = (texture(k, u).rgb-texture(k1, u).rgb)*a, d = q-c; d2 += vec2(d.x*d.x, dot(d.yz,d.yz)); vk += vec2(q.x*q.x, dot(q.yz,q.yz)); if(i==0) bk = q; } }
 v = anel>.5 ? min(v/9., o/6.) : (v+o)/21.; d2 /= 21.; vk /= 21.; vec2 w = vec2(0.); float nk = max(1., nf*pk);
 if(pk>.15){ vec2 e = d2/(n*(1.+1./nk)); w = (1.-smoothstep(1.7, 5., e))*smoothstep(.15, .4, pk); w.y *= .35+.65*w.x; }
 vec3 m = b+vec3(w.x, w.yy)*(bk-b); vec2 resto = (1.-w)*(1.-w)+w*w/nk; vec3 l = linha(s1, px, n.x); l.z *= fio*calma(te, n).x;
 if(l.z>0.){ vec3 so = m, q2 = m*m; for(int i=1;i<4;i++) for(int j=-1;j<2;j+=2){ vec2 u = uv+l.xy*float(i*j)*px; vec3 c = texture(s, u).rgb-texture(s1, u).rgb; if(pk>.15) c += vec3(w.x, w.yy)*((texture(k, u).rgb-texture(k1, u).rgb)*a-c); so += c; q2 += c*c; } so /= 7.; vec2 vl = (vec2(q2.x, q2.y+q2.z)/7.-vec2(so.x*so.x, dot(so.yz, so.yz)))*7./6., gl = max(vec2(0.), 1.-t*n*resto/max(vl, 1e-8)); m = mix(m, so+(m-so)*gl.xyy, l.z*forca.x); }
 vec2 vm = mix(v, vk, w), g = mix(vec2(1.), max(vec2(0.), 1.-t*n*resto/max(vm, 1e-8)), forca*calma(te, n));
 cor = vec4(texture(r, uv).rgb+m*g.xyy, 1.); }`,
  // último tamanho, só da foto: detalhe fino limpo, nitidez onde há detalhe de verdade, e a claridade
  fecha: COR + TOQUES + `uniform sampler2D s, s1, r, r2, te; uniform vec2 px, forca; uniform vec4 nY, nC; uniform float t, nit, ganho;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){ float y1 = texture(s1, uv).x; vec2 n = vec2(ru(nY, y1), ru(nC, y1))+1e-7, v = vec2(0.); vec3 b, mn = vec3(1.), mx = vec3(0.);
 for(int i=1;i<9;i++){ vec2 u = uv+T[i]*px; vec3 c = ida(texture(s, u).rgb); mn = min(mn, c); mx = max(mx, c); c -= texture(s1, u).rgb; v += vec2(c.x*c.x, dot(c.yz,c.yz)); }
 b = semPonto(ida(texture(s, uv).rgb), mn, mx, n)-texture(s1, uv).rgb; v = (v+vec2(b.x*b.x, dot(b.yz,b.yz)))/9.; vec3 l = linha(s1, px, n.x); l.z *= calma(te, n).x;
 if(l.z>0.){ vec3 so = b, q2 = b*b; for(int i=1;i<4;i++) for(int j=-1;j<2;j+=2){ vec2 u = uv+l.xy*float(i*j)*px; vec3 c = ida(texture(s, u).rgb)-texture(s1, u).rgb; so += c; q2 += c*c; } so /= 7.; vec2 vl = (vec2(q2.x, q2.y+q2.z)/7.-vec2(so.x*so.x, dot(so.yz, so.yz)))*7./6., gl = max(vec2(0.), 1.-t*n/max(vl, 1e-8)); b = mix(b, so+(b-so)*gl.xyy, l.z*forca.x); }
 vec2 o = vec2(0.); for(int i=9;i<21;i++){ vec2 u = uv+T[i]*px; vec3 c = ida(texture(s, u).rgb)-texture(s1, u).rgb; o += vec2(c.x*c.x, dot(c.yz,c.yz)); } v = min(v, o/6.); vec2 c0 = max(vec2(0.), 1.-t*n/max(v, 1e-8)), g = mix(vec2(1.), c0, forca*calma(te, n)); vec3 y = texture(r, uv).rgb; float d1 = y.x-texture(r2, uv).x;
 y.x += b.x*g.x*(1.+nit*c0.x)+clamp(d1*nit*.45*c0.x, -.05, .05); y.yz += b.yz*g.y; vec3 c = clamp(volta(y), 0., 1.);
 if(ganho!=1.){ c = lin(c)*ganho; float m = max(c.r, max(c.g, c.b)); if(m>.8) c *= (.8+.2*(1.-exp(-(m-.8)/.2)))/m; c = cod(c); }
 cor = vec4(c+(h(gl_FragCoord.xy)-.5)/255., 1.); }`
});

const FAIXA = [0.02, 0.12, 0.25, 0.45, 0.97];
const CRESCE = { y: [0, 1.1, 0.5, 0.5], c: [0, 2.5, 2.2, 1.2] }; // quanto o ruído pode mudar de uma escala para a seguinte: o de luz cai logo, o de cor é mais grosso
/** Ruído (variância) por faixa de claridade, tirado dos ladrilhos mais lisos. Com a pilha, a diferença entre as duas conta também: nela textura não se confunde com ruído. */
function medirRuido(d, comK, nf) {
  const Y = [], C = []; for (let f = 0; f < 4; f++) { const a = [], b = [], k = []; for (let i = 0; i < d.length; i += 4) if (d[i] >= FAIXA[f] && d[i] < FAIXA[f + 1]) { a.push(d[i + 1]); b.push(d[i + 2]); k.push(d[i + 3]); } const p = (v, q) => v.sort((x, y) => x - y)[Math.floor(v.length * q)] / 256; if (a.length < 12) { Y.push(null); C.push(null); continue; }
    let y = p(a, 0.08) / 0.7; if (comK) y = Math.min(y * 1.6, Math.max(y * 0.5, p(k, 0.35) / (1 + 1 / nf) / 0.9)); Y.push(Math.min(y, 0.0036)); C.push(Math.min(p(b, 0.08) / 0.7, 0.006)); }
  const tapa = v => { const q = v.map((x, i) => x == null ? null : i).filter(x => x != null); return v.map((x, i) => x ?? (q.length ? v[q.reduce((m, j) => Math.abs(j - i) < Math.abs(m - i) ? j : m)] : 0)); }; return { y: tapa(Y), c: tapa(C) };
}
/** Médias numa janela quadrada, sem perder as bordas. */
function caixa(a, w, h, r) { const t = new Float32Array(a.length), o = new Float32Array(a.length); for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = 0; x < Math.min(r, w); x++) { s += a[y * w + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; n--; } t[y * w + x] = s / n; } } for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + x]; n++; } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } o[y * w + x] = s / n; } } return o; }
/** Contraste da foto em relação à pilha, por região e por cor: as duas passam por curvas diferentes dentro do celular. */
function contraste(S, K, w, h) { const o = new Float32Array(w * h * 4), r = Math.max(2, Math.round(Math.max(w, h) / 16)); for (let c = 0; c < 3; c++) { const s = new Float32Array(w * h), k = new Float32Array(w * h), ss = new Float32Array(w * h), kk = new Float32Array(w * h); for (let i = 0; i < s.length; i++) { s[i] = S[i * 4 + c]; k[i] = K[i * 4 + c]; } for (let i = 0; i < s.length; i++) { ss[i] = s[i] * k[i]; kk[i] = k[i] * k[i]; } const ms = caixa(s, w, h, r), mk = caixa(k, w, h, r), sk = caixa(ss, w, h, r), k2 = caixa(kk, w, h, r), e = c ? 6e-4 : 1.5e-3; for (let i = 0; i < s.length; i++) o[i * 4 + c] = Math.max(0.5, Math.min(2, (sk[i] - ms[i] * mk[i] + e) / (k2[i] - mk[i] * mk[i] + e))); } for (let i = 3; i < o.length; i += 4) o[i] = 1; return o; }
/** Mesma distribuição de claros e escuros: sem isso, foto e vídeo com exposições diferentes não se alinham. */
function igualar(a, b) { const n = a.length, i = Uint32Array.from(a, (_, k) => k).sort((x, y) => a[x] - a[y]), s = Float32Array.from(b).sort(), o = new Float32Array(n); for (let k = 0; k < n; k++) o[i[k]] = s[Math.floor(k * s.length / n)]; return o; }
/** A mesma troca de claridade de g0 para g, aplicada na imagem de tamanho médio. */
function igualarF(f, g0, g) { const T = new Float32Array(257).fill(-1), s = new Float32Array(257), n = new Float32Array(257); for (let i = 0; i < g.length; i++) { const k = Math.round(g0[i]); s[k] += g[i]; n[k]++; } let u = -1; for (let k = 0; k < 257; k++) if (n[k]) { T[k] = s[k] / n[k]; if (u < 0) T.fill(T[k], 0, k); else for (let j = u + 1; j < k; j++) T[j] = T[u] + (T[k] - T[u]) * (j - u) / (k - u); u = k; } if (u >= 0) T.fill(T[u], u); const o = new Float32Array(f.length); for (let i = 0; i < o.length; i++) { const a = Math.floor(f[i]), q = f[i] - a; o[i] = T[a] * (1 - q) + T[a + 1] * q; } return o; }
/** A placa devolveu a mesma cena? Compara a saída, bem reduzida, com a foto que entrou: defeito de placa vira foto sem limpeza, e não foto estragada. Chamar com a foto já pronta, para não travar a tela. m: o mapa que limpar devolve. */
export function bate(img, m) {
  const c = new OffscreenCanvas(m.w, m.h), x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'medium'; x.drawImage(img, 0, 0, m.w, m.h); const d = x.getImageData(0, 0, m.w, m.h).data, g = m.ganho ** 0.45, n = d.length / 4; let a = 0, z = 0, e = 0;
  for (let i = 0; i < d.length; i += 4) { const s = (d[i] + 2 * d[i + 1] + d[i + 2]) / 1020, t = Math.min(1, m.s[i] * g); a += s; z += t; e += Math.abs(s - t); } a /= n; z /= n; e /= n; return a > z * 0.7 - 0.01 && a < z * 1.4 + 0.01 && e < 0.35 * z + 0.03;
}
const inversa = m => { const [a, b, c, d, e, f] = m, k = a * e - b * d; return [e / k, -b / k, (b * f - c * e) / k, -d / k, a / k, (c * d - a * f) / k]; }, depois = (m, n) => [m[0] * n[0] + m[1] * n[3], m[0] * n[1] + m[1] * n[4], m[0] * n[2] + m[1] * n[5] + m[2], m[3] * n[0] + m[4] * n[3], m[3] * n[1] + m[4] * n[4], m[3] * n[2] + m[4] * n[5] + m[5]];

/** Limpa a foto e, com pilha = true, junta a ela os quadros já somados em p. conf: giro e espelho da foto em relação ao vídeo.
    minimo: abaixo desse ruído não mexe, e tela volta null.
    p: Pilha (empresta a placa de vídeo) · Devolve {tela, mapa, ruido, uso, nitida, ms} ou null se a placa não aguentar. */
export function limpar(p, foto, { pilha = false, conf = { rot: 0, espelho: false }, jan = null, mini = null, forca = 0.85, nitidez = 0.5, ganho = 1, minimo = 0 } = {}) {
  const gl = p.gl, t0 = performance.now(), W = foto.width, H = foto.height, lixo = []; if (gl.isContextLost() || Math.max(W, H) > Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))) return null;
  const dez = (w, h, meia) => { const t = p.tex(); if (meia) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, w, h, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const a = { t, f, w, h }; lixo.push(a); return a; };
  const solta = a => { if (!a) return; gl.deleteTexture(a.t); gl.deleteFramebuffer(a.f); const i = lixo.indexOf(a); if (i >= 0) lixo.splice(i, 1); }, ler = a => { gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); const d = new Float32Array(a.w * a.h * 4); gl.readPixels(0, 0, a.w, a.h, gl.RGBA, gl.FLOAT, d); return d; };
  const dados = (d, w, h) => { const t = p.tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, d); const a = { t, w, h }; lixo.push(a); return a; };
  try {
    const s = { t: p.tex(), w: W, h: H }; lixo.push(s); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, foto);
    const G = [s], T = Math.max(3, Math.min(6, Math.round(Math.log2(Math.max(W, H) / 128)))), lado = k => [Math.ceil(W / 2 ** k), Math.ceil(H / 2 ** k)]; for (let k = 1; k <= T; k++) { const a = dez(...lado(k), k > 2); p.passa('desce', a, { t: G[k - 1].t, px: [1 / G[k - 1].w, 1 / G[k - 1].h], prim: k === 1 ? 1 : 0 }); G.push(a); }
    let K = null, ab = null, nf = 1, mov = null, nitida = null; const topoS = ler(G[T]);
    if (pilha && p.n > 2 && mini) { // onde cada ponto da foto está na pilha
      gl.bindTexture(gl.TEXTURE_2D, p.q); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, mini); const g0 = p.cinza(), g = igualar(g0, p.ref), r = alinhar(g, p.ref, p.gw, p.gh);
      if (r) { const Mi = depois(jan ? [1 / jan.w, 0, -jan.x / jan.w, 0, 1 / jan.h, -jan.y / jan.h] : [1, 0, 0, 0, 1, 0], inversa(matriz({ rot: conf.rot, espelho: conf.espelho }))), m = depois(r.m, Mi); nf = p.n * 0.8; K = [null]; mov = [+(r.d[0] * 100).toFixed(1), +(r.d[1] * 100).toFixed(1), +(r.giro * 57.3).toFixed(1)]; const fF = igualarF(p.fina(), g0, g); nitida = detalhe(fF, p.fw, p.fh) / (p.nit || 1); p.regioes(p.ref, p.refF, r.m, g, fF); // a sobra de cada região está na posição da foto em pé
        const a = dez(...lado(1), true); p.passa('leva', a, { t: p.S.t, fl: p.fl, a: m.slice(0, 3), b: m.slice(3), pe: Mi.slice(0, 3), pd: Mi.slice(3), tam: [p.w, p.h], n: p.n }); K.push(a); for (let k = 2; k <= T; k++) { const c = dez(...lado(k), true); p.passa('desce', c, { t: K[k - 1].t, px: [1 / K[k - 1].w, 1 / K[k - 1].h], prim: 0 }); K.push(c); }
        ab = dados(contraste(topoS, ler(K[T]), G[T].w, G[T].h), G[T].w, G[T].h); }
    }
    const R = []; R[T] = G[T]; const ruido = [], nada = G[T].t, us = []; let uso = 0, mv = null;
    for (let k = T - 1; k >= 0; k--) {
      const g = G[k], com = K && k ? 1 : 0, e = dez(Math.ceil(g.w / 16), Math.ceil(g.h / 16), true); us[k] = { s: g.t, s1: G[k + 1].t, k: com ? K[k].t : nada, k1: com ? K[k + 1].t : nada, ab: ab ? ab.t : nada, px: [1 / g.w, 1 / g.h], comK: com };
      p.passa('energia', e, { ...us[k], prim: k ? 0 : 1 }); ruido[k] = medirRuido(ler(e), com, nf); us[k].te = e.t;
    }
    for (let k = 1; k < T; k++) for (const c of ['y', 'c']) ruido[k][c] = ruido[k][c].map((v, f) => Math.min(v, ruido[k - 1][c][f] * (CRESCE[c][k] ?? 0.6))); // o que passa disso é textura
    const md = k => Math.sqrt((ruido[k].y[1] + ruido[k].y[2]) / 2) * 255, resumo = [+md(0).toFixed(2), +md(1).toFixed(2), +md(2).toFixed(2)]; if (Math.max(md(0), md(1)) < minimo) return { tela: null, ruido: resumo, ms: Math.round(performance.now() - t0) };
    if (K) { const g = G[2], soma = [0, 1, 2, 3].map(f => ruido.slice(2).reduce((t, r) => t + r.y[f], 0)), a = dez(g.w, g.h, true); mv = dez(g.w, g.h, true); p.passa('mexeu', a, { s: g.t, k: K[2].t, st: G[T].t, kt: K[T].t, ab: ab.t, px: [1 / g.w, 1 / g.h], nY: soma, nf }); p.passa('encolhe', mv, { t: a.t, px: [1 / g.w, 1 / g.h] }); const d = ler(mv); for (let i = 0; i < d.length; i += 4) uso += d[i]; uso /= d.length / 4; solta(a); }
    for (let k = T - 1; k >= 0; k--) {
      const g = G[k], { y: nY, c: nC } = ruido[k], t = k < 2 ? 1.7 : k < 3 ? 1.5 : 1.2;
      if (k) { const a = R[k] = dez(g.w, g.h, k > 2); p.passa('junta', a, { ...us[k], mv: mv ? mv.t : nada, r: R[k + 1].t, nY, nC, nf, t, anel: k < 3 ? 1 : 0, fio: k < 2 ? 1 : 0, forca: [forca, Math.min(1, forca * 1.12)] }); }
      else { p.tela.width = W; p.tela.height = H; if (gl.drawingBufferWidth !== W || gl.drawingBufferHeight !== H) return null; p.passa('fecha', null, { s: g.t, s1: G[1].t, r: R[1].t, r2: R[2].t, px: us[0].px, te: us[0].te, nY, nC, t, nit: nitidez, ganho, forca: [forca, 1] }); }
    }
    return { tela: p.tela, mapa: { s: topoS, w: G[T].w, h: G[T].h, ganho }, ruido: resumo, uso: +uso.toFixed(2), mov, nitida: nitida && +nitida.toFixed(2), ms: Math.round(performance.now() - t0) };
  } finally { for (const a of lixo) { gl.deleteTexture(a.t); if (a.f) gl.deleteFramebuffer(a.f); } }
}
