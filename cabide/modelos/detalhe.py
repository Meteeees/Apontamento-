# Relevo das costuras, linhas de pesponto, botões e outras miudezas.
from exporta import *
from scipy.spatial import cKDTree
def paralela(c, d, ini=0., fim=0., passo=.006):
    '''curva paralela a d metros para dentro (esquerda do sentido da borda)'''
    n = max(3, int(comp(c) / passo)); q = amostra(c, n); t = np.gradient(q, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); r = q + np.stack([-t[:, 1], t[:, 0]], 1) * d; s = np.linspace(0, comp(c), n + 1); k = (s >= ini) & (s <= s[-1] - fim); return r[k]
def aresta(p, painel, nome):
    for q in p.paineis:
        if q.nome == painel: return dict(q.ar)[nome]
def dsin(P, poly):
    '''distância com sinal a um polígono (positiva dentro)'''
    c = np.concatenate([poly, poly[:1]]); d, _ = dist_curva(P, c, .002); return np.where(dentro(P, poly), d, -d)
class Relevo:
    def __init__(s, p): s.p = p; s.t = {}
    def soma(s, painel, f): s.t.setdefault(painel, []).append(f); return s
    def emenda(s, a, b, alt=.0005, sulco=.0011, larg=.007, ruga=.00028, passo=.0085):
        '''costura entre dois painéis: vinco fino, sobra de tecido por dentro e franzido leve'''
        for pn, e in (a, b):
            c = aresta(s.p, pn, e); fase = (hash(e) % 97) / 9.
            def f(P, c=c, fase=fase): d, q = dist_curva(P, c); return alt * np.exp(-(d / larg) ** 4) - sulco * np.exp(-(d / .0011) ** 2) + ruga * np.sin(2 * np.pi * q / passo + 1.7 * np.sin(q * 61 + fase) + fase) * np.exp(-(d / .008) ** 2)
            s.soma(pn, f)
        return s
    def emendas(s, pares, **k):
        for a, b in pares: s.emenda(a[:2], b[:2], **k)
        return s
    def barra(s, pn, e, larg=.021, alt=.0008, ruga=.0004, passo=.011):
        '''bainha: tecido dobrado, degrau na linha de costura e ondinhas'''
        c = aresta(s.p, pn, e); fase = (hash(pn + e) % 89) / 7.
        def f(P): d, q = dist_curva(P, c); return alt * liso(larg + .0012, larg - .0006, d) - .0007 * np.exp(-((d - larg) / .0010) ** 2) + ruga * np.sin(2 * np.pi * q / passo + 2.1 * np.sin(q * 47 + fase)) * np.exp(-((d - larg) / .007) ** 2)
        return s.soma(pn, f)
    def linha(s, pn, c, fundo=.0008, larg=.0011, ruga=0., passo=.009):
        def f(P): d, q = dist_curva(P, c); return -fundo * np.exp(-(d / larg) ** 2) + (ruga * np.sin(2 * np.pi * q / passo + 1.5 * np.sin(q * 53)) * np.exp(-(d / .006) ** 2) if ruga else 0)
        return s.soma(pn, f)
    def chapa(s, pn, poly, alt=.0013, borda=.0009):
        '''pedaço de tecido aplicado por cima (bolso, carcela, pala)'''
        poly = ar(poly, float); return s.soma(pn, lambda P: alt * liso(-borda, borda, dsin(P, poly)) - alt * .9 * np.exp(-((np.minimum(dsin(P, poly), 0) + borda) / .0011) ** 2))
    def fenda(s, pn, c, fundo=.0035, larg=.0016): 
        def f(P): d, q = dist_curva(P, c); return -fundo * np.exp(-(d / larg) ** 2)
        return s.soma(pn, f)
    def __call__(s, pn, P): t = s.t.get(pn); return None if not t else sum(f(P) for f in t)
def no_pano(m, ip, painel, pts):
    '''leva pontos do molde 2D para a superfície'''
    p = m.partes[ip]; c = p['nomes'].index(painel) if p['tipo'] == 'pano' else painel; k = np.where(p['pid'] == c)[0]; U = p['tuv'][k]; T = p['T'][k]; V = np.c_[p['uv'], np.zeros(len(p['uv']))]; pts = np.asarray(pts, float); t, b = raios(V, U, np.c_[pts, np.full(len(pts), 1.)], np.tile([0, 0, -1.], (len(pts), 1)))
    if (t < 0).any():
        cen = p['uv'][U].mean(1); arv = cKDTree(cen); _, j = arv.query(pts[t < 0]); q = np.where(t < 0)[0]; t[q] = j; b[q] = [1 / 3, 1 / 3, 0]
    w = np.c_[1 - b[:, 0] - b[:, 1], b[:, :2]]; f = lambda A, I: sum(A[I[t][:, i]] * w[:, i:i + 1] for i in range(3)); n = f(p['Nu'], U); n /= np.linalg.norm(n, axis=1, keepdims=True)
    a, bb, cc = p['uv'][U[t][:, 0]], p['uv'][U[t][:, 1]], p['uv'][U[t][:, 2]]; A, B, C_ = p['X'][T[t][:, 0]], p['X'][T[t][:, 1]], p['X'][T[t][:, 2]]; e1, e2, u1, u2 = B - A, C_ - A, bb - a, cc - a; dt = cz(u1, u2)[:, None]; return f(p['X'], T), n, f(p['at'], U), (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / dt, (e2 * u1[:, :1] - e1 * u2[:, :1]) / dt
def pesponto(ip, painel, c, mat, larg=.0013, alt=.0011, passo=.007, plano=None):
    '''fita fina com a linha da costura'''
    def f(m):
        n = max(2, int(comp(c) / passo)); q = amostra(ar(c), n); X, N, at, _, _ = no_pano(m, ip, painel, q); t = np.gradient(X, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); s = np.cross(t, N); s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; X = X + N * alt; k = n + 1; i = np.arange(n); T = np.concatenate([np.stack([i, i + k, i + 1], 1), np.stack([i + 1, i + k, i + k + 1], 1)])
        so = m.partes[ip].get('somem', ()); fl = 4 if painel in so else 0
        return np.concatenate([X - s * larg / 2, X + s * larg / 2]), np.concatenate([N, N]), np.concatenate([at, at]), np.concatenate([np.stack([l, -np.ones(k)], 1), np.stack([l, np.ones(k)], 1)]), mat, .5, np.zeros((2 * k, 2)) + np.concatenate([X, X])[:, :2], (0 if N[:, 2].mean() > 0 else 1) | fl, T
    return f
def disco(raio, alt, furos=0, seg=20, perfil=None):
    '''botão: perfil girado em volta do eixo z'''
    pf = perfil or [(0, .62), (.52, .60), (.66, .95), (.86, 1.), (1., .62), (1., .1), (.92, 0)]; a = np.arange(seg) / seg * 2 * np.pi; V, T = [], []
    for r, z in pf: V.append(np.stack([np.cos(a) * r * raio, np.sin(a) * r * raio, np.full(seg, z * alt)], 1))
    V = np.concatenate(V); i = np.arange(seg); j = (i + 1) % seg
    for k in range(len(pf) - 1): T += [np.stack([i + k * seg, i + (k + 1) * seg, j + k * seg], 1), np.stack([j + k * seg, i + (k + 1) * seg, j + (k + 1) * seg], 1)]
    return V, np.concatenate(T)
def botao(ip, painel, pos, mat, raio=.0056, alt=.0030, gira=0., furo_mat=None, somem=False, perfil=None, sobe=0.):
    def f(m):
        X, N, at, tu, tv = no_pano(m, ip, painel, [pos]); x = tu[0] / np.linalg.norm(tu[0]); n = N[0]; x = x - n * (x @ n); x /= np.linalg.norm(x); y = np.cross(n, x); V, T = disco(raio, alt, perfil=perfil); W = X[0] + n * (.0006 + sobe) + V[:, :1] * x + V[:, 1:2] * y + V[:, 2:] * n; NN = normais(W, T); fl = 4 if painel in m.partes[ip].get('somem', ()) else 0
        if furo_mat is not None: # quatro furos escuros
            W2, T2 = [W], [T]; b = len(W); mats = [np.full(len(W), mat)]
            for a in range(4):
                g = np.pi / 4 + a * np.pi / 2; F, FT = disco(raio * .11, alt * .02, seg=8, perfil=[(0, 1), (1, 1)]); c = ar([np.cos(g), np.sin(g)]) * raio * .27; W2.append(X[0] + n * (.0006 + sobe + alt * .63) + (F[:, :1] + c[0]) * x + (F[:, 1:2] + c[1]) * y + F[:, 2:] * n); T2.append(FT + b); b += len(F); mats.append(np.full(len(F), furo_mat))
            W = np.concatenate(W2); T = np.concatenate(T2); NN = np.concatenate([NN, np.tile(n, (len(W) - len(NN), 1))]); mt = np.concatenate(mats)
        else: mt = mat
        return W, NN, np.tile(at, (len(W), 1)), np.zeros((len(W), 2)) + np.c_[W[:, 0], W[:, 1]] * .3, mt, .5, W[:, :2], (0 if n[2] > 0 else 1) | fl, T
    return f
def plano_molde(cartas):
    '''coordenada da foto (peça estendida): cartas: painel -> função (uv) -> (xy, lado)'''
    def f(p, X, n, uv, vp):
        F = np.zeros((len(uv), 2)); L = np.zeros(len(uv), int)
        for i, nome in enumerate(p['nomes']):
            k = vp == i
            if k.any(): F[k], L[k] = cartas[nome](uv[k])
        return F, L
    return f
