# Extrapola o eixo de peso ate quase zero de espessura: sobra a linha central da caneta.
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables._c_m_a_p import CmapSubtable
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
import pickle
trip,usados=pickle.load(open('trip.pkl','rb'))
A=TTFont('br100.ttf'); B=TTFont('br400.ttf'); T=0.627
ga,gb=A['glyf'],B['glyf']
for n in A.getGlyphOrder():
    x,y=ga[n],gb[n]
    if x.isComposite():
        for cx,cy in zip(x.components,y.components):
            cx.x=round(cx.x+T*(cx.x-cy.x)); cx.y=round(cx.y+T*(cx.y-cy.y))
    elif x.numberOfContours>0:
        x.coordinates=GlyphCoordinates([(round(p[0]+T*(p[0]-q[0])),round(p[1]+T*(p[1]-q[1]))) for p,q in zip(x.coordinates,y.coordinates)])
        x.removeHinting() if hasattr(x,'removeHinting') else None
order=A.getGlyphOrder()
pua={0xE000+i:n for i,n in enumerate(order)}
st=CmapSubtable.newSubtable(12); st.platformID=3; st.platEncID=10; st.language=0; st.cmap=pua
st4=CmapSubtable.newSubtable(4); st4.platformID=3; st4.platEncID=1; st4.language=0; st4.cmap=pua
A['cmap'].tables=[st4,st]
for t in ('GSUB','GPOS','GDEF','prep','fpgm','cvt ','gasp','hdmx','STAT'): 
    if t in A: del A[t]
for n in order: ga[n].recalcBounds(ga)
A.save('fina.ttf'); pickle.dump({n:c for c,n in pua.items()},open('pua.pkl','wb'))
print('ok',len(order))
