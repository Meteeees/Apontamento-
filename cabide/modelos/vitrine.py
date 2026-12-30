# Manequim de vitrine: corpo liso, sem rosto nem detalhes, na cor do palco. A cabeça só aparece com boné ou óculos.
import sys, os
from acess import *
from scipy.ndimage import gaussian_filter
from skimage import measure
import fast_simplification as fsim
def corta(V, F, N, d): # corte reto: descarta d > 0 e deixa a beirada exata no plano
    V, N, d = list(V), list(N), list(d); novo, S, beira = {}, [], []
    def meio(a, b):
        k = (min(a, b), max(a, b))
        if k not in novo: u = d[a] / (d[a] - d[b]); novo[k] = len(V); V.append(V[a] + (V[b] - V[a]) * u); n = N[a] + (N[b] - N[a]) * u; N.append(n / np.linalg.norm(n)); d.append(0.)
        return novo[k]
    for f in F:
        a = [i for i in range(3) if d[f[i]] > 0]
        if not a: S.append(tuple(f)); continue
        if len(a) == 3: continue
        i = a[0] if len(a) == 1 else ({0, 1, 2} - set(a)).pop(); p, q, r = f[i], f[(i + 1) % 3], f[(i + 2) % 3]; x, y = meio(p, q), meio(p, r)
        if len(a) == 1: S += [(x, q, r), (x, r, y)]; beira.append((y, x))
        else: S.append((p, x, y)); beira.append((x, y))
    return np.array(V), np.array(S), np.array(N), beira
def vitrine(sexo, nome, corte=1.578, alvo=(8200, 1000)):
    d = np.load(sexo + '.npz'); v, t = d['v'], d['t']; J = {k[2:]: d[k] for k in d.files if k.startswith('j_')}; h = .0032; g = sdf(v, t, h, .05); a, o = g['d'], g['o']; nz, ny, nx = a.shape
    Z, Y, X = (o[2] + np.arange(nz) * h)[:, None, None], (o[1] + np.arange(ny) * h)[None, :, None], (o[0] + np.arange(nx) * h)[None, None, :]; G = lambda s: gaussian_filter(a, s / h)
    mao = liso(J['l-hand'][1] + .060, J['l-hand'][1] + .010, Y) * liso(.225, .250, abs(X)); pe = liso(.13, .07, Y) * (1 - mao); cab = liso(corte + .01, corte + .06, Y); tr = liso(.80, .88, Y) * liso(.215, .175, abs(X)) * (1 - cab); mao = mao * (1 - tr); re = 1 - mao - cab - tr - pe
    sm, om_ = (float(q) for q in os.environ.get('MAO', '.0018,.0004').split(',')); ant = liso(J['l-elbow'][1] + .02, J['l-elbow'][1] - .08, Y) * liso(.205, .230, abs(X)) * (1 - mao) * (1 - tr); re = np.maximum(re - ant, 0); D = (G(sm) - om_) * mao + G(.0026) * pe + G(.0045) * ant + G(.0215) * cab + G(.0190) * tr + G(.0085) * re - .0025 * re * liso(.60, .80, Y) + (.0062 * tr + .0036 * re) * liso(corte - .028, corte - .075, Y); pl = Y + .22 * Z - corte; s = Um(nome)
    # cabeça de vitrine: um ovo sobre uma coluna que sai do corte do pescoço, sem rosto
    alto = v[:, 1].max(); e_ = 1. if sexo == 'male' else .95; rx, ry, rz = .077 * e_, .117 * e_, .097 * e_; q_ = v[(abs(v[:, 1] - (alto - .10)) < .02)]; cz = (q_[:, 2].min() + q_[:, 2].max()) / 2 + .004; cy = alto - ry + .002
    nk = v[(abs(v[:, 1] + .22 * v[:, 2] - corte) < .008) & (abs(v[:, 0]) < .11)]; nz0 = (nk[:, 2].min() + nk[:, 2].max()) / 2; rn = np.array([abs(nk[:, 0]).max(), (nk[:, 2].max() - nk[:, 2].min()) / 2]) - .0125; print('pescoço', rn, nz0, 'cabeça', cy, cz)
    b_ = np.clip((cy - Y) / ry, 0, 1); ovo = (np.sqrt((X / (rx * (1 - .20 * b_ ** 1.6))) ** 2 + ((Y - cy) / ry) ** 2 + ((Z - cz - .010 * b_) / (rz * (1 - .20 * b_ ** 1.6))) ** 2) - 1) * rx
    u_ = np.clip((Y - (corte - .05)) / (cy - corte + .05), 0, 1); col = np.maximum((np.sqrt((X / rn[0]) ** 2 + ((Z - nz0 - (cz - .016 - nz0) * u_) / rn[1]) ** 2) - 1) * rn.min(), Y - cy); k_ = .035; m_ = np.clip(.5 + .5 * (col - ovo) / k_, 0, 1); cabeca = col * (1 - m_) + ovo * m_ - k_ * m_ * (1 - m_)
    for q, (campo, n) in enumerate(((D, alvo[0]), (np.maximum(cabeca, -pl - .020), alvo[1]))):
        V, F, _, _ = measure.marching_cubes(campo.transpose(2, 1, 0), 0, spacing=(h,) * 3); V = V + o; F = F[:, ::-1]; 
        if q == 0: # as mãos e os pés contam como maiores na hora de simplificar, para não virarem garra
            Vw = V.copy()
            for l in 'lr': p0 = J[f'{l}-hand']; w = liso(p0[1] + .03, p0[1] - .02, V[:, 1]) * (np.linalg.norm(V[:, [0, 2]] - p0[[0, 2]], axis=1) < .13); Vw += (V - p0) * (1.7 * w)[:, None]
            Vw += (V - [0, .1, 0]) * (.8 * liso(.12, .06, V[:, 1]))[:, None]; _, _, col = fsim.simplify(Vw.astype(np.float32), F.astype(np.int32), target_count=n, return_collapses=True); V, F, _ = fsim.replay_simplification(V.astype(np.float32), F.astype(np.int32), col)
        else: V, F = fsim.simplify(V.astype(np.float32), F.astype(np.int32), target_count=n)
        V = V.astype(float); N = normais(V, F); c = V[F].mean(1)
        if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * (c - [0, 1.2, 0]))[abs(c[:, 1] - 1.2) < .15].sum() < 0 and q == 0 or q and (N * (V - V.mean(0))).sum() < 0: F = F[:, ::-1]; N = normais(V, F)
        if q == 0: # corte limpo no pescoço, com tampo
            V, F, N, beira = corta(V, F, N, V[:, 1] + .22 * V[:, 2] - corte); ids = sorted({i for e in beira for i in e}); P = V[ids]; up = ar([0, 1., .22]) / np.hypot(1, .22); nv = {i: 1 + j for j, i in enumerate(ids)}; T = np.array([(0, nv[a_], nv[b_]) for a_, b_ in beira]); P = np.concatenate([P.mean(0)[None], P])
            if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) @ up).sum() < 0: T = T[:, ::-1]
            tampo = (P, T, np.tile(up, (len(P), 1)))
        else: V, F, N, _ = corta(V, F, N, corte - .0006 - V[:, 1] - .22 * V[:, 2])
        c = V[F].mean(1)
        # cartas: cabeça, tronco, braços e pernas, cada um com frente e costas enrolados em cilindro
        reg = np.zeros(len(F), int); seg = lambda p, a_, b_: np.linalg.norm(p - a_ - np.clip(((p - a_) @ (b_ - a_)) / ((b_ - a_) @ (b_ - a_)), 0, 1.35)[:, None] * (b_ - a_), axis=1)
        topo_ = (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); topo_ = topo_[:, 1] / np.maximum(np.linalg.norm(topo_, axis=1), 1e-12) > .72; topo_ &= c[:, 1] > (9 if q == 0 else 1.72)
        eixos = {0: (ar([0, 0, .0]), ar([0, 1., 0]), .14 if q == 0 else .095), 9: None}
        if q == 0:
            for k, l in ((1, 'l'), (2, 'r')): om, co, ma = (J[f'{l}-{j}'] for j in ('shoulder', 'elbow', 'hand')); sx = np.sign(om[0]); m_ = (np.minimum(seg(c, om, co), seg(c, co, ma)) < .095) & (c[:, 0] * sx > om[0] * sx - .012 + .10 * np.maximum(om[1] - .07 - c[:, 1], 0)) & (c[:, 1] < om[1] + .06); reg[m_] = k; eixos[k] = (co, alisa(om - ma), .045)
            for k, l in ((3, 'l'), (4, 'r')): qd, an = J[f'{l}-upper-leg'], J[f'{l}-ankle']; m_ = (reg == 0) & (c[:, 1] < .86) & (np.sign(c[:, 0]) == np.sign(qd[0])); reg[m_] = k; eixos[k] = (an, alisa(qd - an), .075)
        reg[topo_] = 9; XX, TT, UU, NN, CC, b = [], [], [], [], [], 0
        for k, ei in eixos.items():
            if ei is None: # tampo do pescoço e alto da cabeça: vistos de cima
                un, inv = np.unique(F[reg == 9], return_inverse=True)
                if len(un): XX.append(V[un]); TT.append(inv.reshape(-1, 3) + b); UU.append(V[un][:, [0, 2]] * 1.6); NN.append(N[un]); CC.append(np.full(int((reg == 9).sum()), 99)); b += len(un)
                continue
            p0, e, R = ei
            f = alisa(ar([0, 0, 1.]) - e * e[2]); lx = np.cross(e, f); r_ = lambda P: np.arctan2((P - p0) @ lx, (P - p0) @ f)
            for costas in (0, 1):
                th = r_(c); i = np.where((reg == k) & ((abs(th) > np.pi / 2) == bool(costas)))[0]
                if not len(i): continue
                un = np.unique(F[i]); un = un[np.argsort(V[un, 1])]; inv = np.zeros(len(V), int); inv[un] = np.arange(len(un)); inv = inv[F[i]]; inv = inv[np.argsort(inv.min(1))]; P = V[un]; th = r_(P); th = (th % (2 * np.pi)) - np.pi if costas else th; th = np.clip(th, -2.6, 2.6); XX.append(P); TT.append(inv.reshape(-1, 3) + b); UU.append(np.stack([th * R, (P - p0) @ e], 1)); NN.append(N[un]); CC.append(np.full(len(i), k * 2 + costas)); b += len(un)
        cab_ = q; s.m.duro(np.concatenate(XX), np.concatenate(TT), np.concatenate(UU), 0, N=np.concatenate(NN), carta=np.concatenate(CC), plano=lambda p, X_, n_, uv, vp, cab_=cab_: (X_[:, :2], (n_[:, 2] < 0).astype(int) | (4 if cab_ else 0)), escala=1. if q == 0 else 1.2)
    P, T, n_ = tampo; s.m.duro(P, T, P[:, [0, 2]], 1, N=n_, carta=np.full(len(T), 98), plano=lambda p, X_, n_, uv, vp: (X_[:, :2], np.zeros(len(X_), int)), escala=1.)
    s.m.partes[1]['X'] = s.m.partes[1]['X'] + [0, 4., 0]; assar(s.m, tam=512, raios_=200); s.m.partes[1]['X'] = s.m.partes[1]['X'] - [0, 4., 0]; # cabeça e corpo não fazem sombra um no outro: qualquer um pode aparecer sozinho
    s.m.info = dict(cam=dict(giro=14, alto=4)); fecha(s.m, 'm/' + nome, [dict(c=0, t='liso', est=0, a=0), dict(c=1, t='liso', est=0, a=0)], tam=512, qual=88)
if __name__ == '__main__': vitrine(*{'manequim': ('male', 'manequim'), 'manequimf': ('female', 'manequimf', 1.503)}[sys.argv[1]])
