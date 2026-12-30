import numpy as np, ctypes as C, os
from PIL import Image
L = C.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'libtecido.so'))
f32 = lambda a: np.ascontiguousarray(a, np.float32); i32 = lambda a: np.ascontiguousarray(a, np.int32); pt = lambda a: a.ctypes.data_as(C.c_void_p) if a is not None else None
def sdf(v, t, h=.005, folga=.12):
    v, t = f32(v), i32(t); o = v.min(0) - folga; n = np.ceil((v.max(0) + folga - o) / h).astype(np.int32) + 1; out = np.empty((n[2], n[1], n[0]), np.float32); o = f32(o)
    L.sdf(pt(v), len(v), pt(t), len(t), pt(o), C.c_float(h), pt(n), pt(out)); return dict(d=out, o=o, h=h, n=n)
def raios(v, t, O, D):
    v, t, O, D = f32(v), i32(t), f32(O), f32(D); tri = np.empty(len(O), np.int32); uv = np.zeros((len(O), 3), np.float32); L.raios(pt(v), len(v), pt(t), len(t), pt(O), pt(D), C.c_long(len(O)), pt(tri), pt(uv)); return tri, uv
def luz(v, t, P, N, lob, raios=64, desloca=.0008, alcance=10.):
    v, t, P, N, lob = f32(v), i32(t), f32(P), f32(N), f32(lob); out = np.zeros((len(P), len(lob)), np.float32); ceu = np.zeros(len(P), np.float32)
    L.luz(pt(v), len(v), pt(t), len(t), pt(P), pt(N), C.c_long(len(P)), pt(lob), len(lob), raios, C.c_float(desloca), C.c_float(alcance), pt(out), pt(ceu)); return out, ceu
def perto(v, t, P):
    v, t, P = f32(v), i32(t), f32(P); tri = np.empty(len(P), np.int32); q = np.empty((len(P), 3), np.float32); d = np.empty(len(P), np.float32); L.perto(pt(v), len(v), pt(t), len(t), pt(P), C.c_long(len(P)), pt(tri), pt(q), pt(d)); return tri, q, d
def normais(v, t):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; n = np.cross(b - a, c - a); r = np.zeros_like(v, dtype=np.float64)
    for k in range(3): np.add.at(r, t[:, k], n)
    return (r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-20)).astype(np.float32)
def lobo(az, el, k, i): a, e = np.radians(az), np.radians(el); return [np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e), k, i]
def ver(v, t, arq, giro=20, alto=6, w=700, h=900, centro=None, altura=None, raio=48, cor=(.62, .6, .58), fundo=(.80, .66, .87), cores=None, persp=5.):
    '''foto rápida: câmera em volta do objeto'''
    v = np.asarray(v, np.float64); t = np.asarray(t); c = (v.min(0) + v.max(0)) / 2 if centro is None else np.array(centro, float); H = (np.ptp(v[:, 1]) * 1.12 if altura is None else altura); N = normais(v, t)
    a, e = np.radians(giro), np.radians(alto); zc = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); xc = np.array([np.cos(a), 0, -np.sin(a)]); yc = np.cross(zc, xc)
    s = 2; W2, H2 = w * s, h * s; X, Y = np.meshgrid((np.arange(W2) + .5) / H2 * H - H * w / h / 2, H / 2 - (np.arange(H2) + .5) / H2 * H); alvo = c + X.reshape(-1, 1) * xc + Y.reshape(-1, 1) * yc; O = c + zc * persp; D = alvo - O; D /= np.linalg.norm(D, axis=1, keepdims=True)
    tri, uv = raios(v, t, np.broadcast_to(O, D.shape), D); ok = tri >= 0; T = t[tri[ok]]; b = uv[ok]; b0 = 1 - b[:, 0] - b[:, 1]; P = v[T[:, 0]] * b0[:, None] + v[T[:, 1]] * b[:, :1] + v[T[:, 2]] * b[:, 1:2]; n = N[T[:, 0]] * b0[:, None] + N[T[:, 1]] * b[:, :1] + N[T[:, 2]] * b[:, 1:2]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    vira = (n * D[ok]).sum(1) > 0; n[vira] *= -1
    lob = [lobo(giro - 38, 42, 9, 3.6), lobo(giro + 55, 25, 4, .8), lobo(giro + 160, 35, 6, 1.2), lobo(0, 90, 1., .75)]; l, _ = luz(v, t, P, n, lob, raio); E = l.sum(1)
    alb = np.array(cor)[None] if cores is None else cores[T[:, 0]] * b0[:, None] + cores[T[:, 1]] * b[:, :1] + cores[T[:, 2]] * b[:, 1:2]; im = np.tile(np.array(fundo), (W2 * H2, 1)); im[ok] = alb * E[:, None] * .78; im = np.clip(im, 0, 1).reshape(H2, W2, 3); im = im.reshape(h, s, w, s, 3).mean((1, 3)); im = np.where(im <= .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055)
    r = Image.fromarray((im * 255).astype(np.uint8)); 
    if arq: r.save(arq)
    return r
def lado(ims, arq): 
    r = Image.new('RGB', (sum(i.width for i in ims), max(i.height for i in ims))); x = 0
    for i in ims: r.paste(i, (x, 0)); x += i.width
    r.save(arq)
