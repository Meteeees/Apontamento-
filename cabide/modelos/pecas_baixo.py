import sys
from baixo import *; from pecas_cima import guarda, sim, enc_faixas
def base(**k): G, J = grade('male_sdf.npz', sapato=True); xs = abs(G['o'][0] + np.arange(G['d'].shape[2]) * G['h']); G = dict(G, d=np.maximum(G['d'], (xs - .245)[None, None, :]).astype(np.float32)); C = Corpo(G); return G, J, C, Calca(C, J, **k)
MED = dict(jeans=dict(coxa=.318, joelho=.203, boca=.178, barra=.045), jeanslargo=dict(coxa=.334, joelho=.262, boca=.245, barra=.032, quadril=1.068, gan=(.050, .094), franze=1.03), calca=dict(coxa=.318, joelho=.200, boca=.172, barra=.052), social=dict(coxa=.326, joelho=.216, boca=.184, barra=.046, topo=1.045, quadril=1.045), calcalarga=dict(coxa=.344, joelho=.286, boca=.262, barra=.038, topo=1.045, quadril=1.100, gan=(.056, .100), franze=1.10),
    bermuda=dict(coxa=.324, boca=.252, barra=.530, quadril=1.040), jogger=dict(coxa=.330, joelho=.244, boca=.176, barra=.112, cos=.040, elastico=.97, franze=1.10, quadril=1.068, gan=(.048, .090)), short=dict(coxa=.342, boca=.334, barra=.600, cos=.034, elastico=.97, franze=1.16, quadril=1.104, gan=(.050, .090)))
PANO_ = dict(jeans='jeans', jeanslargo='jeans', calca='sarja', social='la', calcalarga='sarja', bermuda='sarja', short='nylon', jogger='moletom')
ELAS = ('short', 'jogger')
LP, HP = .238, .060
def punho_perna(c, l, sx):
    '''punho canelado no tornozelo: metade costurada na frente, metade atrás'''
    y1, y0 = c.y0, c.y0 - HP; a = [('livre', reta((0, y0), (LP, y0))), ('fF', reta((LP, y0), (LP, y1))), ('t', reta((LP, y1), (LP / 2, y1))), ('f', reta((LP / 2, y1), (0, y1))), ('fT', reta((0, y1), (0, y0)))]; n = 'punho' + l
    def por(P): q = P[:, 0] / LP * 2 * np.pi; cx, cz_ = c.eixo(P[:, 1]); r = .052; return np.stack([sx * (cx - np.cos(q) * r), P[:, 1], cz_ + np.sin(q) * r * 1.12], 1)
    return Painel(n, a, por, 'ribana'), [(('fr_' + l, 'barra'), (n, 'f')), (('tr_' + l, 'barra'), (n, 't')), ((n, 'fF'), (n, 'fT'))]
def faz(n):
    G, J, C, c = base(**MED[n]); P, cs = c.paineis(PANO_[n]); b, cb, L = c.cos_('cos' if n not in ELAS else 'ribana')
    if n == 'jogger':
        for l, sx in (('l', 1), ('r', -1)): q, cc = punho_perna(c, l, sx); P.append(q); cs = cs + cc
    p = Peca(P + [b], cs + cb, .0125 if n not in ('bermuda', 'short') else .0112); veste(p, G, c, t=(.3, .5, 1.3, .42), kdobra=1. if n != 'short' else .7, escala=enc_faixas([('punhol', .90), ('punhor', .90)]) if n == 'jogger' else None, esp=.004 if n == 'jogger' else None); return p
def det(n):
    p = sim(n, lambda: faz(n)); _, _, _, c = base(**MED[n]); [c.contorno(k) for k in (True, False)]; m = Modelo(n); r = Relevo(p); fi, ti = c.info[True], c.info[False]; tp, h = c.topo, c.cos; J_ = 'jeans' in n; L = 2 * (c.larg_f + c.larg_b); W = []; LN = 2; est = J_
    for l in 'lr':
        for e in ('fora1', 'fora2', 'dentro'): r.emenda(('fr_' + l, e), ('tr_' + l, e), alt=.0011 if J_ else .0005, ruga=.0007 if J_ else .0002, passo=.012, sulco=.0014)
    for q in ('fr', 'tr'):
        for e in ('gancho1', 'gancho2'): r.emenda((q + '_l', e), (q + '_r', e), alt=.0009, ruga=.0003)
    for q, e in (('fr_l', 'fE'), ('tr_l', 'bE'), ('tr_r', 'bD'), ('fr_r', 'fD')): r.emenda((q, 'cintura'), ('cos', e), alt=.0006, sulco=.0016, ruga=.0003 if n not in ELAS else .0016, passo=.010)
    r.barra('cos', 'topo', .004, .0004, .0)
    if n in ELAS: r.soma('cos', lambda P: .0013 * np.sin(P[:, 0] * 2 * np.pi / .0075 + 1.3 * np.sin(P[:, 0] * 90)) * np.exp(-((P[:, 1] - h / 2) / (h * .42)) ** 6)); [r.linha('cos', reta((0, y), (L, y)), .0010) for y in (h * .33, h * .67)]
    bainha = dict(jeans=.013, jeanslargo=.014, calca=.024, social=.0, calcalarga=.026, bermuda=.026, short=.020, jogger=.0)[n]
    if bainha:
        for l in 'lr':
            for q in ('fr_', 'tr_'): r.barra(q + l, 'barra', bainha, .0011 if J_ else .0008, .0009 if J_ else .0003, .013); W.append((q + l, paralela(aresta(p, q + l, 'barra'), bainha - .002)))
    if n == 'jogger':
        for l in 'lr': [r.emenda((q + l, 'barra'), ('punho' + l, e), ruga=.0012, passo=.011, sulco=.0016) for q, e in (('fr_', 'f'), ('tr_', 't'))]
    xs, xf, xc, xt = fi['xl'], fi['xc'], fi['xt'], ti['xt']
    for l in 'lr': # frente
        P_ = 'fr_' + l
        if J_:
            bol = bez((xs - .098, tp + .002), (xs - .090, tp - .052), (xs - .045, tp - .080), (xs + .016, tp - .084)); reg = junto(bol, ar([(xs + .05, tp - .084)]), ar([(xs + .05, tp + .03)]), ar([(xs - .098, tp + .03)])); r.soma(P_, lambda P, reg=reg: -.0021 * liso(-.0006, .0012, dsin(P, reg))); W += [(P_, bol + [-.0025, -.0015]), (P_, bol + [-.0085, -.0045])]
            if l == 'r': mo = ar([(xs - .070, tp + .01), (xs - .074, tp - .060), (xs - .004, tp - .062), (xs + .002, tp + .01)]); r.soma(P_, lambda P: .0012 * liso(-.0006, .0008, dsin(P, mo)) * liso(-.0006, .0012, dsin(P, reg))); W.append((P_, reta((xs - .0695, tp - .012), (xs - .003, tp - .012))))
        elif n in ELAS: r.fenda(P_, bez((xs - .012, tp - .03), (xs - .004, tp - .09), (xs + .004, tp - .175)), .003, .0014); W.append((P_, bez((xs - .018, tp - .03), (xs - .010, tp - .09), (xs - .002, tp - .175))))
        else:
            a, b = (xs - .040, tp + .001), (xs + .004, tp - .165); r.fenda(P_, reta(a, b), .0032, .0013); r.soma(P_, lambda P, a=a, b=b: .0010 * liso(.0005, -.0010, cz(np.tile(ar(b) - a, (len(P), 1)), P - a) / np.linalg.norm(ar(b) - a)) * liso(b[1] - .03, b[1] + .09, P[:, 1]))
            if n != 'social': W.append((P_, reta((a[0] - .006, a[1]), (b[0] - .006, b[1] + .004))))
        if n in ('social', 'calcalarga'): r.soma(P_, lambda P: .0026 * np.exp(-abs(P[:, 0] - .0) / .0030) * liso(tp - .02, tp - .16, P[:, 1]))
        if n in ('social', 'calcalarga'): r.soma('tr_' + l, lambda P: .0026 * np.exp(-abs(P[:, 0] - .0) / .0030) * liso(tp - .10, tp - .26, P[:, 1]))
    if n not in ELAS: # braguilha
        x0 = xc; br = junto(ar([(x0 + .036, tp + .001)]), ar([(x0 + .036, tp - .105)]), bez((x0 + .036, tp - .105), (x0 + .034, tp - .145), (x0 + .004 - .006, tp - .158))); r.linha('fr_l', br, .0009, .0012, .0003); W.append(('fr_l', br)); r.soma('fr_l', lambda P: .0014 * np.exp(-((P[:, 0] - x0) / .010) ** 4) * (P[:, 1] > tp - .16))
        if J_: W.append(('fr_l', br + [-.0065, .003]))
    for l in 'lr': # trás
        P_ = 'tr_' + l; xl = ti['xl']; m0 = (xt + xl) / 2 + .002
        if J_:
            pa = bez((xt - .012, tp - .062), (xt + .05, tp - .052), (xl - .02, tp - .036), (xl + .01, tp - .033)); r.soma(P_, lambda P, pa=pa: .0010 * liso(-.0006, .0010, P[:, 1] - np.interp(P[:, 0], pa[:, 0], pa[:, 1]))); W += [(P_, pa + [0, .0025]), (P_, pa + [0, .0085])]
            w, a, y = .072, .150, tp - .078; bo = ar([(m0 - w, y), (m0 - w * .90, y - a * .84), (m0, y - a), (m0 + w * .90, y - a * .84), (m0 + w, y + .004)]); r.chapa(P_, bo, .0017, .0010); dt = lambda d: junto(ar([bo[0] + [d, 0]]), ar([bo[1] + [d, d * .6]]), ar([bo[2] + [0, d]]), ar([bo[3] + [-d, d * .6]]), ar([bo[4] + [-d, 0]])); W += [(P_, dt(.0028)), (P_, dt(.0088)), (P_, reta(bo[0] + [.003, -.014], bo[4] + [-.003, -.014]))]
        elif n in ELAS: pass
        else:
            y = tp - .080; r.fenda(P_, reta((m0 - .064, y), (m0 + .064, y)), .0030, .0012); r.chapa(P_, [(m0 - .066, y - .008), (m0 + .066, y - .008), (m0 + .066, y + .008), (m0 - .066, y + .008)], .0008, .0006)
            pin = bez((m0, tp + .004), (m0 + .002, y + .01), (m0 + .002, y + .008)); r.linha(P_, pin, .0012, .0010)
    if J_:
        for l in 'lr': W += [('tr_' + l, paralela(aresta(p, 'tr_' + l, 'dentro')[::-1], -d)) for d in (.0025, .0085)] + [('fr_' + l, paralela(aresta(p, 'fr_' + l, 'fora2'), .0030, comp(aresta(p, 'fr_' + l, 'fora2')) - .19, .085))]
        W += [(q, paralela(aresta(p, q, 'gancho1'), .0030)) for q in ('tr_l',)] + [('tr_l', paralela(aresta(p, 'tr_l', 'gancho1'), .0090))]
    if n not in ELAS: W += [('cos', reta((.004, y), (L - .004, y))) for y in ((.003, h - .003) if n != 'social' else ())]
    def desb(nome, P):
        x, y = P[:, 0], P[:, 1]; rng = np.random.default_rng(7); g = 0 * x
        if nome[:2] == 'fr': g = .85 * np.exp(-((x - .005) / .062) ** 2) * np.exp(-((y - (c.yg - .10)) / .155) ** 2) + .55 * np.exp(-((x) / .055) ** 2) * np.exp(-((y - .50) / .085) ** 2) + .18 * np.exp(-((x) / .05) ** 2); g = g * .55 + sum(.16 * np.exp(-(((y - (c.yg + .035 - .024 * i)) - .30 * (x + .05) * (1 if i < 3 else .4)) / .0045) ** 2) * liso(-.13, -.07, x) * liso(.085, .02, x) for i in range(5))
        elif nome[:2] == 'tr': g = .70 * np.exp(-((x - .02) / .075) ** 2) * np.exp(-((y - (c.yg + .055)) / .085) ** 2) + .25 * np.exp(-((x) / .06) ** 2) * np.exp(-((y - .60) / .13) ** 2)
        for e in ('barra', 'fora1', 'fora2', 'dentro', 'gancho1', 'cintura', 'topo', 'fE', 'fD', 'bE', 'bD'):
            try: cu = aresta(p, nome, e)
            except KeyError: continue
            d, q = dist_curva(P, cu); g = g + .34 * np.exp(-(d / .0035) ** 2) * (.65 + .5 * np.sin(q * 520 + 2 * np.sin(q * 90)))
        return np.clip(g * .62, 0, 1)
    m.pano(p, {'cos': 1, 'punhol': 1, 'punhor': 1} if n == 'jogger' else {'cos': 1}, relevo=r, tinta=desb if J_ else None, plano=plano_calca(c)); assar(m)
    m.linhas([pesponto(0, a, q, LN, .0015 if J_ else .0011) for a, q in W if len(q) > 2 or comp(q) > .01])
    if n not in ELAS:
        for x in (.085, c.larg_f + .012, L / 2 - .001 + .0, L - c.larg_f - .012, L - .085) + ((L / 2 - .10, L / 2 + .10) if n in ('social', 'calca') else ()): m.linhas([passante(0, x, 1, h)])
        m.linhas([botao(0, 'cos', (.014, h * .52), 3, .0085 if J_ else .0072, .0042 if J_ else .0028, perfil=[(0, .75), (.45, .72), (.52, .9), (.62, .95), (.9, .8), (1, .5), (1, .05), (.9, 0)] if J_ else None, furo_mat=None if J_ else 4)])
    if J_:
        riv = [(0, .85), (.5, .8), (.9, .5), (1, .1), (.9, 0)]
        for l in 'lr':
            for q in ((xs - .096, tp - .008), (xs - .004, tp - .0815)): m.linhas([botao(0, 'fr_' + l, q, 3, .0040, .0020, perfil=riv)])
        m.linhas([placa(0, 'cos', (L / 2 + .105, h * .5), .070, h * 1.02, 5)])
    if n in ELAS:
        X, N, at, tu, tv = no_pano(m, 0, 'cos', [(.012, h * .45), (L - .012, h * .45)])
        for i, s in ((0, 1), (1, -1)):
            q = [X[i] + N[i] * .001, X[i] + N[i] * .006 + ar([0, -.004, 0])]; b0 = q[-1]
            for k in range(1, 12): y = b0[1] - .0125 * k; xx = b0[0] + s * (.004 * k - .00022 * k * k) ; Y = ar([xx, y, 0]); t_, qq, dd = perto(p.X, p.T, [Y + [0, 0, .20]]); o, uu = raios(p.X, p.T, [Y + [0, 0, .6]], [[0, 0, -1.]]); z = .6 - uu[0, 2] if o[0] >= 0 else b0[2]; q.append(ar([xx, y, z + .0045]))
            m.linhas([tubo(q, .0022, 3, at=at[i])])
    if J_: mt = [dict(c=0, t='jeans', lav=.75), dict(c=0, t='jeans', lav=.75), dict(hex='#b9772f', t='linha', est=0), dict(hex='#a8835a', t='metal', est=0), dict(c=0, t='liso'), dict(hex='#80502c', t='couro', est=0)]
    elif n == 'jogger': mt = [dict(c=0, t='moletom'), dict(c=0, t='ribana', L=1.2, a=1.2), dict(c=0, t='linha', esc=.85, est=0), dict(c=1, t='tricoline', L=.4, a=2, est=0), dict(c=0, t='liso')]
    elif n in ELAS: mt = [dict(c=0, t='nylon'), dict(c=0, t='nylon', a=1.5), dict(c=0, t='linha', esc=.85, est=0), dict(c=1, t='tricoline', L=.4, a=2, est=0), dict(c=0, t='liso')]
    else: k = 'la' if n == 'social' else 'sarja'; mt = [dict(c=0, t=k), dict(c=0, t=k), dict(c=0, t='linha', esc=.84, est=0), dict(c=0, t='borracha', esc=.62, est=0), dict(c=0, t='liso', esc=.3, est=0)]
    m.info = dict(forro='#d8d4ca' if not J_ else '#b9c2cc'); fecha(m, 'm/' + n, mt)
if __name__ == '__main__':
    for n in sys.argv[1:]:
        if n in MED: print('==', n, flush=True); det(n)
