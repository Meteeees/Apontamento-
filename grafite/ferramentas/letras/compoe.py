# monta palavras a partir das letras e ligacoes (depois vira JavaScript)
import pickle, numpy as np, sys, collections
T,dono=pickle.load(open('tracos.pkl','rb')); trip,_=pickle.load(open('trip.pkl','rb'))
ACENTOS={'acutecomb','gravecomb','tildecomb','uni0308','glyph00134','glyph00140','glyph00141','glyph00142','glyph00143','glyph00144','glyph00145','glyph00146','glyph00147','glyph00148','glyph00149','glyph00150','glyph00151','glyph00152'}
MIN='abcdefghijklmnopqrstuvwxyzáâãàéêíóôõúüç'; MAI='ABCDEFGHIJKLMNOPQRSTUVWXYZÁÂÃÀÉÊÍÓÔÕÚÇ'
def norm(ch):
    if ch in MIN+MAI: return ch
    if ch.isdigit(): return '0'
    return ch if ch in ' -.,' else '#'
def itens(w,i):
    a=norm(w[i-1]) if i else '#'; c=norm(w[i+1]) if i<len(w)-1 else '#'
    if a in '.,': a='#'
    return trip[(a,w[i],c)]
def rumo(P,i,n=4):
    a,b=P[max(0,i-n)],P[min(len(P)-1,i+n)]; v=b-a; L=np.hypot(*v); return v/L if L else v
def poe(cam,S):
    """acrescenta S; se a direcao vira de volta, marca uma ponta"""
    a=rumo(cam[-1],len(cam[-1])-1); b=rumo(S,0)
    if len(cam[-1])>1 and len(S)>1 and a@b<-.35: cam.append(np.vstack([cam[-1][-1:],S]))
    else: cam[-1]=np.vstack([cam[-1],S])
def liga(cam,tr):
    """cam = caminho aberto (lista de segmentos). junta o traco tr (lista de segmentos)"""
    E=cam[-1][-1]; S=tr[0]; d=np.hypot(*(S-E).T)
    L=np.r_[0,np.cumsum(np.hypot(*np.diff(S,axis=0).T))]; k=int(d.argmin())
    if L[k]>28 and rumo(cam[-1],len(cam[-1])-1)@rumo(S,k)<0:   # sobe pela propria letra ate o inicio e volta
        poe(cam,S[:k+1][::-1]); cam.extend(s.copy() for s in tr)
    else:
        poe(cam,S[k:] if len(S)-k>1 else S); cam.extend(s.copy() for s in tr[1:])
def compoe(w):
    x=0; cams=[]; aberto=None; tarde=[]; letras=[]
    for i,ch in enumerate(w):
        it=itens(w,i); lig=False; x0=x
        for k,(n,adv,xo,yo) in enumerate(it):
            off=np.array([x+xo if k==0 else x+xo,yo],float)
            trs=[(t,[s+off for s in ss]) for t,ss in T[n]]
            if k==0:
                pr=[ss for t,ss in trs if t=='m']; tt=[(t,ss) for t,ss in trs if t!='m']
                for j,ss in enumerate(pr):
                    if j==0 and aberto is not None: liga(aberto,ss)
                    else:
                        aberto=[s.copy() for s in ss]; cams.append(aberto)
                if ch in MAI or ch.isdigit(): cams.extend([s for s in ss] for t,ss in tt); 
                else: tarde+=tt
            elif n in ACENTOS or n.endswith('comb'): tarde+=trs
            else:
                for t,ss in trs: liga(aberto,ss); lig=True
            x+=adv
        if not lig: aberto=None
        letras.append((ch,x0,x))
    if ch and tarde: cams.extend(ss for t,ss in tarde)
    return cams,x,letras
if __name__=='__main__':
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    ws=sys.argv[2:]; fig,axs=plt.subplots((len(ws)+1)//2,2,figsize=(26,4.0*((len(ws)+1)//2))); axs=np.array(axs).ravel()
    for a in axs: a.axis('off')
    for ax,w in zip(axs,ws):
        cams,x,_=compoe(w)
        for j,c in enumerate(cams):
            P=np.vstack(c); 
            if len(P)==1: ax.plot(*P[0],'ko',ms=4); continue
            ax.scatter(P[:,0],P[:,1],c=np.linspace(0,1,len(P)),cmap='turbo',s=4); ax.annotate(str(j+1),P[0],fontsize=9)
            for s in c[:-1]: ax.plot(*s[-1],'m^',ms=4)
        for y in (0,500): ax.axhline(y,color='#ccc',lw=.5)
        ax.set_aspect('equal'); ax.set_title(w,fontsize=9)
    plt.tight_layout(); plt.savefig(sys.argv[1],dpi=55)
