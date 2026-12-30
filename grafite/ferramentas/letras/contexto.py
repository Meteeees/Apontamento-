import itertools, random, json, collections
from forma import shape, glyf, go
min_='abcdefghijklmnopqrstuvwxyzáâãàéêíóôõúüç'
mai='ABCDEFGHIJKLMNOPQRSTUVWXYZÁÂÃÀÉÊÍÓÔÕÚÇ'
dig='0123456789'; pon=' .,;:!?-\'"()'
L=min_+mai+dig+pon
def porletra(t):
    r=collections.defaultdict(list)
    for g,cl,adv,xo,yo in shape(t): r[cl].append((g,adv,xo,yo))
    return [tuple(r[i]) for i in range(len(t))]
# tabela por trinca: (anterior, atual, proxima)
trip={}
for a in '#'+min_+mai+'0 -':
    for b in min_+mai+dig+pon:
        for c in '#'+min_+mai+'0 -.,':
            t=(a if a!='#' else '')+b+(c if c!='#' else '')
            trip[(a,b,c)]=porletra(t)[0 if a=='#' else 1]
print('trincas',len(trip))
# confere com palavras aleatorias e palavras reais
def norm(ch):
    if ch in min_+mai: return ch
    if ch in dig: return '0'
    if ch==' ' : return ' '
    if ch=='-': return '-'
    if ch in '.,': return ch
    return None
random.seed(1); erros=collections.Counter(); tot=0; ex=[]
def testa(w):
    global tot
    R=porletra(w)
    for i,ch in enumerate(w):
        a=norm(w[i-1]) if i else '#'; c=norm(w[i+1]) if i<len(w)-1 else '#'
        if a is None or c is None: continue
        if a in '.,': continue
        tot+=1
        if trip[(a,ch,c)]!=R[i]: erros[ch]+=1; ex.append((w,i,ch,trip[(a,ch,c)],R[i]))
for _ in range(20000):
    testa(''.join(random.choice(min_) for _ in range(random.randint(2,9))))
for _ in range(5000):
    testa(random.choice(mai)+''.join(random.choice(min_) for _ in range(random.randint(1,8))))
print('comparacoes',tot,'erros',sum(erros.values()),erros.most_common(10)); [print(e) for e in ex if e[2]!='i'][:0]; [print(e) for e in ex[:14]]
usados=set(g for v in trip.values() for (g,_,_,_) in v)
print('glifos usados',len(usados))
import pickle; pickle.dump((trip,usados),open('trip.pkl','wb'))
