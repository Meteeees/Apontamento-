# Texturas de tecido que se repetem: R = luz (0,5 neutro), G = quanto entra o fio claro
import numpy as np, json
from scipy.ndimage import gaussian_filter
from PIL import Image
n = 256; rng = np.random.default_rng(5); y, x = np.mgrid[0:n, 0:n] / n; g = lambda a, s: gaussian_filter(a, s, mode='wrap'); nz = lambda a, lo=None: (a - a.min()) / (np.ptp(a) or 1); ruido = lambda s: (lambda a: (a - a.mean()) / a.std())(g(rng.normal(size=(n, n)), s))
tri = lambda t: 1 - abs((t % 1) * 2 - 1); T = {}
def malha(col, lin, fundo=.62):  # colunas de V, como malha vista de perto
    u = x * col; v = y * lin; f = u % 1; braco = np.where(f < .5, f * 2, 2 - f * 2); w = (v + braco * .75) % 1; h = np.clip(1 - ((w - .5) / .5) ** 2, 0, 1) ** .6 * np.clip(np.sin(np.pi * ((f * 2) % 1)), 0, 1) ** .5; return h * (1 - fundo) + fundo * h ** .5
def norma(h, amp=.5): h = h - h.mean(); return np.clip(.5 + h / (np.percentile(abs(h), 98) + 1e-9) * amp, 0, 1)
T['malha'] = (norma(malha(24, 20) + .10 * ruido(1.2) + .08 * ruido(10)), np.zeros((n, n)))
T['pique'] = (norma(g(np.minimum(1, np.hypot(((x * 16 + (np.floor(y * 16) % 2) * .5) % 1) - .5, ((y * 16) % 1) - .5) * 2.3), 1) + .05 * ruido(2)), np.zeros((n, n)))
u, v = x * 48, y * 48; tr = (np.floor(u) + np.floor(v)) % 2; T['tricoline'] = (norma(np.where(tr, np.sin(np.pi * (u % 1)), np.sin(np.pi * (v % 1))) + .12 * ruido(1) + .10 * g(rng.normal(size=(n, n)), (.6, 14)) * 9), np.zeros((n, n)))
d = (x * 40 + y * 40); T['sarja'] = (norma(tri(d) ** .8 + .16 * ruido(1) + .12 * ruido(6)), np.zeros((n, n)))
fio = g(rng.normal(size=(n, n)), (22, .8)); fio /= fio.std(); fio2 = g(rng.normal(size=(n, n)), (.8, 10)); fio2 /= fio2.std(); d = x * 32 + y * 32; T['jeans'] = (norma(tri(d) + .22 * ruido(1) + .10 * fio), np.clip(.32 + .30 * (tri(d + .5) - .5) + .065 * fio + .035 * fio2 + .10 * ruido(1.0) + .05 * ruido(2.2), 0, 1))
T['moletom'] = (norma(.6 * malha(20, 16) + .35 * ruido(1.4) + .3 * ruido(5)), np.clip(.12 * ruido(1.1) + .1, 0, 1))
T['trico'] = (norma(malha(8, 7, .5) + .07 * ruido(1.2)), np.zeros((n, n)))
f = (x * 10) % 1; T['ribana'] = (norma(np.sin(np.pi * f) ** .55 * 1.1 + .22 * malha(40, 26) + .04 * ruido(1.2)), np.zeros((n, n)))
T['la'] = (norma(.55 * tri(x * 26 + y * 26) + .45 * ruido(1) + .35 * ruido(3)), np.clip(.10 + .11 * ruido(1.0) + .05 * fio2, 0, 1))
T['nylon'] = (norma(np.where(tr, .6, .4) + .35 * ruido(1) + .25 * ruido(9)), np.zeros((n, n)))
pts = rng.uniform(0, 1, (620, 2)); D = np.full((n, n), 9.); D2 = np.full((n, n), 9.)
for p in pts:
    dx = abs(x - p[0]); dx = np.minimum(dx, 1 - dx); dy = abs(y - p[1]); dy = np.minimum(dy, 1 - dy); q = np.hypot(dx, dy); m = q < D; D2 = np.where(m, D, np.minimum(D2, q)); D = np.where(m, q, D)
T['couro'] = (norma(g(np.clip((D2 - D) * 60, 0, 1), .8) + .18 * ruido(3) + .10 * ruido(14)), np.zeros((n, n)))
T['liso'] = (norma(.5 * ruido(1.5) + .5 * ruido(8), .5), np.zeros((n, n)))
T['tela'] = (norma(-np.exp(-(np.hypot(((x * 14 + (np.floor(y * 24) % 2) * .5) % 1) - .5, (((y * 24) % 1) - .5) * .8) / .22) ** 2) + .06 * ruido(1.2)), np.zeros((n, n)))
T['fluido'] = (norma(.5 * np.where(tr, np.sin(np.pi * (u % 1)), np.sin(np.pi * (v % 1))) + .3 * ruido(1.2) + .3 * ruido(12)), np.zeros((n, n)))
nomes = list(T); im = np.concatenate([np.stack([a, b, np.zeros_like(a)], 2) for a, b in T.values()], 0); Image.fromarray(np.clip(im * 255, 0, 255).astype(np.uint8)).save('m/tecidos.png', optimize=True); print(nomes)
