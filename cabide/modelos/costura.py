# Moldes: painéis 2D em metros, costurados pela borda, vestidos no manequim e simulados.
import numpy as np, ctypes as C, time
from scipy.spatial import Delaunay
from nucleo import *
ar = np.array
def cz(a, b): return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
def bez(*p, n=60):
    p = ar(p, float); t = np.linspace(0, 1, n)[:, None]
    while len(p) > 1 and p.ndim == 2 and p.shape[0] <= 4:
        if len(p) == 3: return (1 - t) ** 2 * p[0] + 2 * t * (1 - t) * p[1] + t ** 2 * p[2]
        if len(p) == 4: return (1 - t) ** 3 * p[0] + 3 * t * (1 - t) ** 2 * p[1] + 3 * t ** 2 * (1 - t) * p[2] + t ** 3 * p[3]
        return (1 - t) * p[0] + t * p[1]
def reta(a, b): return bez(a, b, n=2)
def junto(*c): return np.concatenate([c[0]] + [x[1:] for x in c[1:]])
def comp(c): return np.linalg.norm(np.diff(c, axis=0), axis=1).sum()
def amostra(c, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; q = np.linspace(0, s[-1], n + 1); return np.stack([np.interp(q, s, c[:, k]) for k in (0, 1)], 1)
def dentro(P, poly):
    x, y = P[:, 0], P[:, 1]; r = np.zeros(len(P), bool); a = poly; b = np.roll(poly, -1, 0)
    for (x1, y1), (x2, y2) in zip(a, b):
        if y1 == y2: continue
        c = (y1 > y) != (y2 > y); r ^= c & (x < (x2 - x1) * (y - y1) / (y2 - y1) + x1)
    return r
def dist_seg(P, poly):
    a = poly; b = np.roll(poly, -1, 0); d = np.full(len(P), 1e9)
    for p, q in zip(a, b):
        e = q - p; L2 = e @ e
        if L2 < 1e-14: continue
        t = np.clip(((P - p) @ e) / L2, 0, 1); d = np.minimum(d, np.linalg.norm(P - p - t[:, None] * e, axis=1))
    return d
class Painel:
    '''arestas: [(nome, curva)] em volta, uma emendando na outra; por: função (P2d)->3D; mat: material'''
    def __init__(s, nome, arestas, por, mat='pano', **k): s.nome = nome; s.ar = arestas; s.por = por; s.mat = mat; s.op = k
class Peca:
    def __init__(s, paineis, costuras, h, semente=1):
        rng = np.random.default_rng(semente); n = {}
        for p in paineis:
            for a, c in p.ar: n[p.nome, a] = max(1, int(round(comp(c) / h)))
        pais = {k: k for k in n}
        def r(k):
            while pais[k] != k: k = pais[k]
            return k
        for (a, b, *_) in costuras: pais[r(a[:2])] = r(b[:2])
        g = {}
        for k in n: g.setdefault(r(k), []).append(k)
        for ks in g.values():
            m = max(n[k] for k in ks) if len(ks) > 1 else n[ks[0]]
            for k in ks: n[k] = m
        V2, T, pid, base, borda = [], [], [], 0, {}; pos = []
        for ip, p in enumerate(paineis):
            B, ids = [], {}
            for a, c in p.ar: q = amostra(c, n[p.nome, a]); ids[a] = (len(B), len(q)); B += list(q[:-1])
            B = ar(B); nb = len(B); 
            for a, (i, m) in ids.items(): borda[p.nome, a] = base + (np.arange(i, i + m) % nb)
            lo, hi = B.min(0), B.max(0); hy = h * .866; gy = np.arange(lo[1] + hy * .5, hi[1], hy); pts = np.concatenate([np.stack([np.arange(lo[0] - h + (k % 2) * h / 2, hi[0] + h, h), np.full(len(np.arange(lo[0] - h + (k % 2) * h / 2, hi[0] + h, h)), y)], 1) for k, y in enumerate(gy)]) if len(gy) else np.zeros((0, 2))
            if len(pts): pts = pts + rng.uniform(-.13, .13, pts.shape) * h; pts = pts[dentro(pts, B)]; pts = pts[dist_seg(pts, B) > .55 * h] if len(pts) else pts
            A = np.concatenate([B, pts]) if len(pts) else B; D = Delaunay(A + rng.uniform(-1e-7, 1e-7, A.shape)).simplices; ce = A[D].mean(1); a2 = cz(A[D[:, 1]] - A[D[:, 0]], A[D[:, 2]] - A[D[:, 0]]); D = D[dentro(ce, B) & (abs(a2) > 1e-9 + .003 * h * h)]; a2 = cz(A[D[:, 1]] - A[D[:, 0]], A[D[:, 2]] - A[D[:, 0]]); D[a2 < 0] = D[a2 < 0][:, ::-1]
            V2.append(A); T.append(D + base); pid.append(np.full(len(D), ip)); pos.append(p.por(A)); base += len(A)
        s.uv = np.concatenate(V2); s.tuv = np.concatenate(T); s.pid = np.concatenate(pid); P = np.concatenate(pos); s.paineis = paineis; s.vp = np.concatenate([np.full(len(a), i) for i, a in enumerate(V2)])
        U = np.arange(base)
        def f(i):
            while U[i] != i: U[i] = U[U[i]]; i = U[i]
            return i
        s.cost = []
        for c in costuras:
            a, b = c[0], c[1]; ia, ib = borda[a[0], a[1]], borda[b[0], b[1]]
            if len(c) > 2 and c[2]: ib = ib[::-1]
            else:
                # escolhe o sentido que casa melhor no espaço
                if np.linalg.norm(P[ia] - P[ib], axis=1).sum() > np.linalg.norm(P[ia] - P[ib[::-1]], axis=1).sum(): ib = ib[::-1]
            for i, j in zip(ia, ib): U[f(j)] = f(i)
            s.cost.append((ia, ib))
        R = ar([f(i) for i in range(base)]); un, inv = np.unique(R, return_inverse=True); s.v3 = inv; m = np.zeros((len(un), 3)); q = np.zeros(len(un)); np.add.at(m, inv, P); np.add.at(q, inv, 1); s.X = m / q[:, None]; s.T = inv[s.tuv]; s.borda = {k: inv[b] for k, b in borda.items()}; s.bordauv = borda; s.V = np.zeros_like(s.X); s.h = h
        ruim = (s.T[:, 0] == s.T[:, 1]) | (s.T[:, 1] == s.T[:, 2]) | (s.T[:, 0] == s.T[:, 2]); s.T, s.tuv, s.pid = s.T[~ruim], s.tuv[~ruim], s.pid[~ruim]
        s.X += rng.normal(0, .0006, s.X.shape); s.orienta()
    def orienta(s):
        # deixa todos os painéis com a normal para fora: propaga por vizinhança (a costura liga os painéis)
        e = {}; 
        for t, (a, b, c) in enumerate(s.T):
            for i, j in ((a, b), (b, c), (c, a)): e.setdefault((min(i, j), max(i, j)), []).append((t, i < j))
        viz = [[] for _ in s.T]
        for l in e.values():
            if len(l) == 2: (t, x), (u, y) = l; viz[t].append((u, x == y)); viz[u].append((t, x == y))
        vira = np.full(len(s.T), -1)
        for t0 in range(len(s.T)):
            if vira[t0] >= 0: continue
            vira[t0] = 0; pil = [t0]; grupo = [t0]
            while pil:
                t = pil.pop()
                for u, troca in viz[t]:
                    if vira[u] < 0: vira[u] = vira[t] ^ troca; pil.append(u); grupo.append(u)
        T = s.T.copy(); U = s.tuv.copy(); T[vira == 1] = T[vira == 1][:, [0, 2, 1]]; U[vira == 1] = U[vira == 1][:, [0, 2, 1]]; s.T, s.tuv = T, U
        if getattr(s, 'fora', None) is not None: ref = s.fora(s.X[s.T].mean(1))
        else: c = s.X.mean(0); ref = s.X[s.T].mean(1) - c; ref[:, 1] *= .1
        n = np.cross(s.X[s.T[:, 1]] - s.X[s.T[:, 0]], s.X[s.T[:, 2]] - s.X[s.T[:, 0]])
        if (n * ref).sum() < 0: s.T = s.T[:, [0, 2, 1]]; s.tuv = s.tuv[:, [0, 2, 1]]
    def subdivide(s):
        if not hasattr(s, 'g0'): s.g0 = dict(T=s.T.copy(), tuv=s.tuv.copy(), pid=s.pid.copy(), nx=len(s.X), nu=len(s.uv), v3=s.v3.copy(), vp=s.vp.copy(), borda={k: b.copy() for k, b in s.borda.items()}, bordauv={k: b.copy() for k, b in s.bordauv.items()})
        def meio(T, n):
            e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, i = np.unique(e, axis=0, return_inverse=True); i = i.reshape(3, -1); return u, np.concatenate([np.stack([T[:, 0], n + i[0], n + i[2]], 1), np.stack([n + i[0], T[:, 1], n + i[1]], 1), np.stack([n + i[2], n + i[1], T[:, 2]], 1), np.stack([n + i[0], n + i[1], n + i[2]], 1)])
        eu, Tu = meio(s.tuv, len(s.uv)); e3, T3 = meio(s.T, len(s.X)); nu = len(s.uv); v3n = np.empty(len(eu), int)
        m3 = {tuple(x): len(s.X) + k for k, x in enumerate(e3)}
        for k, (a, b) in enumerate(eu): i, j = s.v3[a], s.v3[b]; v3n[k] = m3[min(i, j), max(i, j)]
        nb = {}
        for k, b in s.bordauv.items():
            mm = {tuple(x): nu + q for q, x in enumerate(eu)} if not nb else mm; r = [b[0]]
            for a, c in zip(b[:-1], b[1:]): r += [mm.get((min(a, c), max(a, c)), a), c]
            nb[k] = ar(r)
        s.vp = np.r_[s.vp, s.vp[eu[:, 0]]]; s.uv = np.concatenate([s.uv, s.uv[eu].mean(1)]); s.v3 = np.r_[s.v3, v3n]; s.X = np.concatenate([s.X, s.X[e3].mean(1)]); s.V = np.concatenate([s.V, s.V[e3].mean(1)]); s.tuv = Tu; s.T = T3; s.pid = np.tile(s.pid, 4); s.h /= 2; s.bordauv = nb; s.borda = {k: s.v3[b] for k, b in nb.items()}
PANOS = { # densidade kg/m², trama, urdume, viés (N/m), dobra (N·m)
  'malha': (.18, 260, 320, 90, 9e-6), 'tricoline': (.12, 700, 700, 60, 1.3e-5), 'sarja': (.27, 900, 900, 110, 4.5e-5), 'jeans': (.40, 1200, 1200, 170, 1.1e-4), 'moletom': (.32, 340, 380, 150, 6.5e-5), 'trico': (.30, 200, 240, 110, 5e-5),
  'la': (.27, 900, 900, 90, 5.5e-5), 'nylon': (.12, 900, 900, 160, 3.2e-5), 'ribana': (.30, 160, 420, 130, 5e-5), 'pique': (.21, 300, 340, 120, 2e-5), 'fluido': (.13, 500, 500, 45, 4e-6), 'cos': (.55, 2200, 2200, 900, 6e-4), 'leve': (.10, 500, 500, 90, 1.1e-5), 'gola': (.30, 1500, 1500, 700, 2.6e-4), 'golamole': (.30, 500, 700, 300, 1.3e-4), 'punho': (.28, 1300, 1300, 600, 2.2e-4), 'couro': (.7, 1500, 1500, 600, 3e-4) }
def simular(p, grade, seg, dt=5e-4, amort=2.5, grav=9.8, esp=None, atrito=.35, folga=.004, escala=None, dobra=None, alvo=None, kalvo=None, pares=None, semente=3, colcada=8, vento=None, kdobra=1., atrau=.12, pedaco=4000):
    '''escala: função (Peca)->(nt,2) quanto o repouso encolhe em cada direção; dobra: função -> ang0, mult por aresta'''
    nt = len(p.T); uv = p.uv[p.tuv]; r = np.stack([uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]], 1); mats = [q.mat for q in p.paineis]; M = ar([PANOS[m] for m in mats])[p.pid]
    if escala is not None: r = r * escala(p)[:, None, :]
    A = .5 * abs(cz(r[:, 0], r[:, 1])); m = np.zeros(len(p.X)); [np.add.at(m, p.T[:, k], A * M[:, 0] / 3) for k in range(3)]
    e = {}
    a = np.concatenate([np.stack([p.T[:, i], p.T[:, j], p.T[:, k], np.arange(nt)], 1) for i, j, k in ((0, 1, 2), (1, 2, 0), (2, 0, 1))]); lo = np.minimum(a[:, 0], a[:, 1]); hi = np.maximum(a[:, 0], a[:, 1]); o = np.lexsort((hi, lo)); a = a[o]; k = (lo[o][1:] == lo[o][:-1]) & (hi[o][1:] == hi[o][:-1]); i = np.where(k)[0]; f, g = a[i], a[i + 1]
    # f: aresta (i,j) com oposto k no triângulo da frente; g é o outro
    B = np.stack([f[:, 0], f[:, 1], f[:, 2], g[:, 2]], 1); tf, tg = f[:, 3], g[:, 3]; kb = np.minimum(M[tf, 4], M[tg, 4]) * kdobra; cos_ = p.pid[tf] != p.pid[tg]; kb = np.where(cos_, np.maximum(M[tf, 4], M[tg, 4]) * 2.5 * kdobra, kb); ang = np.zeros(len(B))
    if dobra is not None: ang, mk = dobra(p, B, tf, tg); kb = kb * mk
    esp = esp if esp is not None else min(.0045, p.h * .75); from scipy.sparse import coo_matrix; n = len(p.X); E = np.concatenate([p.T[:, [0, 1]], p.T[:, [1, 2]], p.T[:, [2, 0]]]); S1 = coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)).tocsr(); S1 = ((S1 + S1.T) > 0).astype(np.int32); S2 = ((S1 + S1 @ S1) > 0).tocsr(); S2.sort_indices()
    class Par(C.Structure): _fields_ = [(x, C.c_float) for x in ('dt', 'amort', 'grav', 'esp', 'atrito', 'atrau', 'vmax')] + [(x, C.c_int) for x in ('passos', 'colcada', 'semente')]
    X, V = f32(p.X).copy(), f32(p.V).copy(); fo = np.full(n, folga, np.float32) if np.isscalar(folga) else f32(folga); q = dict(m=f32(m), T=i32(p.T), r=f32(r.reshape(nt, 4)), k=f32(M[:, 1:4]), B=i32(B), kb=f32(kb), a=f32(ang), go=f32(grade['o']), gn=i32(grade['n']), gd=f32(grade['d']), vi=i32(S2.indptr), vz=i32(S2.indices))
    al = f32(alvo) if alvo is not None else None; ka = f32(kalvo) if kalvo is not None else None; pr = pares or (np.zeros((0, 2)), np.zeros(0), np.zeros(0)); pp, pc, pk = i32(pr[0]), f32(pr[1]), f32(pr[2]); ve = f32(vento) if vento is not None else None
    P = Par(dt, amort, grav, esp, atrito, atrau, 2.5, int(seg / dt), colcada, semente); t0 = time.time()
    L.simular(pt(X), pt(q['m']), n, pt(q['T']), nt, pt(q['r']), pt(q['k']), pt(q['B']), pt(q['kb']), pt(q['a']), len(B), pt(al), pt(ka), pt(fo), pt(q['gd']), pt(q['go']), C.c_float(float(grade['h'])), pt(q['gn']), pt(pp), pt(pc), pt(pk), len(pp), pt(q['vi']), pt(q['vz']), pt(ve), C.byref(P), pt(V))
    p.X, p.V = X.astype(float), V.astype(float); print(f'   {n} pontos, {seg}s simulados em {time.time() - t0:.1f}s, vel média {np.linalg.norm(V, axis=1).mean():.4f}', flush=True); return p
def grade(arq, corte=1.60, fino=.013, y0=1.475, y1=1.54, sapato=False):
    d = np.load(arq); a = d['d'].copy(); y = d['o'][1] + np.arange(a.shape[1]) * float(d['h']); Y = y[None, :, None]; a = a + fino * liso(y0, y1, Y); a = np.maximum(a, Y - corte)
    if sapato: a = np.minimum(a, a - .012 * liso(.13, .09, Y))
    return dict(d=a.astype(np.float32), o=d['o'], h=float(d['h']), n=d['n']), {k[2:]: d[k] for k in d.files if k.startswith('j_')}
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
def solta(T):
    '''vértices da borda livre de uma malha'''
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, n = np.unique(e, axis=0, return_counts=True); return np.unique(u[n == 1])
def une(G, X, T, folga=0., banda=.09):
    '''soma ao corpo o volume de uma peça já vestida (para a próxima camada ficar por fora)'''
    o, h, n = G['o'], G['h'], G['n']; k = [slice(max(0, int((X[:, i].min() - banda - o[i]) / h)), min(int(n[i]), int((X[:, i].max() + banda - o[i]) / h) + 2)) for i in range(3)]; xs = [o[i] + np.arange(k[i].start, k[i].stop) * h for i in range(3)]; Z, Y_, X_ = np.meshgrid(xs[2], xs[1], xs[0], indexing='ij'); P = np.stack([X_.ravel(), Y_.ravel(), Z.ravel()], 1); c = G['d'][k[2], k[1], k[0]].ravel(); q = abs(c) < banda; t, pt_, dist = perto(X, T, P[q]); n_ = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]); dn = ((P[q] - pt_) * n_[t]).sum(1); cp = map_coordinates(G['d'], [(pt_[:, i] - o[i]) / h for i in (2, 1, 0)], order=1, mode='nearest'); d = c.copy(); d[q] = np.minimum(c[q], np.where((dn < 0) & (c[q] < .07) & (c[q] < cp - .45 * dist) & (cKDTree(X[solta(T)]).query(pt_)[0] > .010), -dist, dist) - folga); g = G['d'].copy(); g[k[2], k[1], k[0]] = d.reshape(Z.shape); return dict(G, d=g)
def liso(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
