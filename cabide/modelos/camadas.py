# Moletom, jaquetas e blazer: frente aberta, capuz, lapela.
import sys
from baixo import *; from pecas_cima import *
def metade(t, sx, mat, nome, cf=0., corte=None):
    '''meia frente (sx=1: lado do coração). corte(t): curva da borda da frente, de baixo para cima, até o decote'''
    e = (lambda c: c) if sx > 0 else esp_; g = t.gola(True)
    if corte is None: borda = reta((cf, t.yo - t.prof), (cf, 0)); a = [('barra', reta((cf, 0), (t.q, 0))), ('ladoE', t.lado()), ('cavaE', t.cavac(True)), ('ombroE', reta((t.O, t.yo - t.cai), (t.g, t.yo))), ('golaE', junto(g[:-1], ar([(cf, t.yo - t.prof)])) if cf else g), ('borda', borda)]
    else: a = corte(t)
    pf = t.por(True)
    if sx < 0: a = [(n.replace('E', 'D'), c[::-1] * [-1, 1]) for n, c in a][::-1]
    return a
def pinta_aberto(t, abre):
    '''afasta as duas metades da frente: abre(y) em metros'''
    pf = t.por(True)
    def f(P): Q = pf(P); s = np.where(P[:, 0] >= 0, 1, -1); return Q + np.stack([s * abre(P[:, 1]) * np.exp(-(abs(P[:, 0]) / .16) ** 2), np.zeros(len(P)), np.zeros(len(P))], 1)
    return f
def frente_aberta(t, mat, abre=lambda y: np.interp(y, [0, .5, .7], [.085, .05, .02])):
    f = pinta_aberto(t, abre); return [Painel('frente_l', metade(t, 1, mat, ''), f, mat), Painel('frente_r', metade(t, -1, mat, ''), f, mat)]
def cost_aberta(t):
    c = []
    for l, k, mg in (('E', 'l', 'mangal'), ('D', 'r', 'mangar')): f = 'frente_' + k; c += [((f, 'lado' + l), ('costas', 'lado' + l)), ((f, 'ombro' + l), ('costas', 'ombro' + l)), ((f, 'cava' + l), (mg, 'cabF')), (('costas', 'cava' + l), (mg, 'cabT')), ((mg, 'baixoF'), (mg, 'baixoT'))]
    return c
def faixa_aberta(t, alt, mat, nome, incl, abre, leque=0.):
    '''gola em pé que começa e acaba na abertura da frente'''
    P, c, L = t.faixa_gola(alt, mat, nome, incl, fecha=False); f0 = P.por; pa = pinta_aberto(t, abre); ga, gb = t.gola(True), t.gola(False); pb = t.por(False); seq = np.concatenate([pa(ga[::-1] + [1e-6, 0]), pb(gb), pb(esp_(gb)), pa(esp_(ga)[::-1] - [1e-6, 0])]); sl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(seq, axis=0), axis=1))]; sl *= L / sl[-1]
    def f(Q): b = np.stack([np.interp(Q[:, 0], sl, seq[:, k]) for k in range(3)], 1); d = ar([0, 0, .025]) - b; d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); return b + d * (Q[:, 1:] * incl) + ar([0, 1., 0]) * Q[:, 1:] * np.sqrt(1 - incl ** 2)
    P.por = f; c = [((('frente_l' if a[1] == 'golaE' else 'frente_r') if a[0] == 'frente' else a[0], a[1]), b) for a, b in c]; return P, c, L
def cos_aberto(t, alt, mat, abre, nome='cos'):
    '''barra em volta, aberta na frente'''
    q = t.q; L = 4 * q; pf, pb = pinta_aberto(t, abre), t.por(False); a = [('livre', reta((0, -alt), (L, -alt))), ('fim', reta((L, -alt), (L, 0))), ('c', reta((L, 0), (3 * q, 0))), ('b', reta((3 * q, 0), (q, 0))), ('a', reta((q, 0), (0, 0))), ('ini', reta((0, 0), (0, -alt)))]
    def f(P): x = P[:, 0]; A = pf(np.stack([np.where(x < 2 * q, np.maximum(x, 1e-6), np.minimum(x - L, -1e-6)), P[:, 1]], 1)); B = pb(np.stack([2 * q - x, P[:, 1]], 1)); return np.where(((x <= q) | (x >= 3 * q))[:, None], A, B)
    return Painel(nome, a, f, mat), [(('frente_l', 'barra'), (nome, 'a')), (('costas', 'barra'), (nome, 'b')), (('frente_r', 'barra'), (nome, 'c'))]
def alvo_borda(p, paineis, k=.5, arestas=('borda',)):
    kk = np.zeros(len(p.X))
    for q in paineis:
        for a in arestas:
            if (q, a) in p.borda: kk[p.borda[q, a]] = k
    return kk
def assenta2(p, G, bordas, escala=None, folga=.010, dobra=None, kdobra=1., t=(.3, .6, 1.3, .45), esp=.006, k=.5, pares=None, arestas=('borda',), vento=None):
    '''igual ao assenta, mas segura de leve a abertura da frente'''
    p.X0c = p.X.copy(); a = dict(escala=escala, folga=folga, dobra=dobra, kdobra=kdobra); e = lambda: dict(alvo=p.X0c, kalvo=alvo_borda(p, bordas, k, arestas), pares=pares(p) if pares else None)
    simular(p, G, t[0], grav=1.5, amort=12, esp=esp, atrito=.05, vento=vento, **a, **e()); simular(p, G, t[1], grav=5, amort=6, esp=esp, vento=vento, **a, **e()); simular(p, G, t[2], amort=3, esp=esp, **a, **e()); V = p.X0c; p.subdivide(); n = len(V); X0 = p.X.copy(); X0[:n] = V; p.X0c = X0; kz = e()
    bd = kz['kalvo']; bd[n:] = 0; kz['kalvo'] = bd; a2 = dict(a, esp=min(esp, .0048)); simular(p, G, t[3], dt=3.6e-4, amort=6, **a2, **kz); kz = e(); kz['kalvo'][n:] = 0; simular(p, G, .12, dt=3.6e-4, amort=40, **a2, **kz); return p
def vestido_por_baixo(folga=.004):
    '''corpo com calça e camisa: o casaco cai por fora'''
    G, J = corpo_calca()
    for n in ('camiseta', 'polo'):
        if os.path.exists(f'sim/{n}.p'):
            c = pickle.load(open(f'sim/{n}.p', 'rb')); nm = [q.nome for q in c.paineis]; k = ~np.isin(c.pid, [i for i, q in enumerate(nm) if q.startswith('manga') or q in ('punhol', 'punhor', 'aba')]); X = c.X.copy(); X[:, [0, 2]] = ar([0, .02]) + (X[:, [0, 2]] - ar([0, .02])) * .95; G = une(G, X, c.T[k], folga); break
    return G, J
def plano_aberto(t, extra=None):
    f = plano_camisa(t, extra={'frente_l': lambda u: (u, np.zeros(len(u), int)), 'frente_r': lambda u: (u, np.zeros(len(u), int)), **(extra or {})}); return f
# ---------- moletom ----------
def t_mol(): return Tronco(larg=.585, comp_=.625, omb=.50, gola=.205, prof=.095, profc=.02, cava=.245, cai=.05, quadril=.565)
def capuz(t, mat='moletom', alto=.335, fundo=.245):
    ga, gb = t.gola(True), t.gola(False); la, lb = comp(ga), comp(gb); L = la + lb; pa, pb = t.por(True), t.por(False); seq = np.concatenate([pa(ga[::-1]), pb(gb)]); sl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(seq, axis=0), axis=1))]; sl *= L / sl[-1]; P, c = [], []
    for l, sx in (('l', 1), ('r', -1)):
        tras = bez((L, 0), (L + .035, alto * .45), (L + .02, alto * .96), (L * .58, alto)); cima_ = bez((L * .58, alto), (L * .4, alto * 1.01), (.025, alto * .99)); a = [('colaF', reta((0, 0), (la, 0))), ('colaT', reta((la, 0), (L, 0))), ('tras', tras), ('cima', cima_), ('rosto', bez((.025, alto * .99), (.012, alto * .5), (0, 0)))]
        def f(Q, sx=sx):
            x = np.clip(Q[:, 0], 0, L); b = np.stack([np.interp(x, sl, seq[:, k]) for k in range(3)], 1); y = Q[:, 1:]; k = np.clip(y / alto, 0, 1); e = np.clip((Q[:, :1] / L), 0, 1.2); c = b + ar([0, 1., 0]) * y * (.94 - .25 * k) - ar([0, 0, 1.]) * (k * (.045 + .055 * e)); c[:, 0] *= (1 - .55 * k[:, 0] ** 2.5 * 1.); c[:, 0] = np.maximum(c[:, 0], 0) + .0005; c[:, 0] = np.where(Q[:, 0] >= L * .999, .0, c[:, 0]) if False else c[:, 0]; yp, zp = seq[:, 1].max() + .012, seq[:, 2].min() + .012; th = np.radians(118) * liso(.01, .17, Q[:, 1]); dy, dz = c[:, 1] - yp, c[:, 2] - zp; c[:, 1], c[:, 2] = yp + dy * np.cos(th) + dz * np.sin(th), zp + dz * np.cos(th) - dy * np.sin(th); return c * [sx, 1, 1]
        P.append(Painel('capuz' + l, a, f, mat)); E = 'E' if l == 'l' else 'D'; c += [(('frente', 'gola' + E), ('capuz' + l, 'colaF')), (('costas', 'gola' + E), ('capuz' + l, 'colaT'))]
    return P, c + [(('capuzl', 'tras'), ('capuzr', 'tras')), (('capuzl', 'cima'), ('capuzr', 'cima'))]
def faz_moletom():
    G, J = corpo_calca(); t = t_mol(); b, cb = barra_elastica(t, .062, 1); P = [t.painel(True, 'moletom'), t.painel(False, 'moletom')]; c = t.costuras() + cb; Q, cq = capuz(t); P += Q; c += cq
    for l in 'lr': P.append(t.manga(J, l, .555, .225, .138, 'moletom', punho=(.108,), meio=.172)); q, cc = t.punho(l, .555, .108, .065, 'ribana'); P.append(q); c += cc
    p = Peca(P + [b], c, .0135); e = enc_faixas([('cos', .84), ('punhol', .84), ('punhor', .84)]); k = dict(escala=e, folga=.007)
    simular(p, G, .35, grav=2., amort=10, esp=.006, atrito=.05, **k); simular(p, G, .6, grav=8, amort=5, esp=.006, **k); simular(p, G, 1.4, amort=3, esp=.006, **k); p.subdivide(); simular(p, G, .42, dt=3.6e-4, amort=6, esp=.005, **k); simular(p, G, .12, dt=3.6e-4, amort=40, esp=.005, **k); return p
def cordoes(m, ip, painel, y0, dx, mat, comp_=.20, abre=.010):
    X, N, at, _, _ = no_pano(m, ip, painel, [(.004, y0)]); p = m.partes[ip]; q = [X[0] - N[0] * .002, X[0] + N[0] * .007]
    for k in range(1, 18):
        y = q[1][1] - comp_ / 17 * k; x = q[1][0] + dx * (abre * (1 - np.exp(-k / 5.)) + .0035 * np.sin(k * .55)); o, uu = raios(p['X'], p['T'], [[x, y, .8]], [[0, 0, -1.]]); z = .8 - uu[0, 2] if o[0] >= 0 else q[-1][2]; q.append(ar([x, y, min(z + .0050, q[-1][2] + .006)]))
    q = ar(q); q[2:, 2] = np.convolve(np.r_[q[2, 2], q[2:, 2], q[-1, 2]], [.25, .5, .25], 'valid'); return [tubo(q, .0026, mat, at=at[0]), tubo(q[-3:] + [0, -.004, .0003], .0033, mat, at=at[0])]
def det_moletom():
    p = sim('moletom', faz_moletom); t = t_mol(); m = Modelo('moletom'); r = detalhes_malha(m, 0, p, t, 2)
    for a, b in (('frente', 'a'), ('costas', 'b')): r.emenda((a, 'barra'), ('cos', b), ruga=.0012, passo=.014, sulco=.0018)
    [r.emenda(('manga' + a, 'punho'), ('punho' + a, 'cola'), ruga=.0012, passo=.014, sulco=.0018) for a in 'lr']; r.emendas([(('frente', 'golaE'), ('capuzl', 'colaF')), (('frente', 'golaD'), ('capuzr', 'colaF')), (('costas', 'golaE'), ('capuzl', 'colaT')), (('costas', 'golaD'), ('capuzr', 'colaT')), (('capuzl', 'tras'), ('capuzr', 'tras')), (('capuzl', 'cima'), ('capuzr', 'cima'))]); [r.barra('capuz' + a, 'rosto', .024, .0012, .0006) for a in 'lr']
    w, h = .165, .195; bo = ar([(-w, .004), (w, .004), (w, .062), (w * .62, h), (-w * .62, h), (-w, .062)]); r.chapa('frente', bo, .0026, .0014); [r.fenda('frente', bez((s * w, .062), (s * w * .80, h * .60), (s * w * .62, h)), .0045, .0020) for s in (1, -1)]
    L2 = 2 * t.q; m.pano(p, {'cos': 1, 'punhol': 1, 'punhor': 1}, relevo=r, plano=plano_camisa(t, extra={'cos': lambda u: (np.stack([np.where(u[:, 0] <= L2, u[:, 0] - t.q, 3 * t.q - u[:, 0]), u[:, 1]], 1), (u[:, 0] > L2).astype(int))}), somem=M_SOMEM); assar(m)
    W = [('frente', reta((w * .60, h - .004), (-w * .60, h - .004))), ('frente', reta((-w + .003, .008), (-w + .003, .060))), ('frente', reta((w - .003, .008), (w - .003, .060)))] + [('frente', bez((s * (w - .012), .062), (s * (w * .80 - .010), h * .60), (s * (w * .62 - .010), h - .002))) for s in (1, -1)] + [('capuz' + a, paralela(aresta(p, 'capuz' + a, 'rosto'), .022)) for a in 'lr'] + [(a, paralela(aresta(p, a, e), d)) for a in ('frente', 'costas') for e in ('cavaE', 'cavaD') for d in (.004,)]
    m.linhas([pesponto(0, a, c, 2) for a, c in W]); m.linhas(cordoes(m, 0, 'capuzl', .030, 1, 3) + cordoes(m, 0, 'capuzr', .030, -1, 3)); [m.linhas([botao(0, 'capuz' + a, (.012, .032), 4, .0050, .0012, perfil=[(.45, .6), (.6, 1), (.9, 1), (1, .1)])]) for a in 'lr']; fecha(m, 'm/moletom', [dict(c=0, t='moletom'), dict(c=0, t='ribana', L=1.3, a=1.1), dict(c=0, t='linha', esc=.82, est=0), dict(hex='#eeece6', t='tricoline', L=.5, a=2.5, est=0), dict(hex='#9b9da1', t='metal', est=0)], esp=.004)
# ---------- jaqueta de náilon (bomber) ----------
def t_jaq(): return Tronco(larg=.60, comp_=.60, omb=.495, gola=.190, prof=.080, profc=.018, cava=.250, cai=.05, quadril=.575)
ABRE = lambda y: np.interp(y, [-.1, 0, .45, .56], [.105, .10, .062, .030])
def faz_jaqueta():
    G, J = vestido_por_baixo(); t = t_jaq(); P = frente_aberta(t, 'nylon', ABRE) + [t.painel(False, 'nylon')]; c = cost_aberta(t); g, cg, _ = faixa_aberta(t, .052, 'ribana', 'gola', .30, ABRE); b, cb = cos_aberto(t, .065, 'ribana', ABRE); P += [g, b]; c += cg + cb
    for l in 'lr': P.append(t.manga(J, l, .565, .230, .140, 'nylon', punho=(.108,), meio=.180)); q, cc = t.punho(l, .565, .108, .065, 'ribana'); P.append(q); c += cc
    p = Peca(P, c, .0135); e = enc_faixas([('cos', .85), ('punhol', .84), ('punhor', .84), ('gola', .94)]); return assenta2(p, G, ('frente_l', 'frente_r', 'cos', 'gola'), e, folga=.009, k=.35, arestas=('borda', 'ini', 'fim'))
def borda3d(m, ip, seq):
    '''caminho 3D ao longo de bordas do molde: [(painel, curva)]'''
    return [no_pano(m, ip, a, amostra(ar(c), max(2, int(comp(c) / .008)))) for a, c in seq]
def det_jaqueta():
    p = sim('jaqueta', faz_jaqueta); t = t_jaq(); m = Modelo('jaqueta'); r = Relevo(p)
    for l, k, mg in (('E', 'l', 'mangal'), ('D', 'r', 'mangar')): f = 'frente_' + k; r.emendas([((f, 'ombro' + l), ('costas', 'ombro' + l)), ((f, 'cava' + l), (mg, 'cabF')), (('costas', 'cava' + l), (mg, 'cabT')), ((f, 'lado' + l), ('costas', 'lado' + l))], ruga=.0007, passo=.012); r.emenda((f, 'gola' + l), ('gola', 'frentegola' + l), ruga=.0006); r.emenda(('costas', 'gola' + l), ('gola', 'costasgola' + l), ruga=.0006); r.emenda((mg, 'punho'), ('punho' + k, 'cola'), ruga=.0016, passo=.013, sulco=.002)
    for a, b in (('frente_l', 'a'), ('costas', 'b'), ('frente_r', 'c')): r.emenda((a, 'barra'), ('cos', b), ruga=.0016, passo=.013, sulco=.002)
    W = []
    for k, s in (('l', 1), ('r', -1)): a, b = ar((s * .215, .175)), ar((s * .150, .030)); u = (b - a) / np.linalg.norm(b - a); nn = ar([-u[1], u[0]]) * s; bo = ar([a - nn * .011, b - nn * .011, b + nn * .011, a + nn * .011]); r.chapa('frente_' + k, bo, .0024, .0012); r.fenda('frente_' + k, ar([a + nn * .011, b + nn * .011]), .004, .0016); W += [('frente_' + k, ar([a - nn * .0135, b - nn * .0135])), ('frente_' + k, ar([(s * .012, .004), (s * .012, t.yo - t.prof - .002)]))]; r.linha('frente_' + k, ar([(s * .010, 0), (s * .010, t.yo - t.prof)]), .0010, .0012, .0005)
    m.pano(p, {'gola': 1, 'cos': 1, 'punhol': 1, 'punhor': 1}, relevo=r, plano=plano_aberto(t, {'cos': plano_cos_ab(t)}), somem=()); assar(m); m.linhas([pesponto(0, a, c, 2) for a, c in W]); L = 4 * t.q
    for k, s, xc in (('l', 1, 0.), ('r', -1, L)): # zíper
        ca = [('cos', reta((xc + s * .0012, -.063), (xc + s * .0012, -.001))), ('frente_' + k, reta((s * .0012, .001), (s * .0012, t.yo - t.prof - .001)))]; B = borda3d(m, 0, ca); X = np.concatenate([b[0] for b in B]); N = np.concatenate([b[1] for b in B]); at = np.concatenate([b[2] for b in B]); dd = np.concatenate([b[3] for b in B]); dd /= np.linalg.norm(dd, axis=1, keepdims=True); m.linhas([tubo(X - dd * s * .0020, .0023, 3, seg=6, at=at[len(at) // 2])])
        if k == 'l': c0 = X[3] - dd[3] * s * .002 + N[3] * .002; m.linhas([tubo([c0 + [0, .008, .001], c0 + [0, -.004, .002]], .0050, 4, seg=8, at=at[3]), tubo([c0 + [0, -.002, .005], c0 + [.002, -.018, .006], c0 + [.003, -.034, .005]], .0028, 4, seg=6, at=at[3])])
    m.info = dict(forro='#34343a'); fecha(m, 'm/jaqueta', [dict(c=0, t='nylon', forro=1), dict(c=0, t='ribana', L=1.2, a=1.1, esc=.9), dict(c=0, t='linha', esc=.8, est=0), dict(hex='#b9b9bd', t='ziper', est=0), dict(hex='#b9b9bd', t='metal', est=0)], esp=.004)
def plano_cos_ab(t): L = 4 * t.q; return lambda u: (np.stack([np.where(u[:, 0] <= t.q, u[:, 0], np.where(u[:, 0] >= 3 * t.q, u[:, 0] - L, 2 * t.q - u[:, 0])), u[:, 1]], 1), ((u[:, 0] > t.q) & (u[:, 0] < 3 * t.q)).astype(int))
# ---------- jaqueta jeans ----------
def t_jj(): return Tronco(larg=.565, comp_=.585, omb=.475, gola=.185, prof=.080, profc=.018, cava=.240, cai=.05, quadril=.535)
ABJ = lambda y: np.interp(y, [-.1, 0, .45, .56], [.085, .08, .052, .028])
def faz_jj():
    G, J = vestido_por_baixo(); t = t_jj(); P = frente_aberta(t, 'jeans', ABJ) + [t.painel(False, 'jeans')]; c = cost_aberta(t); gl_, cg = gola_aberta(t, .026, .052, .080, ABJ); b, cb = cos_aberto(t, .042, 'jeans', ABJ); P += gl_ + [b]; c += cg + cb
    for l in 'lr': P.append(t.manga(J, l, .575, .212, .140, 'jeans', punho=(.118,), meio=.170)); q, cc = t.punho(l, .575, .118, .048, 'jeans'); P.append(q); c += cc
    p = Peca(P, c, .0125); return assenta2(p, G, ('frente_l', 'frente_r', 'cos'), None, folga=.008, k=.5, dobra=vinco([('pe', 'aba')]), arestas=('borda', 'ini', 'fim'), esp=.0055)
def gola_aberta(t, pe, atras, ponta, abre, mat='gola', leque=.12, incl=.32, recuo=.004):
    '''gola dobrada para peça aberta na frente'''
    P, c, L = faixa_aberta(t, pe, mat, 'pe', incl, abre); fp = P.por
    def X(x, y): return L / 2 + (x - L / 2) * (1 + leque * y / ponta)
    ab = .014; fora = bez((L + ab, ponta), (L * .87, ponta * .82), (L * .72, atras), (L / 2, atras)); fora = junto(fora, fora[::-1] * [-1, 1] + [L, 0]); a = [('cola', reta((0, 0), (L, 0))), ('pontaD', reta((L, 0), (L + ab, ponta))), ('fora', fora), ('pontaE', reta((-ab, ponta), (0, 0)))]; a = [(n, np.stack([X(q[:, 0], q[:, 1]), q[:, 1]], 1)) for n, q in a]
    def f(Q):
        x, y = Q[:, 0], Q[:, 1]; x = L / 2 + (x - L / 2) / (1 + leque * y / ponta); xc = np.clip(x, 0, L); b = fp(np.stack([xc, np.full(len(Q), pe)], 1)); d = b - ar([0, 0, .025]); d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); e_ = 1e-3; A, B = np.clip(xc + e_, 0, L), np.clip(xc - e_, 0, L); tg = fp(np.stack([A, np.full(len(Q), pe)], 1)) - fp(np.stack([B, np.full(len(Q), pe)], 1)); tg /= np.maximum(np.linalg.norm(tg, axis=1, keepdims=True), 1e-9)
        return b + tg * (x - xc)[:, None] + d * (.0065 * np.minimum(1, y / .006) + .80 * y)[:, None] - ar([0, 1., 0]) * (y * .56)[:, None] + ar([0, .003, 0])
    return [P, Painel('aba', a, f, mat)], c + [(('pe', 'topo'), ('aba', 'cola'))]
def det_jj():
    p = sim('jaquetajeans', faz_jj); t = t_jj(); m = Modelo('jaquetajeans'); r = Relevo(p); W = []; k_ = dict(alt=.0011, ruga=.0008, passo=.012, sulco=.0014); topo = t.yo - t.prof
    for l, k, mg in (('E', 'l', 'mangal'), ('D', 'r', 'mangar')):
        f = 'frente_' + k; s = 1 if k == 'l' else -1; r.emendas([((f, 'ombro' + l), ('costas', 'ombro' + l)), ((f, 'cava' + l), (mg, 'cabF')), (('costas', 'cava' + l), (mg, 'cabT')), ((f, 'lado' + l), ('costas', 'lado' + l))], **k_); r.emenda((f, 'gola' + l), ('pe', 'frentegola' + l)); r.emenda(('costas', 'gola' + l), ('pe', 'costasgola' + l)); r.emenda((mg, 'punho'), ('punho' + k, 'cola'), **k_)
        r.chapa(f, ar([(-.02, -.02), (.034, -.02), (.034, topo + .03), (-.02, topo + .03)]) * [s, 1], .0013); W += [(f, ar([(s * .0315, .003), (s * .0315, topo + .010)])), (f, ar([(s * .003, .003), (s * .003, topo - .003)]))]
        yp = t.yo - .185; W += [(f, reta((s * .034, yp + .002), (s * (t.O - .012), yp + .002)))]; r.linha(f, reta((s * .034, yp), (s * (t.O + .02), yp)), .0014, .0011, .0004) # pala
        x0 = .058; w = .118; fl = ar([(x0, yp - .001), (x0 + w, yp - .001), (x0 + w, yp - .038), (x0 + w / 2, yp - .058), (x0, yp - .038)]) * [s, 1]; r.chapa(f, fl, .0022, .0011); W += [(f, junto(*[ar([q]) for q in (fl[1] + [-s * .004, 0], fl[2] + [-s * .004, .003], fl[3] + [0, .0045], fl[4] + [s * .004, .003], fl[0] + [s * .004, 0])]))]
        for xa, xb in ((x0 + .012, .062), (x0 + w - .012, .150)): v = reta((s * xa, yp - .040), (s * xb, .002)); r.linha(f, v, .0015, .0011, .0005); W += [(f, v + [s * .003, 0]), (f, v + [s * .009, 0])]
        a, b = ar((s * .205, .125)), ar((s * .178, .012)); r.chapa(f, ar([a + [-s * .011, 0], b + [-s * .011, 0], b + [s * .011, 0], a + [s * .011, 0]]), .0018, .001); W += [(f, ar([a + [-s * .0085, 0], b + [-s * .0085, 0]])), (f, ar([a + [s * .0085, 0], b + [s * .0085, 0]]))]
        W += [('costas', paralela(aresta(p, 'costas', 'cava' + l), d)) for d in (.003, .009)] + [(mg, paralela(aresta(p, mg, 'punho'), -.003 + .006))] + [('punho' + k, paralela(aresta(p, 'punho' + k, e), .0035)) for e in ('livre', 'cola')] + [(f, paralela(aresta(p, f, 'ombro' + l), .003))]
        cm = reta((-.070, -.075), (-.050, -.572)); r.linha(mg, cm, .0013, .0011, .0006); W += [(mg, cm + [.003, 0]), (mg, cm + [.009, 0])]
    yb = t.yo - .155; r.linha('costas', reta((-t.O - .02, yb), (t.O + .02, yb)), .0014, .0011, .0005); W += [('costas', reta((-t.O + .012, yb + d), (t.O - .012, yb + d))) for d in (.003, .009)]
    for s in (1, -1): v = reta((s * .085, yb), (s * .055, .001)); r.linha('costas', v, .0014, .0011, .0006); W += [('costas', v + [s * .003, 0]), ('costas', v + [s * .009, 0])]
    for a, b in (('frente_l', 'a'), ('costas', 'b'), ('frente_r', 'c')): r.emenda((a, 'barra'), ('cos', b), **k_)
    for e in ('pontaD', 'fora', 'pontaE'): r.barra('aba', e, .006, .0007, .0003); W.append(('aba', paralela(aresta(p, 'aba', e), .0060, .005, .005)))
    L = 4 * t.q; W += [('cos', reta((.004, y), (L - .004, y))) for y in (-.0035, -.0385)]
    def desb(n, P):
        g = np.zeros(len(P)); x, y = P[:, 0], P[:, 1]
        if n[:6] == 'frente': g = .40 * np.exp(-((abs(x) - .11) / .09) ** 2) * np.exp(-((y - .30) / .16) ** 2)
        if n == 'costas': g = .40 * np.exp(-(x / .13) ** 2) * np.exp(-((y - .28) / .14) ** 2)
        if n[:5] == 'manga': g = .45 * np.exp(-((x + .01) / .07) ** 2) * np.exp(-((y + .33) / .11) ** 2)
        for q in p.paineis:
            if q.nome == n:
                for e, c in q.ar: d, s_ = dist_curva(P, c); g = g + .34 * np.exp(-(d / .0035) ** 2) * (.65 + .5 * np.sin(s_ * 520 + 2 * np.sin(s_ * 90)))
        return np.clip(g * .6, 0, 1)
    m.pano(p, {}, relevo=r, tinta=desb, plano=plano_aberto(t, {'cos': plano_cos_ab(t)}), viradas=('aba',)); assar(m); m.linhas([pesponto(0, a, ar(c), 1, .0015) for a, c in W]); pf = [(0, .75), (.45, .72), (.52, .9), (.62, .95), (.9, .8), (1, .5), (1, .05), (.9, 0)]
    for k, s in (('l', 1), ('r', -1)): m.linhas([botao(0, 'frente_' + k, (s * .0165, y), 2, .0078, .0036, perfil=pf) for y in np.linspace(.035, topo - .022, 5)] + [botao(0, 'frente_' + k, (s * (.058 + .059), t.yo - .185 - .040), 2, .0072, .0034, perfil=pf), botao(0, 'cos', ((.0165 if k == 'l' else L - .0165), -.021), 2, .0078, .0036, perfil=pf), botao(0, 'punho' + k, (.030, -.575 - .024), 2, .0072, .0034, perfil=pf)])
    m.info = dict(forro='#aeb8c4'); fecha(m, 'm/jaquetajeans', [dict(c=0, t='jeans', lav=.75), dict(hex='#b9772f', t='linha', est=0), dict(hex='#a98a63', t='metal', est=0)], esp=.0035)
# ---------- blazer ----------
def t_bl(): return Tronco(larg=.580, comp_=.745, omb=.475, gola=.172, prof=.055, profc=.014, cava=.242, cai=.046, quadril=.622)
BY, BX = .335, -.020
def partes_bl(t):
    S, C_, B = ar((t.g, t.yo)), ar((t.g - .020, t.yo - .055)), ar((BX, BY)); T = ar((.146, t.yo - .098)); N = C_ + (T - C_) * .57; return S, C_, B, N, T
def faz_blazer():
    G, J = vestido_por_baixo(.003); t = t_bl(); S, C_, B, N, T = partes_bl(t); X_ = {}
    g = G['d']; o, h = G['o'], G['h']; Z, Y, X = np.meshgrid(o[2] + np.arange(g.shape[0]) * h, o[1] + np.arange(g.shape[1]) * h, o[0] + np.arange(g.shape[2]) * h, indexing='ij')
    for s in (1, -1): g = np.minimum(g, np.sqrt(((X - s * .178) / 1.25) ** 2 + (Y - 1.437) ** 2 + ((Z - .012) / 1.2) ** 2) - .043) # ombreira
    G = dict(G, d=g.astype(np.float32)); P, c = [], []
    for k, sx, sol in (('l', 1, .010), ('r', -1, 0.)):
        def ab(P0, sol=sol, extra=0.): return t.por(True, sol + extra)(P0)
        a = [('barra', reta((.060, 0), (t.q, 0))), ('ladoE', t.lado()), ('cavaE', t.cavac(True)), ('ombroE', reta((t.O, t.yo - t.cai), S)), ('decote', bez(S, (t.g - .004, t.yo - .030), C_)), ('rolo', reta(C_, B)), ('borda', bez(B, (BX + .002, .130), (BX + .006, .004), (.060, 0)))]; b = [('rolo', reta(C_, B)), ('beira', bez(B, (.028, BY + .075), (.128, t.yo - .190), T)), ('bico', reta(T, N)), ('gorge', reta(N, C_))]
        if sx < 0: a = [(n.replace('E', 'D'), q[::-1] * [-1, 1]) for n, q in a][::-1]; b = [(n, q[::-1] * [-1, 1]) for n, q in b][::-1]
        P += [Painel('frente_' + k, a, ab, 'la'), Painel('lap_' + k, b, lambda Q, ab=ab: ab(Q, extra=.0085), 'la')]; c.append((('frente_' + k, 'rolo'), ('lap_' + k, 'rolo')))
    P.append(t.painel(False, 'la')); c += cost_aberta(t); [P.append(t.manga(J, l, .610, .215, .136, 'la', meio=.172)) for l in 'lr']
    dc = bez(S, (t.g - .004, t.yo - .030), C_); d1, d2 = comp(dc), comp(t.gola(False)); L = 2 * (d1 + d2); xs = [0, d1, d1 + d2, d1 + 2 * d2, L]; nn = [('frente_l', 'decote'), ('costas', 'golaE'), ('costas', 'golaD'), ('frente_r', 'decote')]; ht = lambda x: .008 + .019 * liso(0, d1 * 1.5, np.minimum(x, L - x))
    tp = np.stack([np.linspace(L, 0, 60), ht(np.linspace(L, 0, 60))], 1); P.append(None); i_pe = len(P) - 1; pf = [lambda Q, s=s: t.por(True, s)(Q) for s in (.010, 0.)]; pb = t.por(False); seq = np.concatenate([pf[0](dc[::-1]), pb(t.gola(False)), pb(esp_(t.gola(False))), pf[1](dc * [-1, 1])]); sl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(seq, axis=0), axis=1))]; sl *= L / sl[-1]
    def f_pe(Q): b = np.stack([np.interp(Q[:, 0], sl, seq[:, k]) for k in range(3)], 1); d = ar([0, 0, .025]) - b; d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); return b + d * (Q[:, 1:] * .25) + ar([0, 1., 0]) * Q[:, 1:] * .96
    P[i_pe] = Painel('pe', [(n + e, reta((xs[i], 0), (xs[i + 1], 0))) for i, (n, e) in enumerate(nn)] + [('fim', reta((L, 0), (L, .008))), ('topo', tp), ('ini', reta((0, .008), (0, 0)))], f_pe, 'gola'); c += [((n, e), ('pe', n + e)) for n, e in nn]
    lg = np.linalg.norm(N - C_); al = np.radians(113); hb = .047; sh = lambda y, k=.12: k * y / hb * (L / 2 - .06); n1 = ar([lg * np.cos(al) + sh(lg * np.sin(al)) * .85, lg * np.sin(al)]); k1 = n1 + .036 * ar([np.cos(np.radians(40)), np.sin(np.radians(40))]); fora = bez(k1, (L * .16, .062), (L * .30, hb), (L / 2, hb))
    es = lambda q: q[::-1] * [-1, 1] + [L, 0]; fan = lambda q: np.stack([q[:, 0] + np.clip(q[:, 0] - L / 2, -(L / 2 - .06), L / 2 - .06) * .12 * q[:, 1] / hb, q[:, 1]], 1); e1 = [('gorgeE', reta(n1, (0, 0))), ('cola', reta((0, 0), (L, 0))), ('gorgeD', es(reta(n1, (0, 0)))), ('pontaD', es(reta(k1, n1))), ('fora', junto(es(fora), fora[::-1])), ('pontaE', reta(k1, n1))]
    def f_aba(Q):
        x, y = Q[:, 0], Q[:, 1]; x = x - np.clip(x - L / 2, -(L / 2 - .06), L / 2 - .06) * .12 * y / hb / (1 + .12 * y / hb); xc = np.clip(x, 0, L); top = lambda u: f_pe(np.stack([u, ht(u)], 1)); b = top(xc); d = b - ar([0, 0, .025]); d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); tg = top(np.clip(xc + 2e-3, 0, L)) - top(np.clip(xc - 2e-3, 0, L)); tg /= np.maximum(np.linalg.norm(tg, axis=1, keepdims=True), 1e-9)
        return b + tg * (x - xc)[:, None] + d * (.007 * np.minimum(1, y / .006) + .80 * y)[:, None] - ar([0, 1., 0]) * (y * .56)[:, None] + ar([0, .003, 0])
    P.append(Painel('aba', [(n, fan(q)) for n, q in e1], f_aba, 'gola')); c += [(('pe', 'topo'), ('aba', 'cola')), (('lap_l', 'gorge'), ('aba', 'gorgeE')), (('lap_r', 'gorge'), ('aba', 'gorgeD'))]
    p = Peca(P, c, .0128); n = [q.nome for q in p.paineis]
    def pares(p):
        r = []
        for k in ('frente_l', 'frente_r'): i = np.unique(p.tuv[p.pid == n.index(k)]); r.append(p.v3[i[np.linalg.norm(p.uv[i] - [0, BY - .012], axis=1).argmin()]])
        return ar([r]), ar([.006]), ar([3000.])
    return assenta2(p, G, (), None, folga=.007, kdobra=1.6, dobra=vinco([('frente_l', 'lap_l'), ('frente_r', 'lap_r'), ('pe', 'aba')], 1.6, 2.6), pares=pares, esp=.0058, t=(.3, .7, 1.3, .45))
def det_blazer():
    p = separa(sim('blazer', faz_blazer), ('frente_r', 'lap_r'), ('frente_l', 'lap_l'), alcance=.034, folga=.0045, suave=10); t = t_bl(); S, C_, B, N, T = partes_bl(t); m = Modelo('blazer'); r = Relevo(p); k_ = dict(alt=.0004, sulco=.0011, ruga=.0002)
    for l, k, mg, s in (('E', 'l', 'mangal', 1), ('D', 'r', 'mangar', -1)):
        f = 'frente_' + k; r.emendas([((f, 'ombro' + l), ('costas', 'ombro' + l)), ((f, 'lado' + l), ('costas', 'lado' + l))], **k_); r.emendas([((f, 'cava' + l), (mg, 'cabF')), (('costas', 'cava' + l), (mg, 'cabT'))], alt=.0008, ruga=.0005, passo=.016, sulco=.0014); r.emenda(('lap_' + k, 'gorge'), ('aba', 'gorge' + l), alt=.0003, sulco=.0014, ruga=0); [r.barra('lap_' + k, e, .004, .0005, 0) for e in ('beira', 'bico')]; r.barra(f, 'borda', .004, .0005, 0)
        fl = ar([(.070, .268), (.214, .278), (.216, .224), (.206, .216), (.080, .207), (.071, .214)]) * [s, 1]; r.chapa(f, fl, .0024, .0011); r.fenda(f, fl[:2] + [0, .001], .0030, .0014); r.linha(f, bez((s * .128, .280), (s * .122, .39), (s * .112, .50)), .0011, .0012); r.barra(mg, 'punho', .004, .0004, 0); cv = reta((-.062, -.612), (-.066, -.50)); r.linha(mg, cv, .0014, .0012)
    bx = ar([(.105, .468), (.208, .484), (.206, .506), (.103, .490)]); r.chapa('frente_l', bx, .0020, .001); r.linha('costas', reta((0, -.01), (0, t.yo)), .0010, .0012); r.fenda('costas', reta((0, -.01), (0, .215)), .0035, .0016); [r.barra('aba', e, .004, .0005, 0) for e in ('fora', 'pontaE', 'pontaD')]
    m.pano(p, {}, relevo=r, plano=plano_aberto(t, {'lap_l': lambda u: (u, np.zeros(len(u), int)), 'lap_r': lambda u: (u, np.zeros(len(u), int))}), viradas=('aba', 'lap_l', 'lap_r')); assar(m); pf = [(0, .62), (.55, .60), (.70, 1.), (.88, .95), (1., .5), (1., .1), (.92, 0)]
    m.linhas([botao(0, 'frente_l', (.0, BY - .012), 1, .0100, .0042, furo_mat=2, perfil=pf), botao(0, 'frente_l', (.002, BY - .115), 1, .0100, .0042, furo_mat=2, perfil=pf)] + [botao(0, 'manga' + a, (-.052, -.588 + .017 * i), 1, .0072, .0034, furo_mat=2, perfil=pf) for a in 'lr' for i in range(4)] + [pesponto(0, 'lap_l', reta(N + (T - N) * .42 + ar([-.004, -.016]), N + (T - N) * .42 + ar([-.022, -.0095])), 2, .0016)])
    m.info = dict(forro='#6d6f78'); fecha(m, 'm/blazer', [dict(c=0, t='la', forro=1), dict(c=0, t='borracha', esc=.45, est=0), dict(c=0, t='linha', esc=.55, est=0)], esp=.003)
# ---------- vestido e saia (manequim feminino) ----------
class Vest(Tronco):
    def lado(s): y = s.yc; return junto(bez((s.q, 0), (s.q * .62 + s.ci * .38, .36), (s.ci + .010, s.yci - .16), (s.ci, s.yci)), bez((s.ci, s.yci), (s.ci - .002, s.yci + .08), (s.W + .001, y - .06), (s.W, y)))
    def barra(s): return bez((-s.q, 0), (-s.q * .5, -.050), (s.q * .5, -.050), (s.q, 0))
def t_ves(): t = Vest(larg=.452, comp_=.93, omb=.330, gola=.190, prof=.125, profc=.060, cava=.205, cai=.030, quadril=.86, oy=1.432, folga_x=.160, cavado=.012); t.ci, t.yci = .196, .56; return t
def gradeF(): return grade('female_sdf.npz', corte=1.50, y0=1.40, y1=1.46)
def por_ves(t, fr):
    f0 = t.por(fr); sg = 1 if fr else -1
    def f(P):
        x, y = P[:, 0], P[:, 1]; lat = t.lado(); w = np.interp(y, lat[:, 1], lat[:, 0]); w = np.where(y < 0, t.q, w); Q = f0(P); a = np.clip(x / w, -1, 1) * np.pi / 2; r = w * 2 / np.pi; ex = np.clip(r * 1.12, .15, .5); ez = np.clip(2 * r - ex, .11, .5); B = np.stack([np.sin(a) * ex, Q[:, 1], .025 + sg * np.cos(a) * ez], 1); k = liso(t.yc - .01, t.yc - .08, y)[:, None]; return Q * (1 - k) + B * k
    return f
def faz_vestido():
    G, J = gradeF(); t = t_ves(); a, b = t.painel(True, 'fluido'), t.painel(False, 'fluido'); a.por, b.por = por_ves(t, True), por_ves(t, False); p = Peca([a, b], t.costuras(False), .0140); return assenta(p, G, None, t=(.3, .7, 1.8, .45), folga=.004, atrito=.45)
def det_vestido():
    p = sim('vestido', faz_vestido); t = t_ves(); m = Modelo('vestido'); r = Relevo(p); r.emendas([(('frente', 'ombro' + l), ('costas', 'ombro' + l)) for l in 'ED'] + [(('frente', 'lado' + l), ('costas', 'lado' + l)) for l in 'ED'], ruga=.0003); W = []
    for a in ('frente', 'costas'):
        r.barra(a, 'barra', .012, .0004, .0002); r.linha(a, bez((-.22, t.yci + .004), (0, t.yci - .012), (.22, t.yci + .004)), .0012, .0012, .0006, .012); W.append((a, paralela(aresta(p, a, 'barra'), .011)))
        for e in ('golaE', 'golaD', 'cavaE', 'cavaD'): r.barra(a, e, .009, .0008, .0003); W.append((a, paralela(aresta(p, a, e), .0080)))
        for s in (1, -1): r.linha(a, bez((s * .088, t.yci), (s * .092, t.yci + .09), (s * .096, t.yci + .155)), .0010, .0011)
    m.pano(p, {}, relevo=r, plano=plano_camisa(t)); assar(m); m.linhas([pesponto(0, a, c, 1, .0010) for a, c in W]); fecha(m, 'm/vestido', [dict(c=0, t='fluido'), dict(c=0, t='linha', esc=.84, est=0)])
class Saia:
    def __init__(s, C, cint=1.005, alt=.52, cos=.036): s.C, s.y, s.alt, s.cos = C, cint, alt, cos; s.L = C.volta(cint + cos / 2, .006); s.ang = np.pi * .70 / 2; s.r = s.L / 2 / s.ang
    def painel(s, fr):
        a = s.ang / 2; p = lambda r, t: np.stack([np.sin(t) * r, -np.cos(t) * r], 1); t_ = np.linspace(-a, a, 50); R = s.r + s.alt; ar_ = [('barra', p(np.full(50, R), t_)), ('ladoE', reta(p([R], ar([a]))[0], p([s.r], ar([a]))[0])), ('cint', p(np.full(50, s.r), t_[::-1])), ('ladoD', reta(p([s.r], ar([-a]))[0], p([R], ar([-a]))[0]))]
        def f(P): r = np.hypot(P[:, 0], P[:, 1]); t = np.arctan2(P[:, 0], -P[:, 1]) / a; fi = t * np.pi / 2 if fr else np.pi - t * np.pi / 2; d = r - s.r; y = s.y - d * .86; b = s.C.ponto(np.full(len(P), s.y), fi, .010); b[:, 1] = y; u = np.stack([np.sin(fi), np.zeros(len(P)), np.cos(fi)], 1); return b + u * (d * .50)[:, None]
        return Painel('frente' if fr else 'costas', ar_, f, 'tricoline')
def faz_saia():
    G, J = gradeF(); C = Corpo(G); s = Saia(C); L = s.L; h = s.cos; a = [('a', reta((0, 0), (L / 2, 0))), ('b', reta((L / 2, 0), (L, 0))), ('fim', reta((L, 0), (L, h))), ('topo', reta((L, h), (0, h))), ('ini', reta((0, h), (0, 0)))]
    def f(P): fi = (P[:, 0] / L * 2 - .5) * np.pi; fi = (fi + np.pi) % (2 * np.pi) - np.pi; return C.ponto(s.y + P[:, 1], fi, .008)
    p = Peca([s.painel(True), s.painel(False), Painel('cos', a, f, 'cos')], [(('frente', 'ladoE'), ('costas', 'ladoE')), (('frente', 'ladoD'), ('costas', 'ladoD')), (('frente', 'cint'), ('cos', 'a')), (('costas', 'cint'), ('cos', 'b')), (('cos', 'ini'), ('cos', 'fim'))], .0135); return veste(p, G, None, t=(.3, .7, 1.7, .45), kdobra=1.5)
def det_saia():
    p = sim('saia', faz_saia); m = Modelo('saia'); r = Relevo(p); G, J = gradeF(); s = Saia(Corpo(G)); W = []; L = s.L
    for a, b in (('frente', 'a'), ('costas', 'b')): r.barra(a, 'barra', .016, .0006, .0003); r.emenda((a, 'cint'), ('cos', b), ruga=.0006, passo=.013); W.append((a, paralela(aresta(p, a, 'barra'), .0150)))
    r.emendas([(('frente', 'lado' + l), ('costas', 'lado' + l)) for l in 'ED']); W += [('cos', reta((.003, y), (L - .003, y))) for y in (.003, s.cos - .003)]
    def pl(fr): return lambda u: (u, np.full(len(u), int(not fr)))
    m.pano(p, {}, relevo=r, plano=plano_molde({'frente': pl(1), 'costas': pl(0), 'cos': lambda u: (np.stack([np.where(u[:, 0] < L / 2, u[:, 0] - L / 4, L * .75 - u[:, 0]), -s.r + u[:, 1]], 1), (u[:, 0] > L / 2).astype(int))})); assar(m); m.linhas([pesponto(0, a, c, 1, .0011) for a, c in W]); fecha(m, 'm/saia', [dict(c=0, t='tricoline'), dict(c=0, t='linha', esc=.84, est=0)])
FAZ2 = dict(blazer=det_blazer, vestido=det_vestido, saia=det_saia, moletom=det_moletom, jaqueta=det_jaqueta, jaquetajeans=det_jj)
if __name__ == '__main__':
    for n in sys.argv[1:]:
        if n in FAZ2: print('==', n, flush=True); FAZ2[n]()
