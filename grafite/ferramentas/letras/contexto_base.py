import collections
from forma import shape
MIN2='abcdefghijklmnopqrstuvwxyzáâãàéêíóôõúüç'; MAI2=''
def porletra(t):
    r=collections.defaultdict(list)
    for g,cl,adv,xo,yo in shape(t): r[cl].append((g,adv,xo,yo))
    return [tuple(r[i]) for i in range(len(t))]
