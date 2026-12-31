import sys, pickle, os
from cima import *; from detalhe import *
from cam_det import plano_cima, detalhes_malha
M_SOMEM = ('mangal', 'mangar', 'punhol', 'punhor')
def guarda(n, p):
    os.makedirs('sim', exist_ok=True); por = [q.por for q in p.paineis]
    for q in p.paineis: q.por = None
    fo = p.__dict__.pop('fora', None); pickle.dump(p, open(f'sim/{n}.p', 'wb'))
def sim(n, f):
    a = f'sim/{n}.p'
    if os.path.exists(a) and '--sim' not in sys.argv: return pickle.load(open(a, 'rb'))
    p = f(); guarda(n, p); return p
def gradeM(**k): return grade('male_sdf.npz', **k)
def desprega(p, bolas, n=160):
    '''abre pregas fechadas que a simulação deixou: alisa só dentro das bolas (x, y, z, raio)'''
    from scipy.sparse import coo_matrix
    T = p.T; E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]]); M = coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(p.X), len(p.X))).tocsr(); M.data[:] = 1; g = np.maximum(np.asarray(M.sum(1)).ravel(), 1)[:, None]
    w = np.zeros(len(p.X))
    for *c, r in bolas: q = np.clip(1 - np.linalg.norm(p.X - ar(c), axis=1) / r, 0, 1); w = np.maximum(w, q * q * (3 - 2 * q))
    w = (np.minimum(1, w * 2.2) * .7)[:, None]
    for _ in range(n): p.X = p.X + w * (M @ p.X / g - p.X)
    return p
def corpo_calca():
    '''corpo já com calça, para a barra da parte de cima cair por fora dela'''
    G, J = gradeM()
    if os.path.exists('sim/jeans.p'): c = pickle.load(open('sim/jeans.p', 'rb')); G = une(G, c.X, c.T, .003)
    return G, J
# ---------- camisa ----------
def t_camisa(curta=False): return Tronco(larg=.545 if not curta else .56, comp_=.755, omb=.462, gola=.158, prof=.078, profc=.014, cava=.225, cai=.048, quadril=.545, barra_curva=.055 if not curta else .02)
def faz_camisa(curta=False, tri='tricoline'):
    G, J = corpo_calca(); t = t_camisa(curta); gl_, cg, L = t.gola_dobrada(.031, .050, .076, .012, .13); P = [t.painel(True, tri), t.painel(False, tri)]; c = t.costuras() + cg
    if curta: P += [t.manga(J, 'l', .245, .215, .190, tri), t.manga(J, 'r', .245, .215, .190, tri)]
    else:
        for l in 'lr': P.append(t.manga(J, l, .575, .200, .135, tri, punho=(.112,))); q, cc = t.punho(l, .575, .112, .062); P.append(q); c += cc
    p = Peca(P + gl_, c, .0115); return assenta(p, G, None, dobra=vinco([('pe', 'aba')]), t=(.25, .6, 1.3, .45), folga=.0045, esp0=.0045)
def det_camisa(nome, curta=False):
    p = sim(nome, lambda: faz_camisa(curta)); p = p if curta else desprega(p, [(-.213, 1.383, .076, .042), (.215, 1.390, .080, .038)]); t = t_camisa(curta); m = Modelo(nome); r = detalhes_malha(m, 0, p, t, 2); yo = t.yo; lc = .0165; topo = yo - t.prof; base = -t.bc
    for a in ('frente', 'costas'): r.barra(a, 'barra', .008, .0006, .0003); [r.emenda((a, 'gola' + l), ('pe', a + 'gola' + l), alt=.0004, sulco=.0012, ruga=.00015) for l in 'ED']
    r.chapa('frente', [(-lc, base - .02), (lc, base - .02), (lc, topo + .01), (-lc, topo + .01)], .0012)
    bx, by, bw, bh = .088, yo - .235, .056, .125; bol = ar([(bx - bw, by), (bx - bw, by - bh * .9), (bx, by - bh), (bx + bw, by - bh * .9), (bx + bw, by)]); r.chapa('frente', bol, .0009)
    r.chapa('costas', [(-t.O - .05, yo - .105), (t.O + .05, yo - .105), (t.O + .05, yo + .05), (-t.O - .05, yo + .05)], .0008)
    if curta: [r.barra('manga' + a, 'punho', .024) for a in 'lr']
    else: [(r.barra('punho' + a, 'livre', .005, .0004, .0002), r.emenda(('manga' + a, 'punho'), ('punho' + a, 'cola'), ruga=.0009, passo=.013)) for a in 'lr']
    r.barra('aba', 'fora', .0055, .0004, .0001); r.barra('aba', 'pontaD', .0055, .0004, .0001); r.barra('aba', 'pontaE', .0055, .0004, .0001)
    pl = plano_cima(t); cart = {}
    m.pano(p, {}, relevo=r, plano=plano_camisa(t), viradas=('aba',), somem=M_SOMEM); assar(m); L = []
    for a in ('frente', 'costas'): L.append(pesponto(0, a, paralela(aresta(p, a, 'barra'), .0065, .01, .01), 1, .0011))
    for x in (-lc + .005, lc - .005): L.append(pesponto(0, 'frente', reta((x, base + .004), (x, topo - .002)), 1, .0011))
    L.append(pesponto(0, 'frente', junto(ar(bol[0:1]) + [.0025, 0], bol[1:2] + [.0025, .0025], bol[2:3] + [0, .0025], bol[3:4] + [-.0025, .0025], bol[4:5] + [-.0025, 0]), 1, .0011)); L.append(pesponto(0, 'frente', reta((bx - bw, by - .024), (bx + bw, by - .024)), 1, .0011)); L.append(pesponto(0, 'costas', reta((-t.O + .012, yo - .102), (t.O - .012, yo - .102)), 1, .0011))
    for e in ('pontaD', 'fora', 'pontaE'): L.append(pesponto(0, 'aba', paralela(aresta(p, 'aba', e), .0055, .004, .004), 1, .0011))
    for a in 'lr': L += [pesponto(0, 'manga' + a, paralela(aresta(p, 'manga' + a, 'punho'), .023), 1, .0011)] if curta else [pesponto(0, 'punho' + a, paralela(aresta(p, 'punho' + a, e), .0055), 1, .0011) for e in ('livre', 'cola')]
    n = 7; ys = [topo - .012 - .088 * i for i in range(n) if topo - .012 - .088 * i > base + .06]
    for y in ys: L.append(botao(0, 'frente', (0, y), 2, .0056, .0026, furo_mat=3))
    if not curta: [L.append(botao(0, 'punho' + a, (s * .012 + .078 * 0 - .070 * s * 0 + (.02 if a == 'l' else .02), -.575 - .031), 2, .0050, .0024, furo_mat=3)) for a, s in (('l', 1), ('r', -1))]
    m.linhas(L); m.info = dict(vaga='cima'); fecha(m, 'm/' + nome, [dict(c=0, t='tricoline'), dict(c=0, t='linha', esc=.86, est=0), dict(hex='#eeeae0', t='borracha'), dict(hex='#77716a', t='liso')])
def plano_camisa(t, ang=52, extra=None):
    c = {'frente': lambda u: (u, np.zeros(len(u), int)), 'costas': lambda u: (u, np.ones(len(u), int))}; a = np.radians(ang)
    for l, s in (('l', 1), ('r', -1)):
        def f(u, s=s): d, x = -u[:, 1], np.abs(u[:, 0]); o = ar([t.O, t.yo - t.cai]); e = ar([np.sin(a), -np.cos(a)]); f_ = ar([-np.cos(a), -np.sin(a)]); return (o + d[:, None] * e + x[:, None] * f_ * .92) * [s, 1], (u[:, 0] < 0).astype(int)
        c['manga' + l] = f; c['punho' + l] = f
    g = lambda u: (np.stack([np.zeros(len(u)), np.full(len(u), t.yo - t.prof - .12)], 1), np.full(len(u), 1)); [c.setdefault(k, g) for k in ('pe', 'aba', 'gola', 'cosb', 'capuzl', 'capuzr')]; c.update(extra or {}); return plano_molde(c)
# ---------- polo ----------
def t_polo(): return Tronco(larg=.535, comp_=.715, omb=.455, gola=.165, prof=.080, profc=.016, cava=.215)
def faz_polo():
    G, J = corpo_calca(); t = t_polo(); gl_, cg, L = t.gola_dobrada(.026, .049, .068, .006, .12, 'golamole'); P = [t.painel(True, 'pique'), t.painel(False, 'pique')]; c = t.costuras() + cg
    for l in 'lr': P.append(t.manga(J, l, .205, .195, .168, 'pique', punho=(.160,))); q, cc = t.punho(l, .205, .158, .022, 'ribana'); P.append(q); c += cc
    p = Peca(P + gl_, c, .0115); return assenta(p, G, None, dobra=vinco([('pe', 'aba')]), t=(.25, .6, 1.2, .45), folga=.0045, esp0=.0045)
def det_polo():
    p = sim('polo', faz_polo); t = t_polo(); m = Modelo('polo'); r = detalhes_malha(m, 0, p, t, 2); lc = .0155; topo = t.yo - t.prof; fim = topo - .150
    for a in ('frente', 'costas'): r.barra(a, 'barra'); [r.emenda((a, 'gola' + l), ('pe', a + 'gola' + l), alt=.0004, sulco=.0012, ruga=.00015) for l in 'ED']
    [r.emenda(('manga' + a, 'punho'), ('punho' + a, 'cola'), ruga=.0004) for a in 'lr']; r.chapa('frente', [(-lc, fim), (lc, fim), (lc, topo + .02), (-lc, topo + .02)], .0013); m.pano(p, {'aba': 1, 'pe': 1, 'punhol': 1, 'punhor': 1}, relevo=r, plano=plano_camisa(t), viradas=('aba',), somem=M_SOMEM); assar(m); L = []
    for a in ('frente', 'costas'): L += [pesponto(0, a, paralela(aresta(p, a, 'barra'), d), 2) for d in (.0195, .0145)]
    L += [pesponto(0, 'frente', junto(ar([(-lc + .003, topo - .002)]), ar([(-lc + .003, fim + .003)]), ar([(lc - .003, fim + .003)]), ar([(lc - .003, topo - .002)])), 2, .0011), pesponto(0, 'frente', reta((-lc + .003, fim + .014), (lc - .003, fim + .014)), 2, .0011)]
    for y in (topo - .014, topo - .062, topo - .110): L.append(botao(0, 'frente', (0, y), 3, .0055, .0026, furo_mat=4))
    m.linhas(L); fecha(m, 'm/polo', [dict(c=0, t='pique'), dict(c=0, t='ribana', L=.55, a=.8), dict(c=0, t='linha', esc=.82, est=0), dict(c=0, t='borracha', esc=1.25), dict(c=0, t='liso', esc=.4)])
# ---------- regata ----------
def t_regata(): return Tronco(larg=.51, comp_=.72, omb=.355, gola=.205, prof=.135, profc=.045, cava=.245, cai=.022, cavado=.022)
def faz_regata():
    G, J = corpo_calca(); t = t_regata(); g, cg, _ = t.faixa_gola(.011, 'ribana', incl=.85); P = [t.painel(True, 'malha'), t.painel(False, 'malha'), g]; p = Peca(P, t.costuras(False) + cg, .0115); return assenta(p, G, lambda p: encolhe(p, 'gola', .90, 0, .011), t=(.25, .5, 1.1, .5))
def det_regata():
    p = sim('regata', faz_regata); t = t_regata(); m = Modelo('regata'); r = Relevo(p); r.emendas([(('frente', 'ombro' + l), ('costas', 'ombro' + l)) for l in 'ED'] + [(('frente', 'lado' + l), ('costas', 'lado' + l)) for l in 'ED'], ruga=.0002)
    for a in ('frente', 'costas'): r.barra(a, 'barra'); [r.emenda((a, 'gola' + l), ('gola', a + 'gola' + l), alt=.0004, sulco=.0012, ruga=.0003) for l in 'ED']; [r.barra(a, 'cava' + l, .011, .0011, .0004) for l in 'ED']
    m.pano(p, {'gola': 1}, relevo=r, plano=plano_camisa(t)); assar(m); L = []
    for a in ('frente', 'costas'): L += [pesponto(0, a, paralela(aresta(p, a, 'barra'), d), 2) for d in (.0195, .0145)] + [pesponto(0, a, paralela(aresta(p, a, 'cava' + l), d), 2) for l in 'ED' for d in (.0095, .0025)] + [pesponto(0, a, paralela(aresta(p, a, 'gola' + l), .003), 2) for l in 'ED']
    m.linhas(L); fecha(m, 'm/regata', [dict(c=0, t='malha'), dict(c=1, t='ribana', L=.5, a=.5), dict(c=0, t='linha', esc=.82, est=0)])
# ---------- camiseta ----------
def t_cam(v): return dict(reta=Tronco(), justa=Tronco(larg=.49, comp_=.695, omb=.43, cava=.20), over=Tronco(larg=.62, comp_=.745, omb=.56, gola=.20, prof=.098, cava=.245, cai=.055), longa=Tronco(larg=.535, comp_=.725, omb=.455))[v]
MANGA = dict(reta=(.215, .205, .185), justa=(.20, .180, .155), over=(.215, .245, .225), longa=(.62, .190, .098))
def faz_cam(v):
    G, J = corpo_calca(); t = t_cam(v); g, cg, _ = t.faixa_gola(.020); a = MANGA[v]; kw = dict(meio=(.128)) if v == 'longa' else {}; p = Peca([t.painel(True, 'malha'), t.painel(False, 'malha'), t.manga(J, 'l', *a, 'malha', **kw), t.manga(J, 'r', *a, 'malha', **kw), g], t.costuras() + cg, .0115); return assenta(p, G, lambda p: encolhe(p, 'gola', .80, 0, .02), t=(.25, .5, 1.1, .45))
def det_cam(v):
    n = {'reta': 'camiseta', 'justa': 'camisetajusta', 'over': 'camisetaover', 'longa': 'camisetalonga'}[v]; p = sim(n, lambda: faz_cam(v)); t = t_cam(v); m = Modelo(n); r = detalhes_malha(m, 0, p, t, 2)
    for a in ('frente', 'costas'): r.barra(a, 'barra'); [r.emenda((a, 'gola' + l), ('gola', a + 'gola' + l), alt=.0004, sulco=.0013, ruga=.0004) for l in 'ED']
    for a in 'lr': r.barra('manga' + a, 'punho')
    m.pano(p, {'gola': 1}, relevo=r, plano=plano_camisa(t), somem=M_SOMEM); assar(m); L = []
    for a in ('frente', 'costas'): L += [pesponto(0, a, paralela(aresta(p, a, 'barra'), d), 2) for d in (.0195, .0145)] + [pesponto(0, a, paralela(aresta(p, a, 'gola' + l), .0045), 2) for l in 'ED']
    for a in 'lr': L += [pesponto(0, 'manga' + a, paralela(aresta(p, 'manga' + a, 'punho'), d), 2) for d in (.0195, .0145)]
    m.linhas(L); fecha(m, 'm/' + n, [dict(c=0, t='malha'), dict(c=0, t='ribana', L=.8), dict(c=0, t='linha', esc=.82, est=0)])
# ---------- suéter ----------
def t_sueter(): return Tronco(larg=.55, comp_=.62, omb=.47, gola=.195, prof=.085, profc=.02, cava=.225, quadril=.53)
def barra_elastica(t, alt, k, mat='ribana', nome='cos'):
    '''faixa elástica na barra: frente e costas numa volta só'''
    L = 4 * t.q; pf, pb = t.por(True), t.por(False); a = [('livre', reta((0, -alt), (L, -alt))), ('fim', reta((L, -alt), (L, 0))), ('b', reta((L, 0), (L / 2, 0))), ('a', reta((L / 2, 0), (0, 0))), ('ini', reta((0, 0), (0, -alt)))]
    def f(P): x = P[:, 0]; fr = x <= L / 2; xs = np.where(fr, x - t.q, t.q - (x - L / 2)); A = pf(np.stack([xs, P[:, 1]], 1)); B = pb(np.stack([xs, P[:, 1]], 1)); return np.where(fr[:, None], A, B)
    return Painel(nome, a, f, mat), [(('frente', 'barra'), (nome, 'a')), (('costas', 'barra'), (nome, 'b')), ((nome, 'ini'), (nome, 'fim'))]
def enc_faixas(L):
    def f(p):
        r = np.ones((len(p.T), 2)); n = [q.nome for q in p.paineis]
        for nome, k in L: r[p.pid == n.index(nome), 0] = k
        return r
    return f
def faz_sueter():
    G, J = corpo_calca(); t = t_sueter(); g, cg, _ = t.faixa_gola(.026, 'ribana'); b, cb = barra_elastica(t, .062, 1); P = [t.painel(True, 'trico'), t.painel(False, 'trico')]; c = t.costuras() + cg + cb
    for l in 'lr': P.append(t.manga(J, l, .565, .205, .125, 'trico', punho=(.105,), meio=.152)); q, cc = t.punho(l, .565, .105, .065, 'ribana'); P.append(q); c += cc
    p = Peca(P + [g, b], c, .0125); e0 = enc_faixas([('cos', .86), ('punhol', .82), ('punhor', .82)])
    def e(p): r = e0(p); r2 = encolhe(p, 'gola', .82, 0, .026); return r * r2
    return assenta(p, G, e, t=(.25, .6, 1.3, .45), folga=.006, esp=.006)
def det_malharia(n, t, fz, mat, alt_c, detalhe=None):
    p = sim(n, fz); m = Modelo(n); r = detalhes_malha(m, 0, p, t, 2)
    for a, b in (('frente', 'a'), ('costas', 'b')): r.emenda((a, 'barra'), ('cos', b), ruga=.0010, passo=.012, sulco=.0016)
    if any(q.nome == 'gola' for q in p.paineis): [r.emenda((a, 'gola' + l), ('gola', a + 'gola' + l), alt=.0006, sulco=.0016, ruga=.0003) for l in 'ED' for a in ('frente', 'costas')]
    [r.emenda(('manga' + a, 'punho'), ('punho' + a, 'cola'), ruga=.0010, passo=.012, sulco=.0016) for a in 'lr']; return p, m, r
def det_sueter():
    t = t_sueter(); p, m, r = det_malharia('sueter', t, faz_sueter, 'trico', .062); m.pano(p, {'gola': 1, 'cos': 1, 'punhol': 1, 'punhor': 1}, relevo=r, plano=plano_camisa(t, extra={'cos': lambda u: (np.stack([np.where(u[:, 0] <= 2 * t.q, u[:, 0] - t.q, 3 * t.q - u[:, 0]), u[:, 1]], 1), (u[:, 0] > 2 * t.q).astype(int))}), somem=M_SOMEM); assar(m); fecha(m, 'm/sueter', [dict(c=0, t='trico'), dict(c=0, t='ribana', L=1.6, a=1.3)], esp=.004)
FAZ = dict(camisa=lambda: det_camisa('camisa'), camisacurta=lambda: det_camisa('camisacurta', True), polo=det_polo, regata=det_regata, camiseta=lambda: det_cam('reta'), camisetajusta=lambda: det_cam('justa'), camisetaover=lambda: det_cam('over'), camisetalonga=lambda: det_cam('longa'), sueter=det_sueter)
if __name__ == '__main__':
    for n in sys.argv[1:]:
        if n in FAZ: print('==', n, flush=True); FAZ[n]()
