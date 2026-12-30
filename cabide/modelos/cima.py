# Moldes da parte de cima: tronco, mangas, golas, punhos.
from costura import *
OY = 1.505  # altura do ponto alto do ombro no manequim
esp_ = lambda c: c[::-1] * [-1, 1]
class Tronco:
    def __init__(s, larg=.53, comp_=.72, omb=.455, gola=.195, prof=.10, profc=.022, cava=.215, cai=.045, quadril=None, barra_curva=0, cavado=0, oy=OY, folga_x=.178):
        s.W, s.O, s.g, s.yo, s.cai, s.cava, s.prof, s.profc, s.q, s.bc, s.cv_, s.oy, s.fx = larg / 2, omb / 2, gola / 2, comp_, cai, cava, prof, profc, (quadril or larg) / 2, barra_curva, cavado, oy, folga_x; s.yc = comp_ - cai - cava
    def gola(s, fr): p = s.prof if fr else s.profc; g, y = s.g, s.yo; return bez((g, y), (g * .93, y - p * .74), (g * .56, y - p), (0, y - p))
    def cavac(s, fr): W, O, yc, y = s.W, s.O, s.yc, s.yo - s.cai; d = (.024 if fr else .013) + s.cv_; return bez((W, yc), (O - d * .3 + .012, yc + .008), (O - d, yc + s.cava * .42), (O, y))
    def lado(s): return bez((s.q, 0), (s.q * .5 + s.W * .5 - .006, s.yc * .5), (s.W, s.yc))
    def barra(s): b = s.bc; return reta((-s.q, 0), (s.q, 0)) if not b else junto(bez((-s.q, 0), (-s.q * .72, -b * .15), (-s.q * .62, -b), (0, -b)), bez((0, -b), (s.q * .62, -b), (s.q * .72, -b * .15), (s.q, 0)))
    def painel(s, fr, mat, nome=None):
        a = [('barra', s.barra()), ('ladoE', s.lado()), ('cavaE', s.cavac(fr)), ('ombroE', reta((s.O, s.yo - s.cai), (s.g, s.yo))), ('golaE', s.gola(fr)), ('golaD', esp_(s.gola(fr))), ('ombroD', reta((-s.g, s.yo), (-s.O, s.yo - s.cai))), ('cavaD', esp_(s.cavac(fr))), ('ladoD', esp_(s.lado()))]
        return Painel(nome or ('frente' if fr else 'costas'), a, s.por(fr), mat)
    def por(s, fr, sol=0.):
        sg = 1 if fr else -1
        def f(P):
            x, y = P[:, 0], P[:, 1]; k = liso(s.yc - .03, s.yo - s.cai, y); W = np.interp(y, [0, s.yc], [s.q, s.W]); lim = np.where(y < s.yc, W, np.interp(y, [s.yc, s.yc + .05, s.yo - s.cai], [s.W, s.O, s.O])); t = np.clip(x / lim, -1, 1); a = np.pi / 2 * t; per = 4 * W; b = np.clip(per / np.pi / 2 * 2 - s.fx, .13, .5)  # elipse com a volta do molde
            X = (1 - k) * np.sin(a) * s.fx + k * x * .98; Z = .025 + sg * ((1 - k) * np.cos(a) * b * .92 + k * np.sqrt(np.clip(1 - np.abs(t) ** 2.2, 0, 1)) * .085); return np.stack([X, y - s.yo + s.oy + .022 * k, Z + sg * sol], 1)
        return f
    def manga(s, J, lado, ch=.215, wm=.205, boca=.185, mat='malha', fuga=.05, fator=.985, altc=None, nome='manga', meio=None, punho=None):
        '''ch: comprimento desde a ponta do ombro; wm: meia largura em cima; boca: meia largura no punho'''
        Lc = (comp(s.cavac(True)) + comp(s.cavac(False))) * fator; alt = altc or np.sqrt(max((Lc / 2) ** 2 - wm ** 2, .003)) * .84; cab = bez((wm, -alt), (wm * .60, -alt * .93), (wm * .44, 0), (0, 0))
        lat = reta((boca, -ch), (wm, -alt)) if meio is None else bez((boca, -ch), (meio, -(ch + alt) / 2), (wm, -alt)); sx = 1 if lado == 'l' else -1; om, co, ma = J[lado + '-shoulder'], J[lado + '-elbow'], J[lado + '-hand']
        d1 = (co - om) / np.linalg.norm(co - om); d2 = (ma - co) / np.linalg.norm(ma - co); o = om + ar([.004 * sx, .062, 0.]); lc = np.linalg.norm(co - om) + .05
        def f(P):
            d = -P[:, 1]; k = np.clip(d - lc, 0, None)[:, None]; q = np.minimum(d, lc)[:, None]; c = o + d1 * q + d2 * k; F = np.cross(d1, [0, 0, 1.]); F = F / np.linalg.norm(F); F = F if F[0] * sx > 0 else -F
            lm = np.interp(d, [0, alt, ch], [wm, wm, boca]); lm = np.where(d > ch + 1e-6, punho[0], lm) if punho else lm; r = lm / np.pi * 1.04; th = P[:, 0] / lm * np.pi; c = c - F * np.interp(d, [0, alt * .6, ch], [fuga, fuga * .9, fuga])[:, None] + F * .012; return c + F * (np.cos(th) * r)[:, None] + ar([0, 0, 1.]) * (np.sin(th) * r)[:, None]
        s.alt = alt; s.fm = getattr(s, 'fm', {}); s.fm[nome + lado] = f; return Painel(nome + lado, [('punho', reta((-boca, -ch), (boca, -ch))), ('baixoF', lat), ('cabF', cab), ('cabT', esp_(cab)), ('baixoT', esp_(lat))], f, mat)
    def punho(s, lado, ch, meia, alt, mat='punho', nome='manga'):
        '''punho: faixa fechada no fim da manga'''
        a = [('livre', reta((-meia, -ch - alt), (meia, -ch - alt))), ('fF', reta((meia, -ch - alt), (meia, -ch))), ('cola', reta((meia, -ch), (-meia, -ch))), ('fT', reta((-meia, -ch), (-meia, -ch - alt)))]; n = 'punho' + lado
        return Painel(n, a, s.fm[nome + lado], mat), [((nome + lado, 'punho'), (n, 'cola')), ((n, 'fF'), (n, 'fT'))]
    def gola_dobrada(s, pe=.030, atras=.045, ponta=.072, abre=.012, leque=.10, mat='gola', incl=.30, recuo=0.):
        '''pé da gola em volta do pescoço e a aba dobrada para fora'''
        P, c, L = s.faixa_gola(pe, mat, 'pe', incl); fp = P.por; e = 1 - leque
        def X(x, y): return L / 2 + (x - L / 2) * (1 + leque * y / ponta)
        fora = bez((L + abre, ponta), (L * .86, ponta * .80), (L * .72, atras), (L / 2, atras)); fora = junto(fora, (fora[::-1] * [-1, 1] + [L, 0])); a = [('cola', reta((0, 0), (L, 0))), ('pontaD', reta((L, 0), (L + abre, ponta))), ('fora', fora), ('pontaE', reta((-abre, ponta), (0, 0)))]; a = [(n, np.stack([X(q[:, 0], q[:, 1]), q[:, 1]], 1)) for n, q in a]
        def f(Q):
            x, y = Q[:, 0], Q[:, 1]; x = L / 2 + (x - L / 2) / (1 + leque * y / ponta); xc = np.clip(x, 0, L); b = fp(np.stack([xc, np.full(len(Q), pe)], 1)); d = b - ar([0, 0, .025]); d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); e_ = 1e-3; tg = fp(np.stack([np.clip(xc + e_, 0, L), np.full(len(Q), pe)], 1)) - fp(np.stack([np.clip(xc - e_, 0, L), np.full(len(Q), pe)], 1)); tg /= np.maximum(np.linalg.norm(tg, axis=1, keepdims=True), 1e-9)
            return b + tg * (x - xc)[:, None] + d * (.0065 * np.minimum(1, y / .006) + .80 * y)[:, None] - ar([0, 1., 0]) * (y * .56)[:, None] + ar([0, .003, 0])
        return [P, Painel('aba', a, f, mat)], c + [(('pe', 'topo'), ('aba', 'cola'))], L
    def costuras(s, mangas=True, nome='manga', fr='frente'):
        c = [((fr, 'lado' + l), ('costas', 'lado' + l)) for l in 'ED'] + [((fr, 'ombro' + l), ('costas', 'ombro' + l)) for l in 'ED']
        if mangas:
            for l, m in (('E', nome + 'l'), ('D', nome + 'r')): c += [((fr, 'cava' + l), (m, 'cabF')), (('costas', 'cava' + l), (m, 'cabT')), ((m, 'baixoF'), (m, 'baixoT'))]
        return c
    def faixa_gola(s, alt=.02, mat='ribana', nome='gola', incl=.8, fecha=True):
        '''faixa costurada em volta do decote, começando no meio da frente'''
        ga, gb = s.gola(True), s.gola(False); pa, pb = s.por(True), s.por(False); seq = np.concatenate([pa(ga[::-1]), pb(gb), pb(esp_(gb)), pa(esp_(ga)[::-1])]) ; cs = [('frente', 'golaE', comp(ga)), ('costas', 'golaE', comp(gb)), ('costas', 'golaD', comp(gb)), ('frente', 'golaD', comp(ga))]; x0 = 0; a = []
        for n, e, l in cs: a.append((n + e, reta((x0, 0), (x0 + l, 0)))); x0 += l
        a += [('fim', reta((x0, 0), (x0, alt))), ('topo', reta((x0, alt), (0, alt))), ('ini', reta((0, alt), (0, 0)))]; sl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(seq, axis=0), axis=1))]; sl *= x0 / sl[-1]
        def f(P):
            b = np.stack([np.interp(P[:, 0], sl, seq[:, k]) for k in range(3)], 1); d = ar([0, 0, .025]) - b; d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); return b + d * (P[:, 1:] * incl) + ar([0, 1., 0]) * P[:, 1:] * np.sqrt(1 - incl ** 2)
        c = [((n, e), (nome, n + e)) for n, e, _ in cs] + ([((nome, 'ini'), (nome, 'fim'))] if fecha else []); return Painel(nome, a, f, mat), c, x0
def encolhe(p, nome, k, eixo=0, alt=None):
    '''faixa elástica: repouso mais curto quanto mais longe da costura'''
    r = np.ones((len(p.T), 2))
    for n, kk, al in (nome if isinstance(nome, list) else [(nome, k, alt)]):
        i = [q.nome for q in p.paineis].index(n); m = p.pid == i; y = p.uv[p.tuv].mean(1)[:, 1]; r[m, eixo] = 1 - (1 - kk) * (np.clip(y[m] / al, 0, 1) if al else 1)
    return r
def vinco(pares, forca=1.2, quanto=2.35):
    '''dobra permanente na costura entre dois painéis, no sentido em que ela já nasce dobrada'''
    def f(p, B, tf, tg):
        n = [q.nome for q in p.paineis]; ang = np.zeros(len(B)); mk = np.ones(len(B)); X = getattr(p, 'X0', p.X); X = X if len(X) == len(p.X) else p.X
        for a, b in pares:
            i, j = n.index(a), n.index(b); k = ((p.pid[tf] == i) & (p.pid[tg] == j)) | ((p.pid[tf] == j) & (p.pid[tg] == i)); q = B[k]; p1, p2, p3, p4 = (p.X[q[:, z]] for z in range(4)); n1, n2 = np.cross(p3 - p1, p3 - p2), np.cross(p4 - p2, p4 - p1); sg = np.where((np.cross(n1, n2) * (p2 - p1)).sum(1) > 0, -1., 1.)
            if not hasattr(p, 'sg'): p.sg = {}
            if (a, b) not in p.sg: p.sg[a, b] = 1. if sg.sum() >= 0 else -1.
            ang[k] = p.sg[a, b] * quanto; mk[k] = forca
        return ang, mk
    return f
def assenta(p, G, escala=None, fino=1, folga=.004, dobra=None, kdobra=1., t=(.25, .5, 1.3, .9), esp=None, atrito=.35, kw={}, esp0=0):
    simular(p, G, t[0], grav=1.5, amort=12, escala=escala, esp=esp0, folga=folga, dobra=dobra, kdobra=kdobra, atrito=.05, **kw); simular(p, G, t[1], grav=5, amort=6, escala=escala, folga=folga, dobra=dobra, kdobra=kdobra, esp=esp, atrito=atrito, **kw); simular(p, G, t[2], amort=3, escala=escala, folga=folga, dobra=dobra, kdobra=kdobra, esp=esp, atrito=atrito, **kw)
    for _ in range(fino): p.subdivide(); simular(p, G, t[3], dt=3.3e-4, amort=6, escala=escala, folga=folga, dobra=dobra, kdobra=kdobra, atrito=atrito, esp=None if esp is None else esp * .8, **kw)
    simular(p, G, .15, dt=3.3e-4, amort=40, escala=escala, folga=folga, dobra=dobra, kdobra=kdobra, atrito=atrito, esp=None if esp is None else esp * .8, **kw); return p
def camiseta(J, h=.0115):
    t = Tronco(); g, cg, _ = t.faixa_gola(.02); p = Peca([t.painel(True, 'malha'), t.painel(False, 'malha'), t.manga(J, 'l'), t.manga(J, 'r'), g], t.costuras() + cg, h); return p, lambda p: encolhe(p, 'gola', .80, 0, .02)
if __name__ == '__main__':
    G, J = grade('male_sdf.npz'); p, e = camiseta(J); print(len(p.X), len(p.T)); a = ver(p.X, p.T, None, 20, 5, 460, 520); assenta(p, G, e); lado([a] + [ver(p.X, p.T, None, g, 5, 460, 520) for g in (0, 35, 180)], 'cam2.png')
    import pickle; pickle.dump(p.__dict__ | {'paineis': [(q.nome, q.mat, q.ar) for q in p.paineis]}, open('camiseta.pkl', 'wb'))
