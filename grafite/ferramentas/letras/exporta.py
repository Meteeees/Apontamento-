# exporta letras.js: tracos compactos + tabela de contexto (Playwrite BR, OFL)
import pickle, json, collections, numpy as np
from extrai import rdp
from compoe import ACENTOS, MIN, MAI
T,dono=pickle.load(open('tracos.pkl','rb')); trip,_=pickle.load(open('trip.pkl','rb'))
A=sorted(set(a for a,_,_ in trip)); B=sorted(set(b for _,b,_ in trip)); C=sorted(set(c for _,_,c in trip))
# maiusculas: espacamento medido com a palavra continuando
from contexto_mai import corr
for k,v in corr.items(): trip[k]=v
def cls(K,f):
    m={}; r={}
    for k in K: r[k]=m.setdefault(f(k),len(m))
    return r,len(m)
ca,na=cls(A,lambda a:tuple(trip[(a,b,c)] for b in B for c in C)); cc,nc=cls(C,lambda c:tuple(trip[(a,b,c)] for a in A for b in B))
ra={}; rc={}
for a,k in ca.items(): ra.setdefault(k,a)
for c,k in cc.items(): rc.setdefault(k,c)
nomes=sorted(set(g for v in trip.values() for g,_,_,_ in v)); ig={n:i for i,n in enumerate(nomes)}
listas=[]; il={}
def idl(v):
    k=json.dumps([[ig[g],adv,xo,yo] for g,adv,xo,yo in v],separators=(',',':'))
    if k not in il: il[k]=len(listas); listas.append(json.loads(k))
    return il[k]
tab={}
for b in B:
    linhas=[[idl(trip[(ra[i],b,rc[j])]) for j in range(nc)] for i in range(na)]
    if all(l==linhas[0] for l in linhas): linhas=[linhas[0]]
    linhas=[l if len(set(l))>1 else [l[0]] for l in linhas]
    tab[b]=linhas
def cod(P):
    P=np.rint(P).astype(int); d=np.diff(P,axis=0); return [int(P[0][0]),int(P[0][1])]+[int(v) for q in d for v in q]
gl=[]
for n in nomes:
    out=[]
    for t,segs in T[n]: out.append([t]+[cod(rdp(s,0.9)) for s in segs if len(s)>1 or t=='d'])
    gl.append(out)
sin=[i for n,i in ig.items() if n in ACENTOS or n.endswith('comb')]
dados={'ca':ca,'cc':cc,'g':gl,'l':listas,'t':tab,'ac':sin}
js='''// Tracos das letras cursivas brasileiras, com ordem e direcao da caneta.
// Derivado da fonte Playwrite Brasil (TypeTogether), licenca SIL Open Font License 1.1: ver licencas.txt
// Gerado por ferramentas/letras. Nao editar a mao.
export const LETRAS='''+json.dumps(dados,ensure_ascii=False,separators=(',',':'))+';\n'
open('letras.js','w').write(js); print('bytes',len(js),'glifos',len(gl),'listas',len(listas),'classes',na,nc)
