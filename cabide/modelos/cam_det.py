import sys, pickle
from cima import *; from detalhe import *
def plano_cima(t, manga=True, ch=.215):
    '''camiseta estendida: corpo reto, mangas abertas para os lados'''
    c = {'frente': lambda u: (u, np.zeros(len(u), int)), 'costas': lambda u: (u * [1, 1], np.ones(len(u), int)), 'gola': lambda u: (np.stack([np.zeros(len(u)), np.full(len(u), t.yo - .01)], 1), np.full(len(u), 1))}
    a = np.radians(52)  # ângulo da manga estendida em relação ao corpo
    for l, s in (('l', 1), ('r', -1)):
        def f(u, s=s): d, x = -u[:, 1], np.abs(u[:, 0]); o = ar([t.O, t.yo - t.cai]); e = ar([np.sin(a), -np.cos(a)]); f_ = ar([-np.cos(a), -np.sin(a)]); q = o + d[:, None] * e + x[:, None] * f_ * .92; return q * [s, 1], (u[:, 0] < 0).astype(int)
        c['manga' + l] = f
    return plano_molde(c)
def detalhes_malha(m, ip, p, t, linha, boca_e='punho'):
    r = Relevo(p); r.emendas([(('frente', 'ombro' + l), ('costas', 'ombro' + l)) for l in 'ED']); r.emendas([(('frente', 'cava' + l), ('manga' + k, 'cabF')) for l, k in (('E', 'l'), ('D', 'r'))] + [(('costas', 'cava' + l), ('manga' + k, 'cabT')) for l, k in (('E', 'l'), ('D', 'r'))], alt=.0007); r.emendas([(('frente', 'lado' + l), ('costas', 'lado' + l)) for l in 'ED'], ruga=.0002)
    return r
if __name__ == '__main__':
    G, J = grade('male_sdf.npz'); t = Tronco(); p, e = camiseta(J); assenta(p, G, e, t=(.25, .5, 1.0, .35)); m = Modelo('camiseta'); r = detalhes_malha(m, 0, p, t, 2)
    for a in ('frente', 'costas'): r.barra(a, 'barra'); [r.emenda((a, 'gola' + l), ('gola', a + 'gola' + l), alt=.0004, sulco=.0013, ruga=.0004) for l in 'ED']
    for a in 'lr': r.barra('manga' + a, 'punho')
    m.pano(p, {'gola': 1}, relevo=r, plano=plano_cima(t), somem=('mangal', 'mangar')); assar(m); L = []
    for a in ('frente', 'costas'): L += [pesponto(0, a, paralela(aresta(p, a, 'barra'), d), 2) for d in (.0195, .0145)] + [pesponto(0, a, paralela(aresta(p, a, 'gola' + l), .0045), 2) for l in 'ED']
    for a in 'lr': L += [pesponto(0, 'manga' + a, paralela(aresta(p, 'manga' + a, 'punho'), d), 2) for d in (.0195, .0145)]
    m.linhas(L); fecha(m, 'm/camiseta', [dict(c=0, t='malha'), dict(c=0, t='ribana', L=.8), dict(c=0, t='linha', esc=.82)])
