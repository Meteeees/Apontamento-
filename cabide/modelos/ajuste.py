# Calibra o corpo com gente de verdade e exporta para o app. Só os coeficientes saem daqui, nunca os dados das pessoas.
# Dados públicos: bdims (Heinz e colegas, 2003, 507 adultos) e fat (Johnson, 1996, 252 homens), que vêm nos pacotes rdatasets
# (openintro/bdims) e faraway (fat). Salve as duas tabelas como bdims.csv e fat.csv e aponte DADOS para a pasta delas.
# Uso: DADOS=<pasta> ajuste.py m | f <pasta do app>  (grava m/corpo-<sexo>.json e, com os dois sexos prontos, medidas.js)
from pessoa import *
import pandas as pd, json, zlib, base64, os
def dados():
    b, f = (pd.read_csv(f'{os.environ["DADOS"]}/{n}.csv') for n in ('bdims', 'fat')); f = f[f.height > 60]
    B = pd.DataFrame(dict(sexo=np.where(b.sex == 1, 'm', 'f'), idade=b.age, peso=b.wgt, alt=b.hgt / 100, ombros=b.sho_gi, torax=b.che_gi, cintura=b.wai_gi, umbigo=b.nav_gi, quadril=b.hip_gi, coxa=b.thi_gi, joelho=b.kne_gi, panturrilha=b.cal_gi, acromio=b.bia_di, braco=b.bic_gi - 2.2)) # bíceps contraído: tira a contração
    P = pd.DataFrame(dict(sexo='m', idade=f.age, peso=f.weight * .4536, alt=f.height * .0254, pescoco=f.neck, torax=f.chest, umbigo=f.abdom, quadril=f.hip, coxa=f.thigh, joelho=f.knee, braco=f.biceps - 1.6)); return pd.concat([B, P], ignore_index=True)
SIG = dict(pescoco=1., torax=1.2, cintura=1.2, umbigo=2.2, quadril=1.2, coxa=1.4, joelho=1.6, panturrilha=1.6, braco=1.2, ombros=2.4, acromio=1.6) # precisão da fita (cm)
SK = dict(gordo=.9, magro=.7, forte=.7, ombro=.6, peito=.35, cintura=.5, quadril=.5, barriga=.4, coxa=.6, perna=.12, braco=.7, pescoco=.8, busto=.5, cheio=2.)
idadeW = lambda a: np.clip((np.asarray(a, float) - 28) / 62, 0, 1) * .75; vol_de = lambda peso, alt: peso / 1.055 / 1000 + .0031 * (alt / 1.75) ** 3
def cola(a): # diferença entre vizinhos + deflate
    q = np.round(a / (m := np.abs(a).max()) * 127).astype(int); d = np.diff(q, axis=1, prepend=0); z = np.where(d < 0, -2 * d - 1, 2 * d); return float(m), z.astype(np.uint8)
if __name__ == '__main__':
    s, app = sys.argv[1:3]; c = pickle.load(open(f'campos_{s}.pkl', 'rb')); K, A, nomes, m0, v0, gv, Hv = [c[k] for k in ('K', 'A', 'nomes', 'm0', 'v0', 'gv', 'H')]; n = len(K); kid = K.index('idade'); alt0 = 1.77 if s == 'm' else 1.65; sk = np.array([SK.get(k, 1e-6) for k in K]); D_ = dados(); D_ = D_[D_.sexo == s].reset_index(drop=True); livre = np.arange(n) != kid; vies = {}; Q = [q for q in SIG if q in D_ and D_[q].notna().any()]; iq = [nomes.index(q) for q in Q]
    for rod in range(3): # o jeito de medir muda em cada tabela: descobre a diferença fixa de cada medida
        Ws, R = [], []
        for p in D_.to_dict('records'):
            e = ALT / p['alt']; ok = [j for j, q in enumerate(Q) if p[q] == p[q]]; i = [iq[j] for j in ok]; z = np.array([(p[Q[j]] + vies.get(Q[j], 0)) / 100 * e for j in ok]); sg = np.array([SIG[Q[j]] / 100 * e for j in ok]); w = np.zeros(n); w[kid] = idadeW(p['idade']); vz = vol_de(p['peso'], p['alt']) * e ** 3
            for _ in range(5): vv = v0 + gv @ w + .5 * w @ Hv @ w; dv = gv + Hv @ w; J = np.vstack([A[i] / sg[:, None], dv / (.012 * vz)]); r = np.r_[(z - m0[i] - A[i] @ w) / sg, (vz - vv) / (.012 * vz)]; JL = J[:, livre]; w[livre] = np.linalg.solve(JL.T @ JL + np.diag(1 / sk[livre] ** 2), JL.T @ (r + JL @ w[livre]))
            rr = np.full(len(Q), np.nan); rr[ok] = (m0[i] + A[i] @ w - z) / e * 100; Ws.append(w); R.append(rr)
        R = np.array(R)
        if rod < 2:
            for q, m in zip(Q, np.nanmean(R, 0)):
                if q not in ('torax', 'cintura', 'quadril', 'pescoco'): vies[q] = vies.get(q, 0) + float(m) * (1.6 if q in ('ombros', 'acromio') else 1)
    Ws = np.array(Ws); imc = (D_.peso / D_.alt ** 2).values; x = np.stack([np.ones(len(D_)), (imc - 23) / 5, np.maximum(imc - 23, 0) ** 2 / 100, (D_.idade.values - 30) / 20, (D_.alt.values - alt0) / .1], 1); B = np.linalg.solve(x.T @ x + np.diag([0, 0, 2., 1, 1]), x.T @ Ws); Er = Ws - x @ B; C = Er.T @ Er / (len(Er) - 5); P = x @ B
    err = {q: float(np.sqrt(np.nanmean(((m0[a] + P @ A[a]) * D_.alt.values / ALT * 100 - D_[q].values - vies.get(q, 0)) ** 2))) for q, a in zip(Q, iq)}; print(s, 'diferença fixa', {k: round(v, 1) for k, v in vies.items()}); print('erro só com altura, peso e idade (cm)', {k: round(v, 1) for k, v in err.items()})
    for im, id_ in ((18, 25), (23, 30), (28, 40), (35, 40)): w = np.array([1, (im - 23) / 5, max(im - 23, 0) ** 2 / 100, (id_ - 30) / 20, 0]) @ B; m = (m0 + A @ w) * alt0 / ALT * 100; print(im, id_, {q: round(float(v - vies.get(q, 0)), 1) for q, v in zip(nomes, m)})
    r4 = lambda a: [[float('%.4g' % y) for y in l] for l in a] if np.ndim(a) == 2 else [float('%.4g' % y) for y in a]; iC = np.linalg.inv(C[np.ix_(livre, livre)] + np.diag(np.full(n - 1, .02 ** 2))); IC = np.zeros((n, n)); IC[np.ix_(livre, livre)] = iC
    json.dump(dict(K=K, nomes=nomes, m0=r4(m0), A=r4(A), B=r4(B), P=r4(IC), v0=float('%.5g' % v0), gv=r4(gv), H=r4(Hv), vies={k: round(v, 1) for k, v in vies.items()}, alt0=alt0, erro={k: round(v, 1) for k, v in err.items()}), open(f'med_{s}.json', 'w'), separators=(',', ':'))
    if all(os.path.exists(f'med_{x}.json') for x in 'mf'): # as duas tabelas viram um arquivo só do app
        T_ = {x: json.load(open(f'med_{x}.json')) for x in 'mf'}; T_['f']['vies']['peito'] = -1.5 # busto: a fita passa na parte mais saliente
        open(f'{app}/medidas.js', 'w').write('// Tabelas do corpo: medidas do manequim, efeito de cada alavanca e relação com altura, peso e idade.\n// Gerado por modelos/ajuste.py a partir de dados públicos de adultos. Não edite à mão.\n{\n  const CORPO = ' + json.dumps(T_, separators=(',', ':')) + ";\n  if (typeof module !== 'undefined') module.exports = CORPO; else window.CORPO = CORPO;\n}\n")
    o = pickle.load(open(f'campos_{"mf".replace(s, "")}.pkl', 'rb')); F = np.concatenate([c['C'], o['troca'][None]]); es, Z = zip(*[cola(F[k, ..., e].reshape(-1, N[2])) for k in range(len(F)) for e in range(3)]); raw = np.concatenate([z.ravel() for z in Z]).tobytes(); c_ = zlib.compressobj(9, zlib.DEFLATED, -15); z = c_.compress(raw) + c_.flush()
    json.dump(dict(K=K, O=O.tolist(), H=H, N=N.tolist(), e=[float('%.5g' % v) for v in es], t=len(raw), z=base64.b64encode(z).decode()), open(f'{app}/m/corpo-{s}.json', 'w'), separators=(',', ':')); print('bruto', len(raw), 'zip', len(z), 'arquivo', os.path.getsize(f'{app}/m/corpo-{s}.json'))
