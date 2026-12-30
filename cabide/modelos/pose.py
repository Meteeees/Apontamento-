import numpy as np, sys
from corpo import *
from nucleo import ver, lado, sdf
def rot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); k = np.cross(a, b); c = a @ b; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
par = {k: x.get('parent') for k, x in bones.items()}
def desce(n): 
    r = [n]; i = 0
    while i < len(r): r += [k for k, p in par.items() if p == r[i]]; i += 1
    return r
def posar(v, altura, braco=17, perna=.145):
    M = np.zeros((len(v), len(bones), 4)); idx = {k: i for i, k in enumerate(bones)}; w = np.zeros((len(v), len(bones)))
    for k, l in W.items():
        if k in idx:
            for i, p in l: w[int(i), idx[k]] = p
    s = w.sum(1); w[s == 0, idx['root']] = 1; w /= w.sum(1, keepdims=True); T = {k: (np.eye(3), np.zeros(3)) for k in bones}
    def girar(n, R, c):
        for k in desce(n): A, b = T[k]; T[k] = (R @ A, R @ b + c - R @ c)
    esc = altura / 17.3 if altura else 1
    for l, sx in (('l', 1), ('r', -1)):
        L_ = l.upper(); om, co, ma = junta(v, l + '-shoulder'), junta(v, l + '-elbow'), junta(v, l + '-hand'); cl = junta(v, l + '-clavicle')
        Rc = np.array([[np.cos(-.05 * sx), -np.sin(-.05 * sx), 0], [np.sin(-.05 * sx), np.cos(-.05 * sx), 0], [0, 0, 1]]); girar('clavicle.' + L_, Rc, cl); ap = lambda k, p: T[k][0] @ p + T[k][1]
        a = np.radians(braco); o2 = ap('upperarm01.' + L_, om); c2 = ap('upperarm01.' + L_, co); girar('upperarm01.' + L_, rot(c2 - o2, np.array([sx * np.sin(a), -np.cos(a), .03])), o2)
        c3 = ap('lowerarm01.' + L_, co); m3 = ap('lowerarm01.' + L_, ma); girar('lowerarm01.' + L_, rot(m3 - c3, np.array([sx * np.sin(a * .75), -np.cos(a), .20])), c3)
        q, t = junta(v, l + '-upper-leg'), junta(v, l + '-ankle'); alvo = np.array([sx * perna * 17.3 / 1.8, t[1], t[2] * .6]); R = rot(t - q, alvo - q); girar('upperleg01.' + L_, R, q); t2 = ap('foot.' + L_, t); girar('foot.' + L_, R.T, t2)
    r = np.zeros_like(v)
    for k, i in idx.items():
        if w[:, i].any(): A, b = T[k]; r += w[:, i:i + 1] * (v @ A.T + b)
    J = {n: T[b][0] @ junta(v, n) + T[b][1] for n, b in [(f'{l}-{j}', f'{b}.{l.upper()}') for l in 'lr' for j, b in (('shoulder', 'upperarm01'), ('elbow', 'lowerarm01'), ('hand', 'wrist'), ('clavicle', 'clavicle'), ('upper-leg', 'upperleg01'), ('knee', 'lowerleg01'), ('ankle', 'foot'))]}
    for n in ('neck', 'pelvis', 'spine-1', 'spine-2', 'spine-3', 'spine-4', 'head'): J[n] = junta(v, n)
    b = r[:13380]; e = altura / np.ptp(b[:, 1]); y0 = b[:, 1].min(); fix = lambda p: (p - [0, y0, 0]) * e; return fix(b), {k: fix(p) for k, p in J.items()}
def tris():
    r = []
    for f, g in zip(F, G):
        if max(f) < 13380: r += [(f[0], f[k], f[k + 1]) for k in range(1, len(f) - 1)]
    return np.array(r)
if __name__ == '__main__':
    t = tris()
    for s, h in (('male', 1.80), ('female', 1.72)):
        b, J = posar(corpo(s), h); np.savez(s + '.npz', v=b.astype(np.float32), t=t.astype(np.int32), **{'j_' + k: p for k, p in J.items()})
        print(s, {k: p.round(3).tolist() for k, p in J.items() if k[0] != 'r'})
        for nome, y in (('pescoço', J['neck'][1]), ('peito', J['spine-1'][1] - .04), ('cintura', J['spine-3'][1]), ('quadril', J['l-upper-leg'][1] - .06)):
            c = b[(abs(b[:, 1] - y) < .012) & (abs(b[:, 0]) < .21)]; from_ = c[:, [0, 2]]; from scipy.spatial import ConvexHull; H = ConvexHull(from_); q = from_[H.vertices]; print('  ', nome, round(y, 3), 'volta', round(np.linalg.norm(q - np.roll(q, 1, 0), axis=1).sum(), 3), 'x', np.ptp(c[:, 0]).round(3), 'z', c[:, 2].min().round(3), c[:, 2].max().round(3))
        lado([ver(b, t, None, g, 4, 420, 900) for g in (0, 90, 180)], s + '.png')
