# Da peça simulada ao arquivo do app: atlas, relevo das costuras, luz por raios, malha leve.
import numpy as np, json, base64, io, os, time
from scipy.ndimage import gaussian_filter, distance_transform_edt
from costura import *
TAM = 1024
AZ = [-40, 50, 140, 230]
LOB = [lobo(a, 38, 7., 2.9) for a in AZ] + [lobo(0, 90, .9, 1.55)]
def suaviza(X, T, n=2, a=.5, b=-.53):
    from scipy.sparse import coo_matrix
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]]); M = coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(X), len(X))).tocsr(); M.data[:] = 1; g = np.asarray(M.sum(1)).ravel(); g[g == 0] = 1; X = X.copy()
    for _ in range(n):
        for k in (a, b): X = X + k * (M @ X / g[:, None] - X)
    return X
def encaixa(caixas, tam=TAM, folga=5):
    '''caixas em metros -> (escala px/m, posição px, girada); prateleiras com busca da maior escala'''
    def tenta(e):
        its = []
        for i, (w, h) in enumerate(caixas):
            a, b = w * e + 2 * folga, h * e + 2 * folga; g = a > b and False; its.append((b, a, i, False)) if not g else its.append((a, b, i, True))
        pos = {}; livres = [(0, 0, tam, tam)]
        for alt, lar, i, _ in sorted(its, key=lambda x: -max(x[0], x[1])):
            melhor = None
            for gir in (False, True):
                w, h = (lar, alt) if not gir else (alt, lar)
                for k, (x, y, W, H) in enumerate(livres):
                    if w <= W and h <= H:
                        n = min(W - w, H - h)
                        if melhor is None or n < melhor[0]: melhor = (n, k, gir, w, h)
            if melhor is None: return None
            _, k, gir, w, h = melhor; x, y, W, H = livres.pop(k); pos[i] = (x + folga, y + folga, gir)
            if W - w < H - h: livres += [(x + w, y, W - w, h), (x, y + h, W, H - h)]
            else: livres += [(x + w, y, W - w, H), (x, y + h, w, H - h)]
            livres = [l for l in livres if l[2] > 6 and l[3] > 6]
        return pos
    lo, hi = 50, 60000
    for _ in range(40):
        m = (lo * hi) ** .5
        if tenta(m): lo = m
        else: hi = m
    return lo, tenta(lo)
def q16(a, lo, hi): return np.clip(np.round((a - lo) / (hi - lo) * 65535), 0, 65535).astype('<u2')
def octa(n):
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9); x, y, z = n.T; s = lambda v: np.where(v >= 0, 1., -1.); X = np.where(z >= 0, x, (1 - abs(y)) * s(x)); Y = np.where(z >= 0, y, (1 - abs(x)) * s(y)); return np.round(np.stack([X, Y], 1) * 127).astype(np.int8)
class Modelo:
    '''junta malhas: cada uma com X fino (para a luz), malha leve, uv em metros por carta, material'''
    def __init__(s, nome): s.nome = nome; s.partes = []; s.info = {}
    def pano(s, p, mats, relevo=None, tinta=None, plano=None, suave=2, viradas=(), somem=()):
        '''p: Peca simulada; mats: painel -> índice de material'''
        X = suaviza(p.X, p.T, suave); g = getattr(p, 'g0', None) or dict(T=p.T, tuv=p.tuv, pid=p.pid, nx=len(p.X), nu=len(p.uv), v3=p.v3, vp=p.vp, borda=p.borda, bordauv=p.bordauv)
        nomes = [q.nome for q in p.paineis]; iv = [nomes.index(n) for n in viradas]; Tn, tun = p.T.copy(), p.tuv.copy(); g = dict(g); fl = np.isin(p.pid, iv); Tn[fl] = Tn[fl][:, [0, 2, 1]]; tun[fl] = tun[fl][:, [0, 2, 1]]; gf = np.isin(g['pid'], iv)
        g['T'], g['tuv'] = g['T'].copy(), g['tuv'].copy(); g['T'][gf] = g['T'][gf][:, [0, 2, 1]]; g['tuv'][gf] = g['tuv'][gf][:, [0, 2, 1]]; p.T, p.tuv = Tn, tun; Nn, Nv = normais(X, Tn[~fl]), normais(X, Tn[fl]) if fl.any() else None; vv = np.isin(p.vp, iv); Nu = Nn[p.v3]
        if fl.any(): Nu[vv] = Nv[p.v3[vv]]
        s.partes.append(dict(tipo='pano', X=X, Nu=Nu, somem=somem, T=p.T, uv=p.uv, tuv=p.tuv, pid=p.pid, g=g, nomes=[q.nome for q in p.paineis], pain=p.paineis, mats=mats, relevo=relevo, tinta=tinta, plano=plano, p=p)); return s
    def duro(s, X, T, uv, mat, N=None, carta=None, relevo=None, tinta=None, plano=None, escala=1., leve=None):
        '''malha pronta com uv em metros (cada vértice um uv); carta: id por triângulo'''
        X, T = np.asarray(X, float), np.asarray(T, int); s.partes.append(dict(tipo='duro', X=X, Nu=normais(X, T) if N is None else N, T=T, uv=np.asarray(uv, float), tuv=T, pid=np.zeros(len(T), int) if carta is None else carta, mat=mat, relevo=relevo, tinta=tinta, plano=plano, escala=escala)); return s
    def linhas(s, L): s.costuras = getattr(s, 'costuras', []) + L; return s
def dist_curva(P, c, passo=.004):
    '''distância e posição ao longo de uma curva aberta'''
    n = max(2, int(comp(c) / passo)); q = amostra(c, n); from scipy.spatial import cKDTree; d, i = cKDTree(q).query(P); a = q[np.clip(i, 0, n - 1)]; best = np.full(len(P), 1e9); par = np.zeros(len(P))
    for k in (-1, 0):
        j = np.clip(i + k, 0, n - 1); a, b = q[j], q[j + 1]; e = b - a; t = np.clip(((P - a) * e).sum(1) / np.maximum((e * e).sum(1), 1e-12), 0, 1); dd = np.linalg.norm(P - a - e * t[:, None], axis=1); m = dd < best; best[m] = dd[m]; par[m] = ((j + t) * comp(c) / n)[m]
    return best, par
def assar(m, tam=TAM, raios_=96, ocl=None, exp_=None):
    '''calcula o atlas de luz e devolve texturas; ocl: malha extra que faz sombra (X,T)'''
    t0 = time.time(); caixas, chaves = [], []
    for ip, p in enumerate(m.partes):
        for c in np.unique(p['pid']):
            i = np.unique(p['tuv'][p['pid'] == c]); lo, hi = p['uv'][i].min(0), p['uv'][i].max(0); e = p.get('escala', 1.); caixas.append((hi - lo) * e); chaves.append((ip, c, lo, hi, e))
    esc, pos = encaixa(caixas, tam); print('   atlas', round(esc / 1000, 3), 'px/mm', len(caixas), 'cartas', flush=True)
    for ip, p in enumerate(m.partes): p['at'] = np.zeros((len(p['uv']), 2)); p['eixo'] = np.ones(len(p['uv']))
    for k, (ip, c, lo, hi, e) in enumerate(chaves):
        p = m.partes[ip]; i = np.unique(p['tuv'][p['pid'] == c]); u = (p['uv'][i] - lo) * e * esc; x, y, gir = pos[k]
        if gir: u = np.stack([u[:, 1], (hi - lo)[0] * e * esc - u[:, 0]], 1)
        p['at'][i] = u + [x, y]
    # texel -> triângulo: raios num plano
    V, F, info, b = [], [], [], 0; bx = 0
    for ip, p in enumerate(m.partes): V.append(np.c_[p['at'], np.zeros(len(p['at']))]); F.append(p['tuv'] + b); info.append(np.stack([np.full(len(p['tuv']), ip), np.arange(len(p['tuv']))], 1)); b += len(p['at'])
    V, F, info = np.concatenate(V), np.concatenate(F), np.concatenate(info); gx, gy = np.meshgrid(np.arange(tam) + .5, np.arange(tam) + .5); O = np.stack([gx.ravel(), gy.ravel(), np.full(tam * tam, 5.)], 1); tri, bc = raios(V, F, O, np.tile([0, 0, -1.], (tam * tam, 1)))
    ok = tri >= 0; P = np.zeros((tam * tam, 3)); N = np.zeros((tam * tam, 3)); H = np.zeros(tam * tam); D = np.zeros(tam * tam); 
    for ip, p in enumerate(m.partes):
        q = np.where(ok)[0]; q = q[info[tri[q], 0] == ip]
        if not len(q): continue
        t = info[tri[q], 1]; w = np.c_[1 - bc[q, 0] - bc[q, 1], bc[q, :2]]; T, U = p['T'][t], p['tuv'][t]; inter = lambda A, I: sum(A[I[:, k]] * w[:, k:k + 1] for k in range(3)); P[q] = inter(p['X'], T); n = inter(p['Nu'], U); uv = inter(p['uv'], U); pid = p['pid'][t]
        if p['relevo'] or p['tinta']:
            e1, e2 = p['X'][T[:, 1]] - p['X'][T[:, 0]], p['X'][T[:, 2]] - p['X'][T[:, 0]]; u1, u2 = p['uv'][U[:, 1]] - p['uv'][U[:, 0]], p['uv'][U[:, 2]] - p['uv'][U[:, 0]]; dt = cz(u1, u2); dt = np.where(abs(dt) < 1e-14, 1e-14, dt); Tu = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / dt[:, None]; Tv = (e2 * u1[:, :1] - e1 * u2[:, :1]) / dt[:, None]
            from scipy.ndimage import map_coordinates
            for c in np.unique(pid):
                k = pid == c; nome = p['nomes'][c] if p['tipo'] == 'pano' else c; u = uv[k]; lo = u.min(0) - .003; ps = .85 / esc / p.get('escala', 1.); nx, ny = (np.ceil((u.max(0) + .003 - lo) / ps)).astype(int) + 1; gx_, gy_ = np.meshgrid(lo[0] + np.arange(nx) * ps, lo[1] + np.arange(ny) * ps); gp = np.stack([gx_.ravel(), gy_.ravel()], 1); co = [(u[:, 1] - lo[1]) / ps, (u[:, 0] - lo[0]) / ps]
                if p['relevo']:
                    h = p['relevo'](nome, gp)
                    if h is not None: h = h.reshape(ny, nx); hy, hx = np.gradient(h, ps); H[q[k]] = map_coordinates(h, co, order=1); g = np.clip(np.stack([map_coordinates(hx, co, order=1), map_coordinates(hy, co, order=1)], 1), -1.3, 1.3); n[k] = n[k] - Tu[k] * g[:, :1] - Tv[k] * g[:, 1:]
                if p['tinta']:
                    h = p['tinta'](nome, gp)
                    if h is not None: D[q[k]] = map_coordinates(h.reshape(ny, nx), co, order=1)
        N[q] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    Xo = [p['X'] for p in m.partes]; To = []; b = 0
    for p in m.partes: To.append(p['T'] + b); b += len(p['X'])
    if ocl is not None: Xo.append(ocl[0]); To.append(ocl[1] + b)
    Xo, To = np.concatenate(Xo), np.concatenate(To); m.ocl = (Xo, To); E = np.zeros((tam * tam, len(LOB)), np.float32); q = np.where(ok)[0]; l, c = luz(Xo, To, P[q] + N[q] * .0006, N[q], LOB, raios_, .0012); E[q] = l
    # cavidade do relevo
    im = lambda a: a.reshape(tam, tam); mk = im(ok.astype(np.float32)); hb = gaussian_filter(im(H), 2.2) / np.maximum(gaussian_filter(mk, 2.2), .05); cav = np.clip(1 - np.clip(hb - im(H), 0, .002) * 520, .35, 1.04)
    idx = distance_transform_edt(~im(ok), return_distances=False, return_indices=True); r = []
    for k in range(E.shape[1]):
        a = im(E[:, k]) * cav; sg = .8; a = gaussian_filter(np.where(mk > 0, a, 0), sg) / np.maximum(gaussian_filter(mk, sg), .02); r.append(a[idx[0], idx[1]])
    r.append(im(D)[idx[0], idx[1]]); print(f'   luz em {time.time() - t0:.1f}s', flush=True); m.esc = esc; m.tex = r; m.mask = im(ok); return m
def rasga(p):
    '''bordas livres da malha leve: laços ordenados de índices uv'''
    T = p['g']['T'] if p['tipo'] == 'pano' else p['T']; U = p['g']['tuv'] if p['tipo'] == 'pano' else p['tuv']; e = {}
    for t, u in zip(T, U):
        for i, j in ((0, 1), (1, 2), (2, 0)): k = (min(t[i], t[j]), max(t[i], t[j])); e.setdefault(k, []).append((u[i], u[j], t[i], t[j]))
    return [v[0] for v in e.values() if len(v) == 1]
def empacota(buf):
    '''junta os vetores da malha: diferença entre vizinhos, zigue-zague, um plano por byte, deflate, base64'''
    import zlib; out = b''
    for k in 'pnakmfi':
        A = buf[k]; t = A.dtype.itemsize * 8 if k != 'i' else (32 if A.max() > 65535 else 16); A = A.astype(np.int64).ravel() if k == 'i' else A.astype(np.int64); D = np.diff(A, axis=0, prepend=0); D = (D + 2 ** (t - 1)) % 2 ** t - 2 ** (t - 1); z = ((D << 1) ^ (D >> 63)).astype(f'<u{t // 8}').T.ravel(); out += z.view(np.uint8).reshape(-1, t // 8).T.tobytes()
    c = zlib.compressobj(9, zlib.DEFLATED, -15); return base64.b64encode(c.compress(out) + c.flush()).decode()
def recuo(p, es, ids, vp, fundo):
    '''quanto da dobra interna cabe em cada ponto da borda (1 = inteira); evita que ela vaze onde o painel afina'''
    uv = p['uv']; g = p['g']; T = g['tuv']; ar2 = cz(uv[T[:, 1]] - uv[T[:, 0]], uv[T[:, 2]] - uv[T[:, 0]]); sg = {c: np.sign(ar2[g['pid'] == c].sum()) for c in np.unique(g['pid'])}; d = {}
    for a, b, _, _ in es: e = uv[b] - uv[a]; e = sg[vp[a]] * ar([-e[1], e[0]]) / max(np.linalg.norm(e), 1e-9); d[a] = d.get(a, 0) + e; d[b] = d.get(b, 0) + e
    D = ar([d[k] for k in ids]); D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9); r = np.ones(len(ids)); vivo = np.ones(len(ids), bool); qs = np.linspace(.08, 1.15, 14)
    pol = {c: np.concatenate([q for _, q in p['pain'][c].ar]) for c in sg}; pv = vp[ids]
    for q in qs:
        P = uv[ids] + D * q * fundo; ok = np.zeros(len(ids), bool)
        for c in np.unique(pv): k = pv == c; ok[k] = dentro(P[k], pol[c])
        cai = vivo & ~ok; r[cai] = max(q - .16, .03); vivo &= ok
    return np.minimum(r, 1)
def separa(p, baixo, cima, folga=.0035, alcance=.016, onde=None, suave=6):
    '''empurra o painel de baixo para dentro onde ele atravessa o de cima (fechos sobrepostos)'''
    n = [q.nome for q in p.paineis]; Tb, Tc = (p.T[np.isin(p.pid, [n.index(x) for x in l])] for l in (baixo, cima)); N = (p.X - ar([0, 0, .02])) * [1, 0, 1]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); i = np.setdiff1d(np.unique(Tb), np.unique(Tc)); t, u = raios(p.X, Tc, p.X[i] - N[i] * alcance, N[i]); d = np.zeros(len(p.X)); h = t >= 0; d[i[h]] = np.clip(alcance + folga - u[h, 2], 0, alcance)
    from scipy.sparse import coo_matrix
    E = np.concatenate([Tb[:, [0, 1]], Tb[:, [1, 2]], Tb[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]]); M = coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(p.X), len(p.X))).tocsr(); M.data[:] = 1; g = np.maximum(np.asarray(M.sum(1)).ravel(), 1); fixo = np.zeros(len(p.X), bool); fixo[np.unique(Tc)] = True; d0 = d.copy()
    for _ in range(suave): d = np.maximum(d0, M @ d / g); d[fixo] = 0
    print('   separa', int((d0 > 0).sum()), 'pontos, até', round(d0.max() * 1000, 1), 'mm', flush=True); p.X = p.X - N * d[:, None]; return p
def fecha(m, arq, mats, cores=None, extra=None, tam=TAM, qual=82, bordas=True, esp=.0022):
    '''grava arq.json (malha) e arq.webp (luz)'''
    P, N, A, K, M, I, F, S_, off = [], [], [], [], [], [], [], [], 0; dentro_ = []; lado_ = []
    def soma(X, n, at, k, mt, din, fl, ld, T):
        nonlocal off
        P.append(X); N.append(n); A.append(at); K.append(k); M.append(np.broadcast_to(mt, (len(X),)).astype(np.uint8)); dentro_.append(np.broadcast_to(din, (len(X),))); F.append(fl); lado_.append(np.broadcast_to(ld, (len(X),)).astype(np.uint8)); I.append(np.asarray(T) + off); off += len(X)
    for ip, p in enumerate(m.partes):
        if p['tipo'] == 'pano':
            g = p['g']; nu = g['nu']; X = p['X'][g['v3'][:nu]]; n = p['Nu'][:nu]; at = p['at'][:nu]; mt = ar([p['mats'].get(p['nomes'][v], 0) for v in g['vp'][:nu]]); T = g['tuv']; uv = p['uv'][:nu]
            din, _ = luz(*m.ocl, X - n * .0012, -n, [LOB[4]], 48); din = din[:, 0]
        else: X, n, at, T, uv = p['X'], p['Nu'], p['at'], p['T'], p['uv']; mt = p['mat']; nu = len(X); din = np.full(nu, .25)
        if p['plano']: fl, ld = p['plano'](p, X, n, uv, (g['vp'][:nu] if p['tipo'] == 'pano' else None))
        else: fl, ld = np.stack([X[:, 0], X[:, 1]], 1), (n[:, 2] < 0).astype(int)
        if p['tipo'] == 'pano' and p['somem']: ld = np.where(ar([p['nomes'][v] in p['somem'] for v in g['vp'][:nu]]), np.asarray(ld) | 4, ld)
        soma(X, n, at, uv, mt, din, fl, ld, T)
        if p['tipo'] == 'pano' and bordas:
            es = rasga(p); 
            if es:
                # borda com espessura: a dobra da barra
                w = {}; tg = {}
                for a, b, i, j in es:
                    d = X[b] - X[a]; tg[a] = tg.get(a, 0) + d; tg[b] = tg.get(b, 0) + d
                ids = ar(sorted(tg)); ix = {k: q for q, k in enumerate(ids)}; tt = ar([tg[k] for k in ids]); tt /= np.maximum(np.linalg.norm(tt, axis=1, keepdims=True), 1e-9); nn = n[ids]; bb = np.cross(tt, nn); aneis = [(0, 0, nn), (-.35, .42, nn * .5 + bb), (-.85, .30, bb - nn * .5), (-1., -1.2, -nn), (-1., -5., -nn)]; E_ = ar([(ix[a], ix[b]) for a, b, _, _ in es]); k = len(ids); XX, NN, TT = [], [], []
                fz = recuo(p, es, ids, g['vp'][:nu], 5 * esp)[:, None]
                for q, (ka, kb, no) in enumerate(aneis): XX.append(X[ids] + nn * ka * esp + bb * kb * esp * (1 if kb >= 0 else np.minimum(1, fz * 5 / -kb))); NN.append(no / np.linalg.norm(no, axis=1, keepdims=True))
                for q in range(len(aneis) - 1): a, b = E_[:, 0] + q * k, E_[:, 1] + q * k; TT += [np.stack([a, a + k, b], 1), np.stack([b, a + k, b + k], 1)]
                r = len(aneis); dd = np.concatenate([din[ids]] * r); soma(np.concatenate(XX), np.concatenate(NN), np.tile(at[ids], (r, 1)), np.tile(uv[ids], (r, 1)), np.tile(np.broadcast_to(mt, (nu,))[ids], r), dd, np.tile(fl[ids], (r, 1)), np.tile(np.broadcast_to(ld, (nu,))[ids], r) | (np.repeat([0, 0, 0, 2, 2], k)), np.concatenate(TT))
    for c in getattr(m, 'costuras', []): soma(*c(m))
    if extra: [soma(*e) for e in extra]
    P, N, A, K, M, F, I = np.concatenate(P), np.concatenate(N), np.concatenate(A), np.concatenate(K), np.concatenate(M), np.concatenate(F), np.concatenate(I); din = np.concatenate(dentro_); ld = np.concatenate(lado_)
    lo, hi = P.min(0), P.max(0); fl, fh = F.min(0), F.max(0); buf = dict(p=q16(P, lo, hi), a=q16(A, 0, tam), n=octa(N), k=np.clip(np.round(K * 1e4), -32767, 32767).astype('<i2'), m=np.stack([M, np.clip(din * 160, 0, 255).astype(np.uint8), ld, np.zeros(len(M), np.uint8)], 1), f=q16(F, fl, fh), i=I.astype('<u2' if len(P) < 65536 else '<u4'))
    # ordena em planos de bytes com diferença: comprime bem no transporte
    Emax = max(float(np.percentile(t, 99.95)) for t in m.tex[:5]); g = lambda t: np.clip(np.sqrt(np.clip(t / Emax, 0, 1)) * 255, 0, 255).astype(np.uint8); til = [g(t) for t in m.tex[:5]] + [np.clip(m.tex[5] * 255, 0, 255).astype(np.uint8)]; im = np.concatenate([np.concatenate(til[:3], 1), np.concatenate(til[3:], 1)], 0); Image.fromarray(im).save(arq + '.webp', quality=qual, method=6)
    cab = dict(v=1, nome=m.nome, n=len(P), ni=int(I.size), i32=bool(len(P) >= 65536), lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), flo=fl.round(5).tolist(), fhi=fh.round(5).tolist(), emax=round(Emax, 4), mats=mats, **m.info); cab['v'] = 2; cab['z'] = empacota(buf)
    json.dump(cab, open(arq + '.json', 'w'), separators=(',', ':')); print('   ', m.nome, len(P), 'vértices', I.size // 3, 'triângulos', os.path.getsize(arq + '.json') // 1024, 'KB +', os.path.getsize(arq + '.webp') // 1024, 'KB', 'emax', round(Emax, 2), flush=True)
