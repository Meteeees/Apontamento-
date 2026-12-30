# Calçados: forma do pé, cabedal, sola, língua, cadarço. Medidas em milímetros no desenho (x: calcanhar->bico, y: altura, z: para fora).
import sys
from detalhe import *; from baixo import tubo
from scipy.interpolate import PchipInterpolator as PI, CubicSpline
from scipy.ndimage import map_coordinates
CHAO = -.028
def solda(X, T, tol=2e-5):
    _, i, inv = np.unique(np.round(X / tol).astype(np.int64), axis=0, return_index=True, return_inverse=True); return X[i], inv.ravel()[T], inv.ravel()
def nsold(X, T): Xs, Ts, inv = solda(X, T); Ts = Ts[(Ts[:, 0] != Ts[:, 1]) & (Ts[:, 1] != Ts[:, 2]) & (Ts[:, 2] != Ts[:, 0])]; return normais(Xs, Ts)[inv]
def malha(G, uv, vira=False):
    n, m = G.shape[:2]; i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); b = a + m; T = np.concatenate([np.stack([a, b, a + 1], 1), np.stack([a + 1, b, b + 1], 1)]); T = T[:, [0, 2, 1]] if vira else T; return G.reshape(-1, 3), T, uv.reshape(-1, 2)
def curva(pts):
    '''curva suave por pontos, parâmetro 0..1 pelo comprimento'''
    p = ar(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; c = CubicSpline(d / d[-1], p); t = np.linspace(0, 1, 800); q = c(t); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; l /= l[-1]; return lambda s: np.stack([np.interp(s, l, q[:, k]) for k in range(q.shape[1])], -1)
def pch(tab): a = ar(tab, float); f = PI(a[:, 0], a[:, 1:] if a.shape[1] > 2 else a[:, 1]); return lambda t: f(np.clip(t, a[0, 0], a[-1, 0]))
LAT = [(0, 0), (5, 16), (20, 27.5), (52, 32.5), (92, 34), (132, 39), (172, 45.5), (203, 47), (232, 42.5), (258, 30.5), (276, 13.5), (282, -3)]
MED = [(0, 0), (5, -15), (20, -25.5), (52, -28.5), (92, -25.5), (128, -27), (163, -36), (195, -43.5), (221, -44.5), (246, -38), (266, -25.5), (278, -13), (282, -3)]
class Cabedal:
    '''superfície de fora do calçado em função de w (volta) e s (altura 0..1). w: 0 calcanhar, 0..1 lado de fora até o bico, 1..2 (ou -1..0) lado de dentro'''
    NT, NS = 301, 81
    def __init__(s, h0, borda, incl, lat=LAT, med=MED, cume=.75, saia=(10, 10), meio=None, cheio=(.55, .48), dz=-3.):
        s.h0 = pch(h0); s.cume = cume; s.G = {}; t = np.linspace(0, 1, s.NT); q = np.linspace(0, 1, 160)
        for l, c in ((1, lat), (-1, med)):
            O2 = curva(c)(t); O = np.stack([O2[:, 0], s.h0(O2[:, 0]), O2[:, 1]], 1); b = pch(borda)(t); b[:, 2] = b[:, 2] * l + dz * liso(.30, .60, t); R = b; d = O2 - R[:, [0, 2]]; dn = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
            tg = np.gradient(O2, axis=0); no = np.stack([-tg[:, 1], tg[:, 0]], 1) * l; no /= np.linalg.norm(no, axis=1, keepdims=True); k = liso(cume - .05, cume + .03, t)[:, None]; dir_ = no * (1 - k) + dn * k; dir_ /= np.linalg.norm(dir_, axis=1, keepdims=True); dir_[0] = [-1, 0]
            si = np.radians(pch(incl)(t)); tan1 = np.stack([dir_[:, 0] * np.cos(si), -np.sin(si), dir_[:, 1] * np.cos(si)], 1); m_ = np.gradient(R[:, 1], R[:, 0] + 1e-9 * np.arange(len(t))); m_ = np.where(t > cume, m_, 0); m_ = np.clip(np.interp(t, t[t > cume + .02], m_[t > cume + .02]), -1.2, 0); tan2 = np.stack([dn[:, 0], m_ * np.maximum(dn[:, 0], 0) - .03, dn[:, 1]], 1); tR = tan1 * (1 - k) + tan2 * k; tR /= np.linalg.norm(tR, axis=1, keepdims=True)
            a0 = np.radians(np.interp(t, [0, .3, .8, 1], [saia[0], saia[0], saia[1], saia[1]])); nk = np.where(t[:, None] > .9, dn, no); nk[0] = [-1, 0]; tO = np.stack([nk[:, 0] * np.sin(a0), np.cos(a0), nk[:, 1] * np.sin(a0)], 1); D = np.linalg.norm(R - O, axis=1); D1 = np.minimum(D, 1.18 * np.maximum(R[:, 1] - O[:, 1], 8))
            if meio is None: P1, P2 = O + tO * (cheio[0] * D1)[:, None], R + tR * (cheio[1] * D)[:, None]; B = lambda q: (1 - q) ** 3 * O[:, None] + 3 * (1 - q) ** 2 * q * P1[:, None] + 3 * (1 - q) * q ** 2 * P2[:, None] + q ** 3 * R[:, None]; C = B(q[None, :, None])
            else:
                M = pch(meio)(t); M[:, 2] = M[:, 2] * l + dz * liso(.30, .60, t); d1, d2 = np.linalg.norm(M - O, axis=1)[:, None], np.linalg.norm(R - M, axis=1)[:, None]; tM = (R - O); tM = tM / np.linalg.norm(tM, axis=1, keepdims=True); kk = liso(cume + .02, cume + .16, t)[:, None]; h = lambda A, Bb, ta, tb, x: (2 * x ** 3 - 3 * x ** 2 + 1) * A[:, None] + (x ** 3 - 2 * x ** 2 + x) * ta[:, None] + (-2 * x ** 3 + 3 * x ** 2) * Bb[:, None] + (x ** 3 - x ** 2) * tb[:, None]
                x = q[:80, None][None] / q[79]; C1 = h(O, M, tO * d1 * 1.25, tM * d1 * 1.0, x); C2 = h(M, R, tM * d2 * 1.0, -tR * d2 * 1.0, x); C = np.concatenate([C1[:, :-1], C2], 1); P1, P2 = O + tO * (cheio[0] * D1)[:, None], R + tR * (cheio[1] * D)[:, None]; q2 = np.linspace(0, 1, C.shape[1])[None, :, None]; Bz = (1 - q2) ** 3 * O[:, None] + 3 * (1 - q2) ** 2 * q2 * P1[:, None] + 3 * (1 - q2) * q2 ** 2 * P2[:, None] + q2 ** 3 * R[:, None]; C = C * (1 - kk[..., None]) + Bz * kk[..., None]
            L = np.concatenate([np.zeros((len(t), 1)), np.cumsum(np.linalg.norm(np.diff(C, axis=1), axis=2), axis=1)], 1); S = np.linspace(0, 1, s.NS); G = np.stack([np.stack([np.interp(S * L[i, -1], L[i], C[i, :, k]) for k in range(3)], 1) for i in range(len(t))]); s.G[l] = (G, L[:, -1])
        A, B = s.G[1], s.G[-1]; s.A = np.concatenate([B[0][::-1][:-1], A[0], B[0][::-1][1:]]); s.L = np.concatenate([B[1][::-1][:-1], A[1], B[1][::-1][1:]]); s.W = np.linspace(-1, 2, len(s.A)); du = np.linalg.norm(np.diff(s.A, axis=0), axis=2).mean(1); u = np.r_[0, np.cumsum(du)]; s.U = u - np.interp(0, s.W, u)
        s.A = s.A * 1e-3; s.L = s.L * 1e-3; s.U = s.U * 1e-3; gw, gs = np.gradient(s.A, axis=0), np.gradient(s.A, axis=1); n = np.cross(gw, gs); n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-12); n = n * np.sign((n[len(n) // 2 - 60, 10] * [0, 0, 1]).sum()); s.Nn = n
    def _c(s, w, h): w, h = np.broadcast_arrays(ar(w, float), ar(h, float)); return [((w + 1) / 3 * (len(s.W) - 1)).ravel(), (np.clip(h, 0, 1) * (s.NS - 1)).ravel()], w.shape
    def P(s, w, h, sobe=0.):
        c, sh = s._c(w, h); f = lambda A: np.stack([map_coordinates(A[..., k], c, order=1, mode='nearest') for k in range(3)], -1); p, n = f(s.A), f(s.Nn); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); return (p + n * np.broadcast_to(ar(sobe, float), sh).ravel()[:, None]).reshape(sh + (3,))
    def N(s, w, h): c, sh = s._c(w, h); n = np.stack([map_coordinates(s.Nn[..., k], c, order=1, mode='nearest') for k in range(3)], -1); return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)).reshape(sh + (3,))
    def uv(s, w, h): w, h = np.broadcast_arrays(ar(w, float), ar(h, float)); return np.stack([np.interp(w, s.W, s.U), h * np.interp(w, s.W, s.L)], -1)
class Par:
    '''guarda as malhas do pé esquerdo e do direito (espelhado)'''
    def __init__(s, nome, afasta=.150, recuo=.066, chao=CHAO): s.m = Modelo(nome); s.a, s.r, s.c = afasta, recuo, chao; s.n = 0
    def leva(s, P, l, v=False): W = np.stack([(P[..., 2] + (0 if v else s.a)) * l, P[..., 1] + (0 if v else s.c), P[..., 0] - (0 if v else s.r)], -1); return W
    def duro(s, X, T, uv, mat, relevo=None, escala=1., N=None):
        N = nsold(X, T) if N is None else N; r = []
        for l in (1, -1): s.m.duro(s.leva(X, l), T[:, [0, 2, 1]] if l > 0 else T, uv, mat, N=s.leva(N, l, True), relevo=relevo, escala=escala); r.append(len(s.m.partes) - 1)
        return r
    def linhas(s, f): s.m.linhas([f(l) for l in (1, -1)])
def fora(X, T, c):
    '''vira os triângulos para fora de um ponto/linha central'''
    n = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); d = X[T].mean(1) - c; return T if (n * d).sum() > 0 else T[:, [0, 2, 1]]
def adensa(pts, n): return np.unique(np.concatenate([np.linspace(a, b, k + 1) for (a, b), k in zip(zip(pts[:-1], pts[1:]), n)]))
def cabedal(par, C, mat, relevo, ws, ns=22, roda=(4.2, 1.3), fundo_mat=3, cano=.47):
    '''malha de fora + dobra da borda + forro'''
    r = []; sg = 1 - (1 - np.linspace(0, 1, ns)) ** 1.15
    for a, b in ((-1, 0), (0, 1)):
        w = ws[(ws >= a - 1e-9) & (ws <= b + 1e-9)]; G = C.P(w[:, None], sg[None]); uv = C.uv(w[:, None], sg[None]); X, T, U = malha(G, uv); r.append((X, T, U))
    Xa = np.concatenate([q[0] for q in r]); Ta = np.concatenate([r[0][1], r[1][1] + len(r[0][0])]); Na = nsold(Xa, Ta); cen = ar([.12, .05, 0]); Tf = fora(Xa, Ta, cen); fl = not np.array_equal(Tf, Ta); Na = -Na if fl else Na; k = len(r[0][0]); ids = []
    for (X, T, U), N in zip(r, (Na[:k], Na[k:])): ids.append(par.duro(X, T[:, [0, 2, 1]] if fl else T, U, mat, relevo, N=N))
    # borda: rolo e forro
    for a, b in ((-1, 0), (0, 1)):
        w = ws[(ws >= a - 1e-9) & (ws <= b + 1e-9)]; w = w[abs(w) <= C.cume + 1e-6]; E = C.P(w, 1.); n = C.N(w, 1.); up = C.P(w, 1.) - C.P(w, .96); up /= np.linalg.norm(up, axis=1, keepdims=True); rr = (np.where(abs(w) < cano - .02, roda[0], np.interp(abs(w), [cano - .02, cano + .02], [roda[0], roda[1]])) * 1e-3)[:, None]; L = np.interp(w, C.W, C.L); an = np.linspace(0, np.pi, 7); linhas_ = [E - n * rr + n * rr * np.cos(x) + up * rr * np.sin(x) * .9 for x in an]
        for h in (.90, .72, .45, .1): linhas_.append(C.P(w, h) - C.N(w, h) * (2 * rr * np.interp(h, [.1, .9], [.55, 1.])))
        G = np.stack(linhas_, 1); d = np.concatenate([np.zeros((len(w), 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), axis=1)], 1); uv = np.stack([np.repeat(np.interp(w, C.W, C.U)[:, None], G.shape[1], 1), d], -1); X, T, U = malha(G, uv); nn = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); q = np.repeat((n)[:, None], G.shape[1], 1).reshape(-1, 3); jj = (T[:, 0] % G.shape[1]) < 2; T = T if (nn[jj] * q[T[jj, 0]]).sum() > 0 else T[:, [0, 2, 1]]; par.duro(X, T, U, fundo_mat, None, escala=.5)
    return ids
def remendo(par, C, w, s0, s1, mat, alt=.0011, relevo=None, n=12, bisel=.0007, escala=1.):
    '''peça de couro costurada por cima: w (n,), alturas s0(w)..s1(w)'''
    w = ar(w, float); a = s0(w) if callable(s0) else np.full(len(w), s0); b = s1(w) if callable(s1) else np.full(len(w), s1); L = np.interp(w, C.W, C.L); e = bisel / np.maximum((b - a) * L, 2.5 * bisel); q = np.r_[0, np.linspace(0, 1, n), 1]; S_ = np.stack([np.where(q == 0, 0, 1) * 1.] * len(w)); H = []
    for i, k in enumerate(q): f = e if i == 1 else (1 - e if i == len(q) - 2 else np.full(len(w), k)); H.append(a + (b - a) * f)
    H = np.stack(H, 1); ds = bisel / max(np.interp(w[1], C.W, C.U) - np.interp(w[0], C.W, C.U), 1e-5); W = np.repeat(w[:, None], H.shape[1], 1); alto = np.full(H.shape, alt); alto[:, 0] = alto[:, -1] = alto[0] = alto[-1] = -.0003; w2 = np.r_[w[0], w[0] + (w[1] - w[0]) * min(ds, .4), w[1:-1], w[-1] - (w[-1] - w[-2]) * min(ds, .4), w[-1]]; f = lambda A: np.stack([np.interp(w2, w, A[:, j]) for j in range(A.shape[1])], 1); H = f(H); W = np.repeat(w2[:, None], H.shape[1], 1); alto = np.full(H.shape, alt); alto[:, 0] = alto[:, -1] = -.0003; alto[0] = alto[-1] = -.0003
    X, T, U = malha(C.P(W, H, alto), C.uv(W, H)); n_ = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); T = T if (n_ * C.N(W, H).reshape(-1, 3)[T[:, 0]]).sum() > 0 else T[:, [0, 2, 1]]; return par.duro(X, T, U, mat, relevo, escala=escala)
def contorno(lat=LAT, med=MED, n=150):
    a, b = curva(lat)(np.linspace(0, 1, n)), curva(med)(np.linspace(0, 1, n)); p = np.concatenate([a, b[::-1][1:]]); return p
def sola(par, perfil, mat, relevo=None, lat=LAT, med=MED, n=74, escala=1., tampa=True, xs=None):
    '''perfil(x) -> lista [(para fora, altura)] em mm, de cima para baixo'''
    c = contorno(lat, med, 400); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; t = np.linspace(0, d[-1], 2 * n + 1); p = np.stack([np.interp(t, d, c[:, k]) for k in (0, 1)], 1); g = np.roll(p[:-1], -1, 0) - np.roll(p[:-1], 1, 0); g = np.r_[g, g[:1]]; no = np.stack([-g[:, 1], g[:, 0]], 1); no /= np.linalg.norm(no, axis=1, keepdims=True); no = no * np.sign((no[30] * (p[30] - [130, 0])).sum()); G = []
    for i in range(len(p)): pf = ar(perfil(p[i, 0], p[i, 1]), float); q = p[i] + no[i] * pf[:, :1]; G.append(np.stack([q[:, 0], pf[:, 1], q[:, 1]], 1))
    G = ar(G) * 1e-3; dv = np.concatenate([np.zeros((len(G), 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), axis=1)], 1); uv = np.stack([np.repeat((t * 1e-3)[:, None], G.shape[1], 1), dv], -1); X, T, U = malha(G, uv); T = fora(X, T, ar([.13, .015, 0])); r = par.duro(X, T, U, mat, relevo, escala=escala)
    if tampa: # fundo
        k = G[:-1, -1]; cx = np.clip(k[:, 0], .03, .25); cz_ = np.interp(cx, [.03, .14, .25], [0, .004, -.002]); ce = np.stack([cx, k[:, 1], cz_], 1); G2 = np.stack([np.r_[k, k[:1]], np.r_[ce, ce[:1]]], 1); X, T, U = malha(G2, G2[..., [0, 2]]); T = T if np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]])[:, 1].sum() < 0 else T[:, [0, 2, 1]]; par.duro(X, T, U, mat, None, escala=.12)
    return r
def palmilha(par, C, mat, sobe=2.):
    t = np.linspace(0, 1, 40); a, b = C.P(t, .03), C.P(-t, .03); q = np.linspace(0, 1, 9)[None, :, None]; G = a[:, None] * (1 - q) + b[:, None] * q; G[..., 1] += sobe * 1e-3 + .0025 * (2 * q[..., 0] - 1) ** 4; X, T, U = malha(G, G[..., [0, 2]]); T = T if np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]])[:, 1].sum() > 0 else T[:, [0, 2, 1]]; par.duro(X, T, U, mat, None, escala=.4)
def lingua(par, centro, larg, mat, esp=5.5, raio=34., relevo=None, dz=-3., escala=.9, ncirc=24, ponta=.13, n=26):
    '''tira acolchoada: centro [(x, y)], larg [meia largura]'''
    q = np.linspace(0, 1, n); tt = 1 - (1 - q) ** 1.7; c = curva([(x, y, 0) for x, y in centro])(tt); w = PI(np.linspace(0, 1, len(larg)), larg)(tt); t = np.gradient(c, tt, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); nn_ = np.stack([-t[:, 1], t[:, 0], 0 * t[:, 0]], 1); nn_ = nn_ * np.sign(nn_[8, 1]); a = np.linspace(0, 2 * np.pi, ncirc + 1); co, si = np.cos(a), np.sin(a); f = np.clip((tt - (1 - ponta)) / ponta, 0, 1); w = w * (1 - f ** 2.6) ** (1 / 2.6); w = np.maximum(w, 1.2); e = esp * np.interp(tt, [0, .5, 1], [.7, 1, 1]) * np.sqrt(np.maximum(1 - f ** 6, .05))
    cx = np.sign(co) * abs(co) ** .75; cy = np.sign(si) * abs(si) ** .8; Z = w[:, None] * cx; O = e[:, None] / 2 * cy; drop = raio * (1 - np.sqrt(np.maximum(1 - (Z / raio) ** 2, .05))); G = c[:, None] + nn_[:, None] * (O - drop)[..., None]; G[..., 2] += Z + dz; G = G * 1e-3; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))] * 1e-3; pc = np.r_[0, np.cumsum(np.hypot(np.diff(cx) * w[8], np.diff(cy) * 3))] * 1e-3; uv = np.stack([np.repeat(l[:, None], len(a), 1), np.repeat(pc[None], len(l), 0)], -1); X, T, U = malha(G, uv); cc = np.repeat((c + nn_ * (-3))[:, None], len(a), 1).reshape(-1, 3) * 1e-3; k = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); T = T if (k * (X[T].mean(1) - cc[T[:, 0]])).sum() > 0 else T[:, [0, 2, 1]]; par.duro(X, T, U, mat, relevo, escala=escala); return l[-1]
def fita(par, P, lado_, nor, mat, larg=3.4, esp=.85, seg=8, ponta=False):
    '''cadarço chato: caminho P, direção da largura e normal por ponto'''
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False); co, si = np.cos(a), np.sin(a); cx, cy = np.sign(co) * abs(co) ** .6, np.sign(si) * abs(si) ** .8; P, lado_, nor = ar(P), ar(lado_), ar(nor); G = P[:, None] + lado_[:, None] * (cx * larg * 1e-3)[None, :, None] + nor[:, None] * (cy * esp * 1e-3)[None, :, None]; nn = lado_[:, None] * (cx * .25)[None, :, None] + nor[:, None] * cy[None, :, None]; nn /= np.linalg.norm(nn, axis=2, keepdims=True); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = len(P); i, j = np.meshgrid(np.arange(n - 1), np.arange(seg), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (j + 1) % seg; T = np.concatenate([np.stack([i * seg + j, i * seg + k, (i + 1) * seg + j], 1), np.stack([i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j], 1)]); V, Nn = G.reshape(-1, 3), nn.reshape(-1, 3); K = np.stack([np.tile(cx * larg * 1e-3, n), np.repeat(l, seg)], 1)
    q = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (q * Nn[T[:, 0]]).sum() > 0 else T[:, [0, 2, 1]]
    G = np.concatenate([G, G[:, :1]], 1); nn = np.concatenate([nn, nn[:, :1]], 1); pc = np.r_[0, np.cumsum(np.hypot(np.diff(np.r_[cx, cx[:1]]) * larg, np.diff(np.r_[cy, cy[:1]]) * esp))] * 1e-3; uv = np.stack([np.repeat(l[:, None], seg + 1, 1), np.repeat(pc[None], n, 0)], -1); X, T, U = malha(G, uv); Nn = nn.reshape(-1, 3); q = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); T = T if (q * Nn[T[:, 0]]).sum() > 0 else T[:, [0, 2, 1]]; return par.duro(X, T, U, mat, None, escala=1.3, N=Nn)
def perto_luz(m, W, N):
    '''luz emprestada: ponto do atlas da superfície mais próxima com normal parecida'''
    if not hasattr(m, 'arv'):
        A, B, C_ = [], [], []
        for p in m.partes: A.append(p['X']); B.append(p['at']); C_.append(p['Nu'])
        m.arv = (cKDTree(np.concatenate(A)), np.concatenate(B), np.concatenate(C_))
    t, at, nn = m.arv; d, i = t.query(W, k=24); s = d + .012 * (1 - (nn[i] * N[:, None]).sum(2)); j = i[np.arange(len(W)), s.argmin(1)]; return at[j]
def anel(par, C, w, s, mat, raio=.0028, alt=.0010, sobe=.0011, furo=None):
    P, n = C.P(ar([w]), ar([s]))[0], C.N(ar([w]), ar([s]))[0]; x = np.cross(n, [0, 1., 0]); x /= np.linalg.norm(x); y = np.cross(n, x); V, T = disco(raio, alt, seg=10, perfil=[(.52, .3), (.66, 1.), (.92, .75), (1., 0)]); W = P + n * sobe + V[:, :1] * x + V[:, 1:2] * y + V[:, 2:] * n; q = np.cross(W[T[:, 1]] - W[T[:, 0]], W[T[:, 2]] - W[T[:, 0]]); T = T if (q @ n).sum() > 0 else T[:, [0, 2, 1]]; mt = np.full(len(W), mat)
    F, FT = disco(raio * .56, 0, seg=6, perfil=[(0, 0), (1, 0)]); F = P + n * (sobe + .0002) + F[:, :1] * x + F[:, 1:2] * y; q = np.cross(F[FT[:, 1]] - F[FT[:, 0]], F[FT[:, 2]] - F[FT[:, 0]]); FT = FT if (q @ n).sum() > 0 else FT[:, [0, 2, 1]]; T = np.concatenate([T, FT + len(W)]); b = len(W); W = np.concatenate([W, F]); mt = np.r_[mt, np.full(len(F), furo if furo is not None else mat)]; NN = np.concatenate([normais(W[:b], T[(T < b).all(1)]), np.tile(n, (len(F), 1))])
    par.linhas(lambda l: lambda m: (par.leva(W, l), par.leva(NN, l, True), perto_luz(m, par.leva(W, l), par.leva(NN, l, True)), np.zeros((len(W), 2)), mt, .5, par.leva(W, l)[:, :2], 0, T[:, [0, 2, 1]] if l > 0 else T))
def costura(par, ids, c, mat, larg=.0011, alt=.0006): par.linhas(lambda l: pesponto(ids[0 if l > 0 else 1], 0, ar(c), mat, larg, alt, .004))
def linha_ws(C, w, s, n=60): '''curva do desenho (w, s) no molde'''; w, s = ar(w, float), ar(s, float); t = np.linspace(0, 1, len(w)); q = np.linspace(0, 1, n); return C.uv(PI(t, w)(q) if len(w) > 2 else np.interp(q, t, w), PI(t, s)(q) if len(s) > 2 else np.interp(q, t, s))
def cadarco(par, C, pares, s_, mat, sobe=1.5, arco=4., larg=3.4, dy=0., esp=.85):
    '''tiras retas entre os ilhoses, passando por cima da língua'''
    for w in pares:
        A, B = C.P(ar([w]), ar([s_]))[0], C.P(ar([-w]), ar([s_]))[0]; na, nb = C.N(ar([w]), ar([s_]))[0], C.N(ar([-w]), ar([s_]))[0]; ea, eb = C.P(ar([w]), ar([1.]))[0], C.P(ar([-w]), ar([1.]))[0]; f = C.P(ar([w + .02]), ar([1.]))[0] - C.P(ar([w - .02]), ar([1.]))[0]; f2 = C.P(ar([-w - .02]), ar([1.]))[0] - C.P(ar([-w + .02]), ar([1.]))[0]; fr = f / np.linalg.norm(f) + f2 / np.linalg.norm(f2); fr /= np.linalg.norm(fr); m_ = (ea + eb) / 2; up = np.cross(B - A, fr); up /= np.linalg.norm(up); up = up if up[1] > 0 else -up; b = sobe * 1e-3; pts = ar([A - na * .0010, A + na * b + (ea - A) * .10, ea + (na + up) / 2 * b * 1.25, m_ + up * (arco * 1e-3 + b), eb + (nb + up) / 2 * b * 1.25, B + nb * b + (eb - B) * .10, B - nb * .0010]); c = curva(pts)(np.linspace(0, 1, 15)); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); la = fr - t * (t @ fr)[:, None]; la /= np.linalg.norm(la, axis=1, keepdims=True); nr = np.cross(t, la); nr = nr * np.sign(nr[7, 1]); fita(par, c, la, nr, mat, larg, esp)
