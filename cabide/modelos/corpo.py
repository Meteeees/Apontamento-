# Manequim: malha base do MakeHuman (CC0), adulto médio, braços baixados. Serve só para vestir as roupas.
import numpy as np, json, gzip, re, sys
import os
D = os.environ.get('ANNY', '../anny') + '/anny/data/mpfb2/' # conteúdo do pacote anny 0.6.2 (PyPI), só a parte CC0 do MakeHuman
def ler():
    v, f = [], []; grupo = ''; fg = []
    for l in open(D + '3dobjs/base.obj'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): grupo = l.split()[1]
        elif l.startswith('f '): f.append([int(x.split('/')[0]) - 1 for x in l.split()[1:]]); fg.append(grupo)
    return np.array(v), f, fg
V, F, G = ler()
def alvo(n):
    d = np.zeros_like(V)
    for l in gzip.open(D + 'targets/macrodetails/' + n + '.target.gz', 'rt'):
        if l[0] == '#' or not l.strip(): continue
        a = l.split(); d[int(a[0])] += [float(x) for x in a[1:4]]
    return d
def corpo(sexo):
    v = V.copy()
    for r in ('african', 'asian', 'caucasian'): v += alvo(f'{r}-{sexo}-young') / 3
    v += alvo(f'universal-{sexo}-young-averagemuscle-averageweight') * .6 + alvo(f'universal-{sexo}-young-maxmuscle-minweight') * .25 + alvo(f'universal-{sexo}-young-averagemuscle-minweight') * .15
    return v
rig = json.load(open(D + 'rigs/standard/rig.default.json')); pesos = json.load(open(D + 'rigs/standard/weights.default.json'))
bones = rig.get('bones', rig); W = pesos.get('weights', pesos)
grupos = json.load(open(D + 'mesh_metadata/basemesh_vertex_groups.json'))
def junta(v, n): a = grupos['joint-' + n]; i = np.concatenate([np.arange(p, q + 1) for p, q in a]); return v[i].mean(0)
if __name__ == '__main__':
    for s in ('male', 'female'):
        v = corpo(s); b = v[:13380]; print(s, 'alt', np.ptp(b[:, 1]), 'min', b.min(0), 'max', b.max(0))
        for j in ('l-shoulder', 'l-elbow', 'l-hand', 'l-clavicle', 'l-scapula', 'l-upper-leg', 'l-knee', 'l-ankle', 'neck', 'pelvis', 'spine-1', 'spine-2', 'spine-3', 'spine-4'):
            try: print('  ', j, junta(v, j).round(3))
            except KeyError: print('  sem', j)
    print(list(bones)[:80] if isinstance(bones, dict) else len(bones)); print({k: len(x) for k, x in list(W.items())[:60]})
