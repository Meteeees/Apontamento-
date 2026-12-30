# manequim liso de loja: suaviza o corpo e guarda a grade de distância
import numpy as np, sys
from scipy.ndimage import gaussian_filter
from nucleo import *
def manequim(s, h=.005, suave=.011):
    d = np.load(s + '.npz'); v, t = d['v'], d['t']; g = sdf(v, t, h, .16); k = suave / h
    a = g['d']; b = gaussian_filter(a, k); g['d'] = b.astype(np.float32); return g, {k[2:]: d[k] for k in d.files if k.startswith('j_')}
if __name__ == '__main__':
    import trimesh
    from skimage import measure
    for s in ('male', 'female'):
        g, J = manequim(s); np.savez_compressed(s + '_sdf.npz', d=g['d'].astype(np.float32), o=g['o'], h=g['h'], n=g['n'], **{'j_' + k: p for k, p in J.items()})
        vs, fs, _, _ = measure.marching_cubes(g['d'].transpose(2, 1, 0), 0, spacing=(g['h'],) * 3); vs += g['o']; fs = fs[:, ::-1]
        np.savez(s + '_liso.npz', v=vs.astype(np.float32), t=fs.astype(np.int32)); k = vs[:, 1] < 1.56; print(s, g['n'], len(vs))
        N = normais(vs, fs); print('  normal para fora?', float((N * (vs - [0, 1, .02]))[abs(vs[:, 1] - 1.1) < .1].sum(1).mean()))
        lado([ver(vs, fs, None, a, 4, 420, 900) for a in (0, 90)], s + '.png')
