# Segue o esqueleto pelos pontos-guia e devolve os tracos suavizados de cada glifo
import pickle, json, sys, collections, heapq, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import gaussian_filter1d
from esq import *
from tracos import G
trip,usados=pickle.load(open('trip.pkl','rb'))
base=dict(zip('áâãàéêíóôõúüçÁÂÃÀÉÊÍÓÔÕÚÇ','aaaaeeiooouucAAAAEEIOOOUC'))
# variantes que usam um roteiro diferente (formas de meio de palavra)
ESP={'glyph00222':'u1','glyph00223':'u1','glyph00290':'r1','glyph00291':'r1','glyph00277':'e1','glyph00278':'e5','glyph00279':'e2','glyph00280':'e6','glyph00281':'e3','glyph00282':'e7','glyph00283':'e4','glyph00298':'x2','glyph00299':'x2','glyph00196':'a1','glyph00197':'a1','glyph00258':'q1','glyph00257':'q1',
     'glyph00294':'s1','glyph00293':'s1','glyph00404':'z1','glyph00403':'z1','glyph00456':'G1','glyph00484':'J1',
     'glyph00462':'L1','glyph00474':'Y1','glyph00476':'Z1'}
dono={}
for (a,b,c),v in trip.items():
    ch=base.get(b,b); dono.setdefault(v[0][0],ch)
def vizinhos(p,S):
    x,y=p
    for dx in (-1,0,1):
        for dy in (-1,0,1):
            if (dx or dy) and (x+dx,y+dy) in S: yield (x+dx,y+dy),(1.41421 if dx and dy else 1.)
def caminho(S,a,b):
    if a==b: return [a]
    D={a:0}; Q=[(0,a)]; ant={}
    while Q:
        d,p=heapq.heappop(Q)
        if p==b: break
        if d>D[p]: continue
        for q,w in vizinhos(p,S):
            nd=d+w
            if nd<D.get(q,1e18): D[q]=nd; ant[q]=p; heapq.heappush(Q,(nd,q))
    if b not in ant: return None
    r=[b]
    while r[-1]!=a: r.append(ant[r[-1]])
    return r[::-1]
def suave(P,sig=11,passo=6):
    P=np.array(P,float)
    if len(P)<4: return P
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
    k=s>-1; k[1:]=np.diff(s)>0; P=P[k]; s=s[k]; L=s[-1]
    n=max(4,int(L/2)); t=np.linspace(0,L,n); Q=np.c_[np.interp(t,s,P[:,0]),np.interp(t,s,P[:,1])]
    m=min(n-1,40)  # prolonga as pontas por reflexao pontual para nao encurtar
    A=2*Q[0]-Q[m:0:-1]; B=2*Q[-1]-Q[-2:-m-2:-1]
    R=np.vstack([A,Q,B]); sg=sig/(L/(n-1)); R=gaussian_filter1d(R,sg,axis=0,mode='nearest')[m:m+n]
    R[0]=Q[0]; R[-1]=Q[-1]
    # reamostra com passo regular
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(R,axis=0).T))]; n2=max(3,int(round(s[-1]/passo))+1); t=np.linspace(0,s[-1],n2)
    return np.c_[np.interp(t,s,R[:,0]),np.interp(t,s,R[:,1])]
def rdp(P,eps):
    if len(P)<3: return P
    a,b=P[0],P[-1]; d=b-a; L=np.hypot(*d)
    dist=np.abs(d[0]*(P[:,1]-a[1])-d[1]*(P[:,0]-a[0]))/L if L>1e-6 else np.hypot(*(P-a).T)
    i=int(dist.argmax())
    if dist[i]<=eps: return np.array([a,b])
    return np.vstack([rdp(P[:i+1],eps)[:-1],rdp(P[i:],eps)])
def segue(S,ext,guia,avisos,n):
    arr=np.array(sorted(S)); W=[]
    ult=len(guia)-1
    for i,(x,y,f) in enumerate(guia):
        d=np.hypot(arr[:,0]-x,arr[:,1]-y); k=d.argmin()
        if 'o' in f and d[k]>45: continue
        if d[k]>130: avisos.append(f'{n}: guia {x},{y} longe {d[k]:.0f}'); 
        W.append([tuple(int(v) for v in arr[k]),'c' in f,'l' if 'l' in f else 'v' in f,y])
    # pontas: encaixa no extremo mais perto, ate 80 unidades
    for i in (0,-1):
        p=W[i][0]
        if ext:
            e=min(ext,key=lambda e:np.hypot(e[0]-p[0],e[1]-p[1]))
            if np.hypot(e[0]-p[0],e[1]-p[1])<80:
                c=caminho(S,p,tuple(e)); 
                if c and len(c)<140: W[i][0]=tuple(e)
    segs=[]; cur=[W[0][0]]; W[0][1]=False
    for (a,ca,_,_),(b,cb,v,yv) in zip(W,W[1:]):
        if v=='l':
            x0,y0=cur[-1]; m=max(2,int(np.hypot(b[0]-x0,b[1]-y0)/3)); cur+=[(x0+(b[0]-x0)*k/m,y0+(b[1]-y0)*k/m) for k in range(1,m+1)]; continue
        if v:
            y1=b[1] if (cb or [b,cb,v,yv]==W[-1]) else yv
            x0,y0=cur[-1]; m=max(2,int(abs(y1-y0)/3)); cur+=[(x0,y0+(y1-y0)*k/m) for k in range(1,m+1)]
            if cb and [b,cb,v,yv]!=W[-1]: segs.append(cur); cur=[cur[-1]]
            continue
        c=caminho(S,a,b)
        if c is None or len(c)>4.5*np.hypot(a[0]-b[0],a[1]-b[1])+260: 
            c=[a,b]   # salto pequeno entre pedacos soltos
            if np.hypot(a[0]-b[0],a[1]-b[1])>95: avisos.append(f'{n}: salto {a}->{b}')
        cur+=c[1:]
        if cb and [b,cb,v,yv]!=W[-1]: segs.append(cur); cur=[b]
    segs.append(cur); return segs
def trata(n):
    sk,dots=componentes(n,dono.get(n,n) in ('i','j','.',':',';','?','!','period','uni0308','dieresis') or n in ('glyph00149','uni0308')); ys,xs=np.nonzero(sk); S=set((int(x-OX),int(OY-y)) for y,x in zip(ys,xs)); ext,jun=nos(sk); ext=[(int(a),int(b)) for a,b in ext]
    av=[]; out=[]
    ch=dono.get(n)
    if n in dono and (ESP.get(n) or ch) in G:
        for tipo,guia in G[ESP.get(n) or ch]:
            segs=segue(S,ext,guia,av,n); out.append((tipo,[suave(s) for s in segs]))
    elif S:
        # ligacao, acento ou sinal simples: um traco por componente, da esquerda para a direita
        rest=set(S)
        while rest:
            a=next(iter(rest)); vis={a}; pil=[a]
            while pil:
                p=pil.pop()
                for q,_ in vizinhos(p,rest):
                    if q not in vis: vis.add(q); pil.append(q)
            rest-=vis
            if len(vis)<14: continue
            es=[e for e in ext if e in vis] or [min(vis),max(vis)]
            # par de extremos mais distante pelo caminho
            best=None
            for i,p in enumerate(es):
                for q in es[i+1:]:
                    c=caminho(vis,p,q)
                    if c and (best is None or len(c)>len(best)): best=c
            if best is None: continue
            if n in ('comma','semicolon','quotesingle','quotedbl','acutecomb','glyph00146','glyph00141','glyph00151','gravecomb','glyph00145'):
                if best[0][1]<best[-1][1]: best=best[::-1]
            elif best[0][0]>best[-1][0]: best=best[::-1]
            if n in ('glyph00134','glyph00147','circumflex'):
                k=max(range(len(best)),key=lambda i:best[i][1]); out.append(('m',[suave(best[:k+1],3),suave(best[k:],3)]))
            else: out.append(('m',[suave(best,9)]))
    for x,y in dots: out.append(('d',[np.array([[x,y]])]))
    cob=0
    if S and out:
        pts=np.vstack([q for t,ss in out for q in ss]); 
        arr=np.array(sorted(S))[::7]; d=np.min(np.hypot(arr[:,None,0]-pts[None,:,0],arr[:,None,1]-pts[None,:,1]),axis=1); cob=(d<16).mean()
        full=np.array(sorted(S)); far=[]
        for q in pts[::3]:
            dd=np.hypot(full[:,0]-q[0],full[:,1]-q[1]).min(); 
            if dd>17: far.append((int(q[0]),int(q[1]),int(dd)))
        if far: av.append(f'{n} ({ch}): fora do esqueleto {far[:4]} n={len(far)}')
        if cob<0.985: av.append(f'{n} ({ch}): cobertura {cob:.3f}')
    return n,out,av
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(trata,sorted(usados),chunksize=4))
    T={n:o for n,o,_ in R}; pickle.dump((T,dono),open('tracos.pkl','wb'))
    for _,_,a in R:
        for l in a: print(l)
    print(len(T),'glifos; pontos', sum(len(rdp(s,1.0)) for o in T.values() for _,ss in o for s in ss))
