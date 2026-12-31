# Corpo ajustável: a partir do MakeHuman (CC0), cada "alavanca" muda um aspecto (peso, músculo, idade, ombro, cintura...).
# Cada alavanca vira um campo no espaço, uma grade que diz para onde cada ponto se move. O manequim e as roupas passam
# pelo mesmo campo, então a peça toma a forma da pessoa sem atravessar o corpo.
# Uso: pessoa.py m | f  (grava campos_<sexo>.pkl; ajuste.py usa gente de verdade para calibrar e exporta para o app)
import numpy as np, gzip, pickle, sys
import scipy.sparse as sp
from scipy.spatial import ConvexHull, cKDTree
from corpo import V, D, W
from pose import posar, tris
NB = 13380; T = tris(); ALT = 1.80
S = {'m': 'male', 'f': 'female'}
def alvo(cam):
    d = np.zeros_like(V)
    for l in gzip.open(D + 'targets/' + cam + '.target.gz', 'rt'):
        if l[0] != '#' and l.strip(): a = l.split(); d[int(a[0])] += [float(x) for x in a[1:4]]
    return d
mac = lambda n: alvo('macrodetails/' + n); raca = lambda s, i: sum(mac(f'{r}-{S[s]}-{i}') for r in ('african', 'asian', 'caucasian')) / 3
uni = lambda s, i, m, p: mac(f'universal-{S[s]}-{i}-{m}muscle-{p}weight'); lr = lambda n: alvo(n.replace('?', 'l')) + alvo(n.replace('?', 'r')); par = lambda n: (alvo(n + '-incr') - alvo(n + '-decr')) / 2
def base(s): return V + raca(s, 'young') + uni(s, 'young', 'average', 'average') * .6 + uni(s, 'young', 'max', 'min') * .25 + uni(s, 'young', 'average', 'min') * .15
_e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); _a = sp.coo_matrix((np.ones(len(_e)), (_e[:, 0], _e[:, 1])), shape=(NB, NB)).tocsr(); _a = _a + _a.T; VIZ = sp.diags(1 / np.maximum(np.asarray(_a.sum(1)).ravel(), 1)) @ _a
def suave(d, n): # espalha a mudança pela pele: sem degraus quando ela é exagerada
    x = d[:NB].copy()
    for _ in range(n): x = .5 * x + .5 * (VIZ @ x)
    r = d.copy(); r[:NB] = x; return r
def partes(): # 1 braço, 2 perna, 0 tronco e cabeça
    m = np.zeros(NB, int); mv = np.zeros(NB)
    for k, l in W.items():
        q = 1 if any(x in k for x in ('arm', 'wrist', 'finger', 'metacarpal', 'hand')) else 2 if any(x in k for x in ('leg', 'foot', 'toe')) else 0
        for i, p in l:
            i = int(i)
            if i < NB and p > mv[i]: mv[i] = p; m[i] = q
    return m
PARTE = partes(); TT = T[(PARTE[T] != 1).all(1)]; TB = T[(PARTE[T] == 1).any(1)]; TP = T[(PARTE[T] == 2).all(1)]
def corte(v, t, y): # pontos em que o plano da altura y corta a malha
    a = v[t]; s = a[:, :, 1] - y; k = (s.min(1) < 0) & (s.max(1) >= 0); a, s = a[k], s[k]; P = []
    for i, j in ((0, 1), (1, 2), (2, 0)): c = s[:, i] * s[:, j] < 0; u = s[c, i] / (s[c, i] - s[c, j]); P.append(a[c, i] + (a[c, j] - a[c, i]) * u[:, None])
    return np.concatenate(P)
def volta(P): q = P[:, [0, 2]]; h = q[ConvexHull(q).vertices]; return np.linalg.norm(h - np.roll(h, 1, 0), axis=1).sum() # fita métrica
def volume(v, t=T): a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; return float((a * np.cross(b, c)).sum() / 6)
def folga(v): # espaço entre o braço e o tronco
    g = 9.
    for y in np.arange(.80, 1.20, .04):
        a = corte(v, TB, y); a = a[a[:, 0] > 0]
        if len(a) > 4: g = min(g, a[:, 0].min() - corte(v, TT, y)[:, 0].max())
    return g
def pose(v, alvo=None): # abre os braços o quanto precisa para não encostar no tronco
    br = 17.; u, J = posar(v, ALT, br)
    for _ in range(4 if alvo else 0):
        g = folga(u)
        if g >= alvo - .002: break
        br += np.degrees((alvo - g) / .52); u, J = posar(v, ALT, br)
    return u, J
def medir(v, J, s): # metros, num corpo de 1,80 m
    ys = lambda y, t=TT: corte(v, t, y); q = lambda a, b, f=max: f(volta(ys(y)) for y in np.arange(a, b, .01)); r = {}
    r['pescoco'] = q(1.50, 1.58, min); r['torax'] = np.mean([volta(ys(y)) for y in ((1.27, 1.29, 1.31) if s == 'm' else (1.33, 1.34, 1.35))]); r['peito'] = r['torax'] if s == 'm' else q(1.22, 1.32); r['cintura'] = q(1.04, 1.20, min); r['umbigo'] = volta(ys(1.055)); r['quadril'] = q(.84, .98)
    pe = lambda y: (lambda P: volta(P[P[:, 0] > 0]))(ys(y, TP)); r['coxa'] = pe(.78); r['joelho'] = pe(.505); r['panturrilha'] = max(pe(y) for y in np.arange(.30, .40, .02))
    o, c = J['l-shoulder'], J['l-elbow']; h = np.linalg.norm(c - o); e = (c - o) / h; x = np.cross(e, [0, 0, 1.]); x /= np.linalg.norm(x); vv = (v - o) @ np.stack([x, e, np.cross(x, e)], 1); TL = TB[(v[TB][:, :, 0] > 0).all(1)]
    r['braco'] = max(volta(corte(vv, TL, h * k)) for k in (.5, .58, .66)); r['ombros'] = max(volta(corte(v, T, y)) for y in np.arange(1.36, 1.46, .01)); r['acromio'] = 2 * o[0]
    lx = lambda P: 2 * P[:, 0].max(); r['l_ombro'] = max(lx(corte(v, T, y)) for y in np.arange(1.34, 1.46, .01)); r['l_torax'] = np.mean([lx(ys(y)) for y in (1.27, 1.29, 1.31)]); r['l_cintura'] = min(lx(ys(y)) for y in np.arange(1.04, 1.20, .01)); r['l_umbigo'] = lx(ys(1.055)); r['l_quadril'] = max(lx(ys(y)) for y in np.arange(.82, .98, .01))
    b = np.array([y for y in np.arange(.70, .98, .004) if (abs(ys(y)[:, 0]) < .004).any()]); r['gancho'] = b.min() if len(b) else .8; return r
MOLE = dict(gordo=10, magro=8, forte=8, idade=8, ombro=12, peito=30, cintura=34, quadril=30, barriga=16, coxa=34, perna=6, braco=16, pescoco=10, busto=8, cheio=6)
def alavancas(s):
    a = uni(s, 'young', 'average', 'average'); r = {
        'gordo': uni(s, 'young', 'average', 'max') - a, 'magro': uni(s, 'young', 'average', 'min') - a, 'forte': uni(s, 'young', 'max', 'average') - a,
        'idade': raca(s, 'old') - raca(s, 'young') + uni(s, 'old', 'average', 'average') - a, 'ombro': par('torso/measure-shoulder-dist') + par('torso/torso-vshape') * .5, 'peito': par('torso/measure-bust-circ') + par('torso/measure-underbust-circ') * .7,
        'cintura': par('torso/measure-waist-circ'), 'quadril': par('torso/measure-hips-circ'), 'barriga': alvo('stomach/stomach-pregnant-incr') * .5 + alvo('stomach/stomach-tone-decr') * .5, 'coxa': par('legs/measure-thigh-circ') + (lr('legs/?-upperleg-fat-incr') - lr('legs/?-upperleg-fat-decr')) / 2,
        'perna': par('legs/measure-upperleg-height') + par('legs/measure-lowerleg-height'), 'braco': par('arms/measure-upperarm-circ') + (lr('arms/?-lowerarm-fat-incr') - lr('arms/?-lowerarm-fat-decr')) / 4, 'pescoco': par('neck/measure-neck-circ')}
    if s == 'f': r['busto'] = alvo('breast/female-young-averagemuscle-averageweight-maxcup-averagefirmness') * .5
    # "cheio": cresce por igual na direção da pele, com peso por região (barriga > quadril > peito > coxa > braço)
    b = base(s); w, J = pose(b); a = b[T]; n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); nn = np.zeros((NB, 3))
    for k in range(3): np.add.at(nn, T[:, k], n)
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12); y = w[:, 1]; f = lambda c, l: np.exp(-((y - c) / l) ** 2); R = np.where(PARTE == 0, .30 + .95 * f(1.06, .15) + .45 * f(.90, .12) + .35 * f(1.26, .12), 0); R = np.where(y > 1.44, .30 * np.exp(-((y - 1.44) / .06) ** 2) + .08, R); R = np.where(PARTE == 2, .12 + .62 * np.clip((y - .30) / .55, 0, 1), R); d = np.minimum(np.linalg.norm(w - J['l-shoulder'], axis=1), np.linalg.norm(w - J['r-shoulder'], axis=1)); R = np.where(PARTE == 1, np.interp(d, [0, .15, .30, .55, .65], [.42, .42, .30, .10, .03]), R); R[y < .12] = .02
    for _ in range(12): nn = .5 * nn + .5 * (VIZ @ nn)
    for _ in range(14): R = .5 * R + .5 * (VIZ @ R)
    r['cheio'] = np.zeros_like(V); r['cheio'][:NB] = nn * (R * .030 * 17.3 / ALT)[:, None]; return {k: suave(d, MOLE[k]) for k, d in r.items()}
H = .032; O = np.array([0, -.04, -.36]); N = np.array([26, 61, 24]) # só a metade esquerda (x >= 0): a outra é espelho
def grade(): return np.stack(np.meshgrid(*[O[k] + H * np.arange(N[k]) for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
class Espalha: # leva o movimento da pele para a grade, com média que alarga longe do corpo
    def __init__(s, v, n=9000, k=140, sig=.022):
        a = v[T]; ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) * (a.mean(1)[:, 0] >= 0); r = np.random.default_rng(3); t = r.choice(len(T), n, p=ar / ar.sum()); u = np.sqrt(r.random(n)); w = r.random(n); s.t = T[t]; s.b = np.stack([1 - u, u * (1 - w), u * w], 1)
        p = (v[s.t] * s.b[:, :, None]).sum(1); d, s.i = cKDTree(np.concatenate([p, p * [-1, 1, 1]])).query(grade(), k); r0 = d[:, :1]; w = np.exp(-(d ** 2 - r0 ** 2) / (2 * np.maximum(sig, .55 * r0) ** 2)); s.w = w / w.sum(1, keepdims=True)
    def __call__(s, d): q = (d[s.t] * s.b[:, :, None]).sum(1); return np.einsum('ij,ijk->ik', s.w, np.concatenate([q, q * [-1, 1, 1]])[s.i]).reshape(*N, 3)
def amostra(C, p): # lê o campo em qualquer ponto
    q = np.clip((np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1) - O) / H, 0, N - 1.001); i = q.astype(int); f = q - i; r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + C[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * ((f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2]))[:, None]
    r[:, 0] *= np.where(p[:, 0] < 0, -1., 1.); return r
if __name__ == '__main__':
    s = sys.argv[1]; b = base(s); al = alavancas(s); K = list(al); u0, J0 = pose(b); g0 = folga(u0); es = Espalha(u0); m0 = medir(u0, J0, s); nomes = list(m0); Cs, A = [], []
    for k in K:
        (p, Jp), (q, Jq) = pose(b + al[k] * .6, g0), pose(b - al[k] * .6, g0); C = es((p - q) / 1.2); j = {n: (Jp[n] - Jq[n]) / 1.2 for n in J0}; a, c = [medir(u0 + amostra(C, u0) * h, {n: J0[n] + j[n] * h for n in J0}, s) for h in (.6, -.6)]; Cs.append(C); A.append([(a[n] - c[n]) / 1.2 for n in nomes])
    o, _ = pose(base('mf'.replace(s, ''))); Ud = np.array([amostra(C, u0) for C in Cs]); n = len(K); I = np.eye(n); f = lambda w: volume(u0 + np.tensordot(w, Ud, 1)); v0 = f(0 * I[0]); fp = np.array([f(i) for i in I]); fm = np.array([f(-i) for i in I]); Hv = np.diag(fp + fm - 2 * v0)
    for i in range(n):
        for j in range(i): Hv[i, j] = Hv[j, i] = f(I[i] + I[j]) - fp[i] - fp[j] + v0
    pickle.dump(dict(K=K, C=np.array(Cs), A=np.array(A).T, nomes=nomes, m0=np.array([m0[n] for n in nomes]), v0=v0, gv=(fp - fm) / 2, H=Hv, troca=es(o - u0), J0=J0), open(f'campos_{s}.pkl', 'wb')); print(s, {k: round(float(x), 3) for k, x in m0.items()})
