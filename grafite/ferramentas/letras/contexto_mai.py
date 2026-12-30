from forma import shape
from contexto_base import porletra, MIN2, MAI2
corr={}
for b in 'PVWFT':
    for c in MIN2:
        for a in ('#',' ','-'):
            t=(a if a!='#' else '')+b+c+'a'
            corr[(a,b,c)]=porletra(t)[0 if a=='#' else 1]
