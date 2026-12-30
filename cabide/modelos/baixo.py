# Moldes da parte de baixo: calças, bermudas, shorts, saia.
from cima import *; from detalhe import *
class Corpo:
    '''raio do corpo por altura e ângulo (0 = frente, 90 = lado do coração do manequim)'''
    def __init__(s, G, zc=.012, folga=.006):
        s.zc = zc; s.ys = np.arange(.62, 1.30, .01); s.fi = np.linspace(-np.pi, np.pi, 73); s.r = np.zeros((len(s.ys), 73)); g = G['d']; o, h = G['o'], G['h']; from scipy.ndimage import map_coordinates; q = np.arange(.0, .30, .002)
        for i, y in enumerate(s.ys):
            for j, f in enumerate(s.fi): X, Z = np.sin(f) * q, zc + np.cos(f) * q; d = map_coordinates(g, [(Z - o[2]) / h, np.full(len(q), (y - o[1]) / h), (X - o[0]) / h], order=1, mode='nearest'); fora = np.where((d > folga) & (q > .05))[0]; s.r[i, j] = q[fora[0]] if len(fora) else .2
    def raio(s, y, f): from scipy.ndimage import map_coordinates; return map_coordinates(s.r, [np.clip((np.asarray(y) - s.ys[0]) / .01, 0, len(s.ys) - 1), (np.asarray(f) + np.pi) / (2 * np.pi) * 72], order=1, mode='nearest')
    def ponto(s, y, f, m=0.): r = s.raio(y, f) + m; return np.stack([np.sin(f) * r, y, s.zc + np.cos(f) * r], 1)
    def volta(s, y, m=0.): f = np.linspace(-np.pi, np.pi, 200); p = s.ponto(np.full(200, y), f, m); return np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
class Calca:
    '''medidas prontas em metros; y do molde: 0 na altura do tornozelo do manequim'''
    def __init__(s, C, J, cos=.038, topo=1.030, gancho=.835, barra=.030, coxa=.31, joelho=.205, boca=.180, quadril=None, folga_c=.010, elastico=1., yjoelho=.52, franze=1., gan=(.046, .088)):
        s.gan = gan
        s.C, s.J, s.topo, s.yg, s.y0, s.cos = C, J, topo, gancho, barra, cos; s.coxa, s.joe, s.boca, s.yj = coxa, joelho, boca, yjoelho; s.L = C.volta(topo + cos * .5, folga_c) * elastico; s.q = (quadril or C.volta(gancho + .065, .006)); s.el = elastico; s.fz = franze
        s.larg_f, s.larg_b = s.L / 4 * 1.0, s.L / 4 * 1.0
    def eixo(s, y):  # centro da perna esquerda (x>0)
        J = s.J; ys = [J['l-ankle'][1], J['l-knee'][1], s.yg]; return np.interp(y, ys, [J['l-ankle'][0], J['l-knee'][0], .098]), np.interp(y, ys, [J['l-ankle'][2] + .004, J['l-knee'][2] - .008, s.C.zc - .002])
    def contorno(s, fr):
        '''painel de uma perna: x>0 para o lado de fora; centro da frente à esquerda'''
        c, j, b = s.coxa, s.joe, s.boca; yg, y0, tp = s.yg, s.y0, s.topo; k = .945 if fr else 1.055; e = .012 if not fr else -.012  # traseira mais larga
        xj, xb = (j + e) / 2, (b + e) / 2; lado = c * k / 2; gan = s.gan[0 if fr else 1]; xg = -c * k / 2; xc = xg + gan; yq = yg + .07; larg = (s.larg_f if fr else s.larg_b) * s.fz; xh = xc + s.q / 4 + (-.004 if fr else .004)
        xt = xc + (.006 if fr else .026); yt = tp + (0 if fr else .012); xl = xt + larg
        lat = junto(bez((xb, y0), (xb * .6 + xj * .4 + .001, y0 * .6 + s.yj * .4), (xj, s.yj)), bez((xj, s.yj), (xj * .54 + lado * .46 + .002, s.yj * .55 + yg * .45), (lado, yg), n=30)) if s.y0 < s.yj - .05 else bez((xb, y0), ((xb + lado) / 2 + .002, (y0 + yg) / 2), (lado, yg))
        lat2 = bez((lado, yg), (xh * .85 + lado * .15 + .004, yg + .055), (max(xh, xl) + .004, tp - .085), (xl, tp)); gc = bez((xt, yt), (xc + .001, yq + .05), (xc, yq), n=20); gg = bez((xc, yq), (xc - .002, yg + .018), (xc - gan * .45, yg + .002), (xg, yg))
        ent = junto(bez((xg, yg), (xg * .45 - xj * .55 - .006, yg * .66 + s.yj * .34), (-xj, s.yj)), bez((-xj, s.yj), (-xb * .6 - xj * .4 - .001, y0 * .6 + s.yj * .4), (-xb, y0), n=30)) if s.y0 < s.yj - .05 else bez((xg, yg), ((xg - xb) / 2 - .004, (y0 + yg) / 2 + .01), (-xb, y0))
        s.info = getattr(s, 'info', {}); s.info[fr] = dict(xh=xh, xc=xc, xg=xg, lado=lado, xt=xt, xl=xl, xj=xj, xb=xb, yt=yt, yq=yq)
        return [('barra', reta((-xb, y0), (xb, y0))), ('fora1', lat), ('fora2', lat2), ('cintura', reta((xl, tp), (xt, yt))), ('gancho1', gc), ('gancho2', gg), ('dentro', ent)]
    def por(s, fr, sx, ar_):
        cd = dict(ar_); fora = junto(cd['fora1'], cd['fora2']); dent = junto(cd['dentro'][::-1], cd['gancho2'][::-1], cd['gancho1'][::-1]); i = s.info[fr]
        def f(P):
            x, y = P[:, 0], P[:, 1]; o1 = np.argsort(fora[:, 1]); o2 = np.argsort(dent[:, 1]); xf = np.interp(y, fora[o1, 1], fora[o1, 0]); xd = np.interp(y, dent[o2, 1], dent[o2, 0]); t = np.clip((x - xd) / np.maximum(xf - xd, 1e-4), 0, 1)
            fi = t * np.pi / 2 if fr else np.pi - t * np.pi / 2; yy = np.minimum(y, s.topo + .01); alto = s.C.ponto(yy, fi, .012)
            cx, cz_ = s.eixo(y); psi = -np.pi / 2 + t * np.pi; r = np.maximum((xf - xd) / np.pi, .062) * 1.0; rx = np.minimum(r, np.maximum(cx - .004, .02)); sg = 1 if fr else -1; baixo = np.stack([cx + np.sin(psi) * np.where(np.sin(psi) < 0, rx, r), y, cz_ + sg * np.cos(psi) * r * 1.05], 1)
            k = liso(s.yg - .01, s.yg + .11, y)[:, None]; Q = baixo * (1 - k) + alto * k; Q[:, 0] = np.maximum(Q[:, 0], .0025 if False else 0.); return Q * [sx, 1, 1]
        return f
    def cos_(s, mat='cos', nome='cos', n_=1):
        '''cós em volta da cintura, começando no meio da frente'''
        lf, lb = s.larg_f, s.larg_b; L = 2 * (lf + lb); xs = [0, lf, lf + lb, lf + 2 * lb, L]; ns = ['fE', 'bE', 'bD', 'fD']; h = s.cos
        a = [(n, reta((xs[i], 0), (xs[i + 1], 0))) for i, n in enumerate(ns)] + [('fim', reta((L, 0), (L, h))), ('topo', reta((L, h), (0, h))), ('ini', reta((0, h), (0, 0)))]
        def f(P): fi = P[:, 0] / L * 2 * np.pi; fi = (fi + np.pi) % (2 * np.pi) - np.pi; return s.C.ponto(s.topo + P[:, 1], fi, .009)
        return Painel(nome, a, f, mat), [(('fr_l', 'cintura'), (nome, 'fE')), (('tr_l', 'cintura'), (nome, 'bE')), (('tr_r', 'cintura'), (nome, 'bD')), (('fr_r', 'cintura'), (nome, 'fD')), ((nome, 'ini'), (nome, 'fim'))], L
    def paineis(s, mat):
        P, c = [], []
        for l, sx in (('l', 1), ('r', -1)):
            for n, fr in (('fr', True), ('tr', False)): a = s.contorno(fr); P.append(Painel(f'{n}_{l}', a, s.por(fr, sx, a), mat))
            c += [((f'fr_{l}', e), (f'tr_{l}', e)) for e in ('fora1', 'fora2', 'dentro')]
        c += [((f'{n}_l', e), (f'{n}_r', e)) for n in ('fr', 'tr') for e in ('gancho1', 'gancho2')]; return P, c
def segura(s, G, p, forca=9.):
    '''o cós fica na altura certa (como preso no quadril)'''
    i = [q.nome for q in p.paineis].index('cos'); k = np.zeros(len(p.X)); k[np.unique(p.T[p.pid == i])] = forca; return dict(alvo=p.X0c if len(p.X0c) == len(p.X) else p.X.copy(), kalvo=k)
def veste(p, G, C_, escala=None, folga=.004, kdobra=1., t=(.3, .5, 1.4, .5), esp=None, vento=None, dobra=None):
    p.X0c = p.X.copy(); e = lambda: segura(C_, G, p); a = dict(escala=escala, folga=folga, kdobra=kdobra, dobra=dobra); simular(p, G, t[0], grav=1., amort=12, esp=0, atrito=.05, **a, **e()); simular(p, G, t[1], grav=6, amort=6, esp=esp, **a, **e()); simular(p, G, t[2], amort=3, esp=esp, **a, **e())
    p.X0c = p.X.copy(); p.subdivide(); p.X0c = p.X.copy(); simular(p, G, t[3], dt=3.6e-4, amort=6, esp=None if esp is None else esp * .8, **a, **e()); simular(p, G, .12, dt=3.6e-4, amort=40, esp=None if esp is None else esp * .8, **a, **e()); return p
if __name__ == '__main__' and False:
    G, J = grade('male_sdf.npz', sapato=True); C = Corpo(G); print('volta', [round(C.volta(y), 3) for y in (.9, .95, 1.0, 1.05, 1.1)]); c = Calca(C, J); P, cs = c.paineis('jeans'); b, cb, L = c.cos_(); p = Peca(P + [b], cs + cb, .015); print(len(p.X), 'L', L, {k: {a: round(float(b), 3) for a, b in v.items()} for k, v in c.info.items()}); a = [ver(p.X, p.T, None, g, 5, 330, 700, centro=[0, .55, 0], altura=1.15) for g in (0, 60)]
    p.X0c = p.X.copy(); e = lambda: segura(c, G, p); simular(p, G, .3, grav=1., amort=12, esp=0, atrito=.05, **e()); a.append(ver(p.X, p.T, None, 0, 5, 330, 700, centro=[0, .55, 0], altura=1.15)); simular(p, G, .5, grav=6, amort=6, **e()); simular(p, G, 1.2, amort=3, **e()); a += [ver(p.X, p.T, None, g, 5, 330, 700, centro=[0, .55, 0], altura=1.15) for g in (0, 60, 180)]; lado(a, 'calca1.png')

# ---------- acabamento ----------
def plano_calca(c):
    '''calça estendida: as duas pernas lado a lado'''
    def f(sx, tras):
        def g(u): i = c.info[not tras]; y = u[:, 1]; k = liso(c.yg - .25, c.yg, y); X = np.maximum(u[:, 0] - i['xc'], 0) * k + (u[:, 0] + .100 + .035 * (1 - liso(c.y0, c.yg, y))) * (1 - k); return np.stack([X * sx, y], 1), np.full(len(u), int(tras))
        return g
    L = 2 * (c.larg_f + c.larg_b); cos = lambda u: (np.stack([np.where(u[:, 0] < L / 2, np.minimum(u[:, 0], L / 2 - u[:, 0]), -np.minimum(u[:, 0] - L / 2, L - u[:, 0])), c.topo + u[:, 1]], 1), ((u[:, 0] > L / 4) & (u[:, 0] < 3 * L / 4)).astype(int)); L_ = .238; pun = lambda sx: lambda u: (np.stack([sx * (.135 + np.where(u[:, 0] < L_ / 2, u[:, 0] - L_ / 4, 3 * L_ / 4 - u[:, 0])), u[:, 1]], 1), (u[:, 0] > L_ / 2).astype(int)); return plano_molde({'fr_l': f(1, 0), 'fr_r': f(-1, 0), 'tr_l': f(1, 1), 'tr_r': f(-1, 1), 'cos': cos, 'punhol': pun(1), 'punhor': pun(-1)})
def passante(ip, x, mat, h, larg=.0105, L=None, desce=.012):
    def f(m):
        ys = np.linspace(.0015, h - .0015, 6); X, N, at, tu, tv = no_pano(m, ip, 'cos', [(x, y) for y in ys]); X = X.copy(); X[0] -= tv[0] * desce; X[0] += N[0] * .0005; alt = ar([.0022, .0040, .0046, .0046, .0040, .0018]); T = [] ; V = []; NN = []; A = []
        s = tu / np.linalg.norm(tu, axis=1, keepdims=True)
        for k, (dx, dz, n) in enumerate([(-larg / 2, 0, None), (-larg / 2, 1, None), (larg / 2, 1, None), (larg / 2, 0, None)]): V.append(X + s * dx + N * (alt if dz else alt * .15)[:, None])
        V = [V[0], V[1], V[1], V[2], V[2], V[3]]; NN = [-s, -s, N, N, s, s]; n = len(ys); W = np.concatenate(V); NN = np.concatenate(NN); i = np.arange(n - 1); T = np.concatenate([np.stack([a * n + i, (a + 1) * n + i, a * n + i + 1], 1) for a in (0, 2, 4)] + [np.stack([a * n + i + 1, (a + 1) * n + i, (a + 1) * n + i + 1], 1) for a in (0, 2, 4)]); n1 = np.cross(W[T[:, 1]] - W[T[:, 0]], W[T[:, 2]] - W[T[:, 0]]); v = (n1 * NN[T[:, 0]]).sum(1) < 0; T[v] = T[v][:, [0, 2, 1]]
        return W, NN, np.tile(at, (6, 1)), np.concatenate([np.stack([np.full(n, d), ys], 1) for d in (0, 0, 0, larg, larg, larg)]), mat, .5, W[:, :2], (0 if N[:, 2].mean() > 0 else 1) | 4, T
    return f
def tubo(pontos, raio, mat, seg=8, at=(.5, .5), lado_=0, uvesc=1., pontas=True, raios_=None):
    '''cordão, cadarço, alça: tubo em volta de um caminho'''
    def f(m):
        P = ar(pontos, float); n = len(P); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); u = np.cross(t[0], [0, 0, 1.] if abs(t[0][2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); U = [u]
        for i in range(1, n): u = U[-1] - t[i] * (U[-1] @ t[i]); U.append(u / np.linalg.norm(u))
        U = ar(U); W = np.cross(t, U); a = np.arange(seg) / seg * 2 * np.pi; rr = np.full(n, raio) if raios_ is None else ar(raios_); N = (U[:, None] * np.cos(a)[None, :, None] + W[:, None] * np.sin(a)[None, :, None]); V = P[:, None] + N * rr[:, None, None]; i, j = np.meshgrid(np.arange(n - 1), np.arange(seg), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (j + 1) % seg; T = np.concatenate([np.stack([i * seg + j, i * seg + k, (i + 1) * seg + j], 1), np.stack([i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j], 1)]); V, N = V.reshape(-1, 3), N.reshape(-1, 3)
        if pontas:
            for e, s in ((0, -1), (n - 1, 1)): b = len(V); V = np.r_[V, P[e:e + 1] + t[e] * s * rr[e] * .5]; N = np.r_[N, t[e:e + 1] * s]; q = np.arange(seg); T = np.r_[T, np.stack([e * seg + q, e * seg + (q + 1) % seg, np.full(seg, b)], 1)]
        nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); v = (nn * N[T[:, 0]]).sum(1) < 0; T[v] = T[v][:, [0, 2, 1]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; K = np.stack([np.tile(a * raio, n), np.repeat(l, seg)], 1); K = np.r_[K, np.zeros((len(V) - len(K), 2))]; A = at(m) if callable(at) else np.tile(at, (len(V), 1)); A = A if len(A) == len(V) else np.tile(A[:1], (len(V), 1)); return V, N, A, K * uvesc, mat, .5, V[:, :2], lado_, T
    return f
def placa(ip, painel, poly_c, larg, alt, mat, esp=.0012, n=(9, 5)):
    '''retângulo aplicado (etiqueta de couro)'''
    def f(m):
        a, b = np.linspace(-larg / 2, larg / 2, n[0]), np.linspace(-alt / 2, alt / 2, n[1]); A, B = np.meshgrid(a, b); Q = np.stack([A.ravel() + poly_c[0], B.ravel() + poly_c[1]], 1); X, N, at, _, _ = no_pano(m, ip, painel, Q); bd = (abs(abs(A) - larg / 2) < 1e-6) | (abs(abs(B) - alt / 2) < 1e-6); V = X + N * np.where(bd.ravel(), .0003, esp)[:, None]; i, j = np.meshgrid(np.arange(n[1] - 1), np.arange(n[0] - 1), indexing='ij'); q = (i * n[0] + j).ravel(); T = np.concatenate([np.stack([q, q + 1, q + n[0]], 1), np.stack([q + 1, q + n[0] + 1, q + n[0]], 1)]); nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); v = (nn * N[T[:, 0]]).sum(1) < 0; T[v] = T[v][:, [0, 2, 1]]; return V, N, at, Q, mat, .5, V[:, :2], 1 if N[:, 2].mean() < 0 else 0, T
    return f
