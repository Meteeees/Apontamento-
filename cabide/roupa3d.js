'use strict';
// Desenha as roupas realistas: malha de tecido simulada, luz de estúdio pré-calculada, trama, cor exata e estampa. Usa WebGL2.
(() => {
  const BASE = 'm/', CAM = ['malha', 'pique', 'tricoline', 'sarja', 'jeans', 'moletom', 'trico', 'ribana', 'la', 'nylon', 'couro', 'liso', 'tela', 'fluido'];
  // L: tamanho real do ladrilho (m); a: força do relevo; b: brilho rasante; e: espelhado; r: aspereza; f: quanto o fio claro aparece; m: metal
  const PANO = {
    malha: { L: .030, a: .10, b: .30 }, pique: { L: .036, a: .20, b: .26 }, tricoline: { L: .022, a: .08, b: .22, e: .02, r: .6 }, sarja: { L: .036, a: .13, b: .24 }, jeans: { L: .040, a: .20, b: .22, f: 1, g: .312 },
    moletom: { L: .040, a: .13, b: .48, f: .5, g: .112 }, trico: { L: .048, a: .42, b: .42 }, ribana: { L: .030, a: .34, b: .32 }, la: { L: .036, a: .15, b: .42, f: .55, g: .114 }, nylon: { L: .020, a: .05, b: .10, e: .10, r: .42 },
    couro: { L: .040, a: .03, b: .03, e: .26, r: .36 }, liso: { L: .050, a: .04, b: .04, e: .10, r: .5 }, tela: { L: .050, a: .40, b: .15 }, fluido: { L: .022, a: .06, b: .35, e: .06, r: .5 },
    metal: { L: .050, a: .03, b: 0, e: 1, r: .22, m: 1 }, ziper: { L: .024, a: .9, b: 0, e: 1, r: .3, m: 1, k: 'ribana' }, vidro: { L: .050, a: 0, b: 0, e: .9, r: .08 }, verniz: { L: .050, a: .02, b: 0, e: .55, r: .16 }, borracha: { L: .030, a: .07, b: .06, e: .10, r: .55 }, linha: { L: .004, a: .1, b: .2 },
  };
  // marcas de cada vértice (L): 1 = costas, 2 = dobra de dentro, 4 = manga (some embaixo de casaco)
  const VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec2 n; layout(location=2) in vec2 a; layout(location=3) in vec2 k; layout(location=4) in vec4 m; layout(location=5) in vec2 f;
  uniform vec3 lo, hi, esc, piv, mov, poe, cn, rig; uniform vec4 cg; uniform mat4 vp; uniform vec2 aj; uniform int com, duro; uniform highp sampler3D campo; out vec3 P, N, N0; out vec2 A, K, F, B; flat out int M; flat out int L; out float D, Y;
  // campo da pessoa: para onde cada ponto do corpo padrão vai no corpo dela (só guarda a metade esquerda)
  vec3 vai(vec3 q) { vec3 d = textureLod(campo, ((vec3(abs(q.x), q.yz) - cg.xyz) * cg.w + .5) / cn, 0.).xyz; return vec3(q.x < 0. ? -d.x : d.x, d.yz); }
  void main() { vec2 e = n; vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.);
    L = int(m.z + .5); N = normalize(v); vec3 q = mix(lo, hi, p); q -= aj.x * (((duro >> int(m.x + .5)) & 1) != 0 ? normalize(vec3(q.x, 0., q.z - .016) + 1e-5) : (L & 2) != 0 ? -N : N); Y = q.y; // botão e zíper andam com o tecido, sem engordar
    if (poe.z > 0. && (L & 4) == 0) { vec2 c = vec2(0., .016); q.xz = c + (q.xz - c) * mix(1., poe.z, smoothstep(poe.x, poe.y, q.y)); }
    P = piv + (q - piv) * esc + mov; N0 = N = normalize(N / esc); B = P.xy;
    if (com == 1) { float h = 1. / cg.w; vec3 X = vec3(h, 0., 0.), T = X.yxz, Z = X.yzx, a1 = 2. * X + vai(P + X) - vai(P - X), a2 = 2. * T + vai(P + T) - vai(P - T), a3 = 2. * Z + vai(P + Z) - vai(P - Z); N = normalize(N.x * cross(a2, a3) + N.y * cross(a3, a1) + N.z * cross(a1, a2)); P += vai(P); }
    else if (com == 2) P += vec3(sign(P.x) * rig.x, rig.yz);
    A = a; K = k * 3.2767; F = f; M = int(m.x + .5); D = m.y / 160.; gl_Position = vp * vec4(P, 1.); gl_Position.z += aj.y * gl_Position.w; }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DArray; in vec3 P, N, N0; in vec2 A, K, F, B; flat in int M; flat in int L; in float D, Y; out vec4 cor;
  uniform sampler2D luz, est, foto; uniform sampler2DArray pano; uniform vec3 olho, poe; uniform vec4 peso, so; uniform float emax, amb, expo, idc; uniform int som; uniform highp int com; uniform vec3 dir[4];
  uniform vec3 mc[12]; uniform vec4 mp[12]; uniform vec4 mq[12]; uniform vec4 mr[12]; uniform vec4 estq, fq; uniform float estl, fotol; uniform vec3 forro, malha; uniform vec2 faixa;
  float til(vec2 t) { float v = texture(luz, (A + t) / vec2(3., 2.)).r; return v * v * emax; }
  vec3 est3(vec3 d, float k) { vec3 r = vec3(0.); for (int i = 0; i < 4; i++) r += peso[i] * exp(k * (dot(d, dir[i]) - 1.)); return r; }
  vec3 tom(vec3 b) { float t = smoothstep(.45, .90, dot(b, vec3(.21, .72, .07))); return b * (1. - .13 * t); }
  vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  // malha justa do manequim sem roupa: manga curta, bermuda e gola redonda, num corpo de 1,80 m
  float veste(vec2 q) { float x = abs(q.x), y = q.y; return min(min(y - faixa.x, min(faixa.y, 1.56) - y), min(max(.17 + min((1.30 - y) * .28, .07) - x, y - 1.25 - (x - .23) * .27), length(vec2(x, y - 1.570)) - .088)); }
  void main() {
    if ((L & 4) != 0 && som > 0) discard; if (poe.z > 0. && (L & 4) == 0 && Y < poe.y - .004) discard; if (idc > 0.) { cor = vec4(idc / 255., 0., 0., 1.); return; }
    vec3 V = normalize(olho - P), n = normalize(N); bool verso = !gl_FrontFacing; if (verso) n = -n; float nv = clamp(dot(n, V), 0., 1.);
    vec4 q = mp[M], s = mq[M], t = mr[M]; vec3 base = mc[M]; float ao, E, sb = (1. - so.y * smoothstep(so.x - so.z, so.x, B.y)) * (1. - so.w * smoothstep(.015, .115, abs(B.x)));
    if (t.x > .5) { float w = fwidth(K.x) / .0031, u = fract(K.x / .0031); float dash = smoothstep(.0, .12, u) * smoothstep(.80, .66, u); float al = mix(dash, .62, clamp(w * 1.4 - .25, 0., 1.)) * smoothstep(1., .72, abs(K.y)); if (al < .02) discard; E = (dot(vec4(til(vec2(0, 0)), til(vec2(1, 0)), til(vec2(2, 0)), til(vec2(0, 1))), peso) + til(vec2(1, 1)) * amb) * sb; vec3 c = base * E * expo * (.82 + .3 * sqrt(max(0., 1. - K.y * K.y))); c = c / (1. + max(c - .82, 0.) * .9); cor = vec4(srgb(c) * al, al); return; }
    vec3 tc = texture(pano, vec3(K / q.y, q.x)).rgb; float desb = texture(luz, (A + vec2(2., 1.)) / vec2(3., 2.)).r;
    if (estl > .5 && t.y > .5) base = tom(texture(est, (K - estq.zw) * estq.xy).rgb);
    if (fotol > .5 && t.y > .5 && (L & 1) == 0 && !verso) { vec2 u = (F - fq.xy) * fq.zw; vec4 f = texture(foto, vec2(u.x, 1. - u.y)); vec2 z = step(abs(u - .5), vec2(.5)); base = mix(base, tom(f.rgb), f.a * z.x * z.y); }
    if (faixa.y > 0.) { float d = veste(B); base = mix(base, malha * mix(.72, 1., smoothstep(.009, .012, d)), smoothstep(-.0012, .0012, d)); }
    if (verso || (L & 2) != 0) { E = D; ao = clamp(D / 1.1, 0., 1.); if (verso) base = mix(base, forro, t.z); E = E * amb * 1.15 + .05; }
    else { vec4 K4 = vec4(til(vec2(0, 0)), til(vec2(1, 0)), til(vec2(2, 0)), til(vec2(0, 1))); float a = til(vec2(1, 1));
      // a superfície virou com o corpo da pessoa: acerta a luz já calculada
      if (com == 1) { vec3 n0 = normalize(N0), n1 = normalize(N); for (int i = 0; i < 4; i++) K4[i] *= clamp(pow((1.03 + dot(n1, dir[i])) / (1.03 + dot(n0, dir[i])), 2.4), .4, 1.9); a *= (2.2 + n1.y) / (2.2 + n0.y); }
      E = dot(K4, peso) + a * amb; ao = clamp(a / (.62 + .34 * n.y), 0., 1.); }
    E *= sb; float cl = 1. + (tc.r - .5) * 2. * q.z; if (s.w > 0.) base = mix(base, min(base * 3.2 + .04, vec3(.93)), s.w * .62 * clamp(tc.g - .05 + desb * t.w, 0., 1.)); E /= 1. + max(E - 1.02, 0.) * .6;
    vec3 c = base * E * cl; c *= 1. + base * (1. - ao) * .9; // luz que volta dentro das dobras
    float ras = pow(1. - nv, 3.5); c += mix(vec3(1.), base, .35) * ras * q.w * (E * .55 + .06) * ao;
    if (s.x > 0.) { vec3 r = reflect(-V, n); float k = mix(140., 5., s.y), nk = mix(2.6, .55, s.y); vec3 l = est3(r, k) * nk + (.16 + .42 * smoothstep(-.3, 1., r.y)) * amb; vec3 F0 = mix(vec3(.04), base, s.z), Fr = F0 + (1. - F0) * pow(1. - nv, 5.); if (s.z > .5) c = base * E * .12; c += l * Fr * (s.z > .5 ? 1.75 : s.x * 3.2) * mix(ao * ao, 1., .15) * (1. + (tc.r - .5) * q.z * 2.) * sb; }
    c *= expo; c = mix(c, .82 + (1. - exp(-(c - .82) / .30)) * .20, step(.82, c)); cor = vec4(srgb(c), 1.);
  }`;
  // cor de base que, somada ao fio claro do tecido, dá exatamente a cor pedida; brancos com um pouco menos de luz para não estourar
  const tom = (b, p) => { const k = (p.f || 0) * .62 * Math.max((p.g || 0) - .05, 0), y = b[0] * .21 + b[1] * .72 + b[2] * .07, t = Math.min(1, Math.max(0, (y - .45) / .45)), d = 1 - .13 * t * t * (3 - 2 * t); return b.map(v => Math.max(v * .35, (v - .04 * k) / (1 + 2.2 * k)) * d); };
  const lin = h => { const n = parseInt(/^#[0-9a-f]{6}$/i.test(h) ? h.slice(1) : '888888', 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); };

  // ---------- arquivos dos modelos ----------
  // abre o "deflate" dos modelos sem depender do navegador
  function infla(src, tam) {
    const out = new Uint8Array(tam); let p = 0, o = 0, bb = 0, bn = 0;
    const bits = n => { while (bn < n) { bb |= src[p++] << bn; bn += 8; } const v = bb & (1 << n) - 1; bb >>>= n; bn -= n; return v; };
    const arv = l => { const c = new Uint16Array(16), s = new Uint16Array(l.length), of = new Uint16Array(16); for (const x of l) c[x]++; c[0] = 0; for (let i = 1; i < 16; i++) of[i] = of[i - 1] + c[i - 1]; for (let i = 0; i < l.length; i++) if (l[i]) s[of[l[i]]++] = i; return { c, s }; };
    const le = t => { let cod = 0, pri = 0, ind = 0; for (let n = 1; n < 16; n++) { if (!bn) { bb = src[p++]; bn = 8; } cod |= bb & 1; bb >>>= 1; bn--; const c = t.c[n]; if (cod - c < pri) return t.s[ind + cod - pri]; ind += c; pri = pri + c << 1; cod <<= 1; } throw new Error('modelo com defeito'); };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    for (let fim = 0; !fim;) {
      if (p >= src.length) throw new Error('modelo com defeito');
      fim = bits(1); const tipo = bits(2); let L, D;
      if (!tipo) { bb = bn = 0; const n = src[p] | src[p + 1] << 8; p += 4; out.set(src.subarray(p, p + n), o); p += n; o += n; continue; }
      if (tipo === 1) { const l = new Uint8Array(288).fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280); L = arv(l); D = arv(new Uint8Array(30).fill(5)); }
      else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Uint8Array(19), l = new Uint8Array(nl + nd); for (let i = 0; i < nc; i++) cl[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3); const C = arv(cl); for (let i = 0; i < nl + nd;) { const s = le(C); if (s < 16) l[i++] = s; else { const v = s === 16 ? l[i - 1] : 0; for (let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); n--;) l[i++] = v; } } L = arv(l.subarray(0, nl)); D = arv(l.subarray(nl)); }
      for (let s; (s = le(L)) !== 256;) { if (s < 256) { out[o++] = s; continue; } s -= 257; const n = LB[s] + bits(LE[s]), d = le(D), q = DB[d] + bits(DE[d]); for (let i = 0; i < n; i++, o++) out[o] = out[o - q]; }
    }
    return out;
  }
  const abreZip = (z, tam) => { const s = atob(z), src = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) src[i] = s.charCodeAt(i); return infla(src, tam); };
  function malha({ z, n, ni, i32 }) { // desfaz a compactação: planos de bytes, zigue-zague e diferença entre vizinhos
    const V = { p: [Uint16Array, 3], n: [Int8Array, 2], a: [Uint16Array, 2], k: [Int16Array, 2], m: [Uint8Array, 4], f: [Uint16Array, 2], i: [i32 ? Uint32Array : Uint16Array, 1] }, tam = Object.entries(V).map(([k, [T, c]]) => T.BYTES_PER_ELEMENT * c * (k === 'i' ? ni : n)), b = abreZip(z, tam.reduce((x, y) => x + y)), r = {}; let o = 0;
    for (const [k, [T, c]] of Object.entries(V)) {
      const q = k === 'i' ? ni : n, t = q * c, w = T.BYTES_PER_ELEMENT, a = r[k] = new T(t);
      for (let j = 0; j < c; j++) for (let i = 0, v = 0; i < q; i++) { let x = 0; for (let y = 0; y < w; y++) x |= b[o + y * t + j * q + i] << 8 * y; v += x >>> 1 ^ -(x & 1); a[i * c + j] = v; }
      o += t * w;
    }
    return r;
  }

  // ---------- WebGL ----------
  let gl, prog, U = {}, panos, tela, vazia, prontoPanos, semGL = false, alvoId; const mods = new Map();
  function abrir() {
    if (gl) return gl; if (semGL) throw new Error('sem WebGL2'); tela = document.createElement('canvas'); const g = tela.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false }); if (!g) { semGL = true; throw new Error('sem WebGL2'); } gl = g;
    tela.addEventListener('webglcontextlost', e => { e.preventDefault(); if (gl !== g) return; gl = null; mods.clear(); prontoPanos = alvoId = null; for (const f of aoPerder) f(); }); // o celular pode recolher a placa de vídeo: recomeça do zero no próximo desenho
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { const m = gl.getShaderInfoLog(o); semGL = true; gl = null; throw new Error(m); } return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { const m = gl.getProgramInfoLog(prog); semGL = true; gl = null; throw new Error(m); }
    U = {}; for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(prog, i); U[u.name.replace('[0]', '')] = gl.getUniformLocation(prog, u.name); }
    vazia = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, vazia); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); return gl;
  }
  const aoPerder = new Set(), temGL = () => { try { return !!abrir(); } catch { return false; } };
  const pega = async (u, f) => { let r; for (let i = 0; ; i++) { try { r = await fetch(u); if (r.ok) return await f(r); throw new Error(u + ' ' + r.status); } catch (e) { if (i > 1 || r?.status === 404) throw e; await new Promise(k => setTimeout(k, 600 * (i + 1))); } } };
  const imagem = u => pega(u, async r => createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
  const fino = t => { const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(t, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  async function abrirPanos() {
    const im = await imagem(BASE + 'tecidos.webp'), n = im.width / 2, h = im.height, c = document.createElement('canvas'); c.width = n * 2; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); // à esquerda o relevo da trama, à direita o fio claro
    const s = x.getImageData(0, 0, n * 2, h).data, d = new Uint8Array(n * h * 4); for (let i = 0; i < n * h; i++) { const l = (i / n | 0) * n * 2 + i % n; d[i * 4] = s[l * 4]; d[i * 4 + 1] = s[(l + n) * 4]; d[i * 4 + 3] = 255; }
    panos = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, panos); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, n, n, h / n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); fino(gl.TEXTURE_2D_ARRAY);
  }
  function carregar(nome) {
    abrir(); let r = mods.get(nome); if (r) { r.uso = performance.now(); return r.p; }
    if (mods.size > 15) for (const [n, o] of [...mods].sort((a, b) => a[1].uso - b[1].uso)) { if (mods.size <= 12 || performance.now() - o.uso < 20000) break; mods.delete(n); o.p.then(m => { if (gl === m.gl) { gl.deleteVertexArray(m.vao); m.bufs.forEach(b => gl.deleteBuffer(b)); gl.deleteTexture(m.luz); } }).catch(() => {}); }
    r = { uso: performance.now() }; mods.set(nome, r);
    r.p = (async () => {
      const g = gl; prontoPanos ||= abrirPanos(); const [j, im] = await Promise.all([pega(BASE + nome + '.json', r => r.json()), imagem(BASE + nome + '.webp'), prontoPanos]); if (gl !== g) throw new Error('vídeo reiniciado');
      const m = { ...j, z: null, b: malha(j), gl, bufs: [] }, buf = (alvo, a) => { const b = gl.createBuffer(); m.bufs.push(b); gl.bindBuffer(alvo, b); gl.bufferData(alvo, a, gl.STATIC_DRAW); };
      m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao); const at = (l, a, n, t, norm) => { buf(gl.ARRAY_BUFFER, a); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, norm, 0, 0); };
      at(0, m.b.p, 3, gl.UNSIGNED_SHORT, true); at(1, m.b.n, 2, gl.BYTE, true); at(2, m.b.a, 2, gl.UNSIGNED_SHORT, true); at(3, m.b.k, 2, gl.SHORT, true); at(4, m.b.m, 4, gl.UNSIGNED_BYTE, false); at(5, m.b.f, 2, gl.UNSIGNED_SHORT, true); buf(gl.ELEMENT_ARRAY_BUFFER, m.b.i); gl.bindVertexArray(null);
      m.luz = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.luz); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); fino(gl.TEXTURE_2D); im.close?.(); return m;
    })(); r.p.catch(() => { if (mods.get(nome) === r) mods.delete(nome); }); return r.p;
  }
  // estampa ou foto: pontos RGBA em sRGB, com a cor guardada também onde é transparente
  function textura({ dados, w, h }, repete) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, dados instanceof Uint8Array ? dados : new Uint8Array(dados.buffer, dados.byteOffset, dados.byteLength)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const e = repete === 'espelho' ? gl.MIRRORED_REPEAT : repete ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, e); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, e); fino(gl.TEXTURE_2D); return t;
  }

  // campo: { n: [x, y, z], o, h, d: Float32Array RGBA } -> textura 3D
  function tex3(c) {
    if (c.gl === gl) return c.t; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, ...c.n, 0, gl.RGBA, gl.FLOAT, c.d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v); c.gl = gl; return c.t = t;
  }

  // ---------- câmera e luz ----------
  const AZ = [-40, 50, 140, 230], PES = [[-180, .40], [-130, .42], [-40, 1], [50, .34], [140, .42], [180, .40]], RAD = Math.PI / 180;
  const pesoEm = a => { a = ((a + 180) % 360 + 360) % 360 - 180; for (let i = 1; i < PES.length; i++) if (a <= PES[i][0]) { const [x0, y0] = PES[i - 1], [x1, y1] = PES[i], t = (a - x0) / (x1 - x0), s = t * t * (3 - 2 * t); return y0 + (y1 - y0) * s; } return .4; };
  const mult = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; };
  const eixos = (giro, alto) => { const a = giro * RAD, e = alto * RAD, z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], x = [Math.cos(a), 0, -Math.sin(a)]; return { x, y: [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], z }; };
  const dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  function camera({ giro = 0, alto = 5, centro = [0, 1, 0], altura = 1, dist = 5.2 }, w, h) {
    const { x, y, z } = eixos(giro, alto), o = centro.map((c, i) => c + z[i] * dist), vi = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dt(x, o), -dt(y, o), -dt(z, o), 1]), n = dist - 1.6, f = dist + 1.6, t = altura / 2 / dist, pr = new Float32Array([1 / (t * w / h), 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); return { vp: mult(pr, vi), o };
  }
  // itens: [{ m, pele: { cores, est, foto, tec, malha: { cor, faixa } }, aj: [encolhe, afasta], esc, piv, mov, poe, semManga, so, campo (veste o corpo da pessoa) ou rig (só acompanha) }]
  function pintar(itens, cam, w, h, id) {
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); if (id) gl.disable(gl.BLEND); else gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(prog);
    const c = camera(cam, w, h), g = cam.giro || 0; gl.uniformMatrix4fv(U.vp, false, c.vp); gl.uniform3fv(U.olho, c.o); gl.uniform4fv(U.peso, AZ.map(a => pesoEm(a - g))); gl.uniform3fv(U.dir, AZ.flatMap(a => { const r = a * RAD, e = 38 * RAD; return [Math.sin(r) * Math.cos(e), Math.sin(e), Math.cos(r) * Math.cos(e)]; })); gl.uniform1f(U.amb, .62); gl.uniform1f(U.expo, cam.expo || 1.02);
    gl.uniform1i(U.luz, 0); gl.uniform1i(U.pano, 1); gl.uniform1i(U.est, 2); gl.uniform1i(U.foto, 3); gl.uniform1i(U.campo, 4); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, panos); const agora = performance.now();
    itens.forEach(({ m, pele, aj, esc, piv, mov, poe, semManga, so, campo, rig }, n) => {
      if (m.gl !== gl) return; const r = mods.get(m.nome); if (r) r.uso = agora;
      const cs = pele.cores.map(lin), principal = m.mats[0].t, C = [], Q = [], S = [], T = []; for (const k of m.mats) { const t = pele.tec && k.t === principal && !k.hex ? pele.tec : k.t, p = PANO[t] || PANO.liso, b = k.hex ? lin(k.hex) : cs[Math.min(k.c || 0, cs.length - 1)], f = k.esc ?? 1; C.push(...tom(b, p).map(v => v * f)); Q.push(Math.max(0, CAM.indexOf(p.k || t)), p.L * (k.L || 1), p.a * (k.a ?? 1), p.b * (k.b ?? 1)); S.push(p.e || 0, p.r || .5, p.m || 0, p.f || 0); T.push(k.t === 'linha' ? 1 : 0, k.est === 0 || k.hex ? 0 : 1, k.forro ?? 0, t === 'jeans' ? k.lav || .6 : 0); }
      gl.uniform3fv(U.mc, C); gl.uniform4fv(U.mp, Q); gl.uniform4fv(U.mq, S); gl.uniform4fv(U.mr, T); gl.uniform3fv(U.lo, m.lo); gl.uniform3fv(U.hi, m.hi); gl.uniform1f(U.emax, m.emax); gl.uniform2fv(U.aj, aj || [0, 0]); gl.uniform1i(U.duro, m.mats.reduce((s, k, i) => s | (k.hex || /^(borracha|liso|metal|ziper)$/.test(k.t) ? 1 << i : 0), 0)); gl.uniform3fv(U.esc, esc || [1, 1, 1]); gl.uniform3fv(U.piv, piv || [0, 0, 0]); gl.uniform3fv(U.mov, mov || [0, 0, 0]); gl.uniform3fv(U.poe, poe || [0, 0, 0]); gl.uniform1i(U.som, semManga ? 1 : 0); gl.uniform4fv(U.so, so || [0, 0, 1, 0]); gl.uniform1f(U.idc, id ? n + 1 : 0);
      gl.uniform1i(U.com, campo ? 1 : rig ? 2 : 0); if (rig) gl.uniform3fv(U.rig, rig); if (campo) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, tex3(campo)); gl.uniform4fv(U.cg, [...campo.o, 1 / campo.h]); gl.uniform3fv(U.cn, campo.n); }
      const { est, foto } = pele, tx = (o, r) => { if (!o) return vazia; if (o.gl !== gl) { o.gl = gl; o.t = textura(o, r); } return o.t; };
      gl.uniform3fv(U.forro, lin(m.forro || '#8a8a8a')); gl.uniform1f(U.estl, est ? 1 : 0); gl.uniform4fv(U.estq, est ? [1 / est.L[0], 1 / est.L[1], est.o?.[0] || 0, est.o?.[1] || 0] : [1, 1, 0, 0]); gl.uniform1f(U.fotol, foto ? 1 : 0); gl.uniform3fv(U.malha, lin(pele.malha?.cor)); gl.uniform2fv(U.faixa, pele.malha?.faixa || [0, 0]); gl.uniform4fv(U.fq, foto?.q || [0, 0, 1, 1]);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tx(est, est?.espelho ? 'espelho' : 'sim')); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tx(foto)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.luz); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.ni, m.i32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
    }); gl.bindVertexArray(null);
  }
  function desenhar(itens, cam, w, h) { abrir(); if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; } pintar(itens, cam, w, h); return tela; }
  // mapa pequeno que diz qual peça está em cada ponto: serve para o toque e para o contorno do foco
  function mapa(itens, cam, w, h) {
    abrir(); if (!alvoId || alvoId.w !== w || alvoId.h !== h) { const f = gl.createFramebuffer(), t = gl.createTexture(), z = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); alvoId = { f, w, h }; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, alvoId.f); const b = new Uint8Array(w * h * 4), d = new Uint8Array(w * h), cx = itens.map(() => [w, h, 0, 0, 0]); try { pintar(itens, cam, w, h, true); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); } finally { gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = d[y * w + x] = b[((h - 1 - y) * w + x) * 4], c = cx[v - 1]; if (c) { c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.max(c[2], x + 1); c[3] = Math.max(c[3], y + 1); c[4]++; } }
    return { w, h, d, caixas: cx.map(c => c[4] ? c : null) };
  }
  // para onde o campo leva um ponto (a mesma conta da placa de vídeo)
  function levar({ n: [a, b, c], o, h, d }, x, y, z) {
    const s = x < 0 ? -1 : 1, p = Math.min(a - 1.001, Math.max(0, (Math.abs(x) - o[0]) / h)), q = Math.min(b - 1.001, Math.max(0, (y - o[1]) / h)), r = Math.min(c - 1.001, Math.max(0, (z - o[2]) / h)), i = p | 0, j = q | 0, k = r | 0, u = p - i, v = q - j, w = r - k, t = [0, 0, 0];
    for (let e = 0; e < 8; e++) { const g = (e & 1 ? u : 1 - u) * (e & 2 ? v : 1 - v) * (e & 4 ? w : 1 - w), l = (((k + (e >> 2)) * b + j + (e >> 1 & 1)) * a + i + (e & 1)) * 4; t[0] += d[l] * g; t[1] += d[l + 1] * g; t[2] += d[l + 2] * g; } t[0] *= s; return t;
  }
  function pontos(it) { // onde a peça fica depois de vestida; guardado, porque a câmera consulta vários ângulos
    if (it.pts) return it.pts; const { m, esc = [1, 1, 1], piv = [0, 0, 0], mov = [0, 0, 0], semManga, poe, campo, rig } = it, p = m.b.p, f = m.b.m, s = [0, 1, 2].map(k => (m.hi[k] - m.lo[k]) / 65535), r = [];
    for (let i = 0; i < m.n; i += 2) {
      if (semManga && f[i * 4 + 2] & 4) continue; const q = [0, 1, 2].map(k => m.lo[k] + p[i * 3 + k] * s[k]); if (poe && !(f[i * 4 + 2] & 4) && q[1] < poe[1]) continue; for (let k = 0; k < 3; k++) q[k] = piv[k] + (q[k] - piv[k]) * esc[k] + mov[k];
      if (campo) { const d = levar(campo, ...q); q[0] += d[0]; q[1] += d[1]; q[2] += d[2]; } else if (rig) { q[0] += Math.sign(q[0]) * rig[0]; q[1] += rig[1]; q[2] += rig[2]; } r.push(q[0], q[1], q[2]);
    } return it.pts = new Float32Array(r);
  }
  // tamanho dos itens vistos de um ângulo: [esquerda, base, direita, topo] em metros, a partir de um centro
  function extensao(itens, giro, alto, centro = [0, 0, 0]) {
    const { x, y, z } = eixos(giro, alto), r = [9, 9, -9, -9], D = 5.2, q = [0, 0, 0];
    for (const it of itens) { const p = pontos(it); for (let i = 0; i < p.length; i += 3) { for (let k = 0; k < 3; k++) q[k] = p[i + k] - centro[k]; const per = D / (D - dt(z, q)), a = dt(x, q) * per, b = dt(y, q) * per; if (a < r[0]) r[0] = a; if (a > r[2]) r[2] = a; if (b < r[1]) r[1] = b; if (b > r[3]) r[3] = b; } } return r;
  }
  const pacote = async nome => { const j = await pega(BASE + nome + '.json', r => r.json()); return { ...j, z: null, b: abreZip(j.z, j.t) }; };
  window.Roupa3D = { temGL, carregar, desenhar, mapa, extensao, levar, pacote, eixos, PANO, aoPerder, get gl() { return gl; } };
})();
