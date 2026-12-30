# Esqueleto (linha central) de cada glifo em coordenadas da fonte
import pickle, numpy as np
from PIL import Image, ImageDraw, ImageFont
from skimage.morphology import skeletonize
from scipy import ndimage as ndi
OX,OY=500,1400   # origem (linha de base) dentro do bitmap
W,H=2600,2300
pua=pickle.load(open('pua.pkl','rb'))
_f=None
def fonte():
    global _f
    if _f is None: _f=ImageFont.truetype('fina.ttf',1000,layout_engine=ImageFont.Layout.BASIC)
    return _f
def bitmap(n,sw=3):
    im=Image.new('L',(W,H),0); ImageDraw.Draw(im).text((OX,OY),chr(pua[n]),font=fonte(),fill=255,anchor='ls',stroke_width=sw)
    return np.array(im)>127
def componentes(n,com_pontos=True):
    """devolve (esqueleto sem os pontos, lista de pontos (cx,cy))"""
    b=bitmap(n); lab,k=ndi.label(b,structure=np.ones((3,3))); pts=[]; keep=b.copy()
    for i,sl in enumerate(ndi.find_objects(lab),1):
        h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
        area=(lab[sl]==i).sum()
        if com_pontos and h<105 and w<105 and area>0.45*h*w and h>30 and w>30:
            cy,cx=ndi.center_of_mass(lab==i); pts.append((cx-OX,OY-cy)); keep[lab==i]=False
    return skeletonize(keep),pts
def nos(sk):
    ys,xs=np.nonzero(sk); K=ndi.convolve(sk.astype(int),np.ones((3,3)),mode='constant')-1
    ext=[(x-OX,OY-y) for y,x in zip(ys,xs) if K[y,x]==1]
    jm=sk&(K>=3); lab,k=ndi.label(jm,structure=np.ones((3,3)))
    jun=[(round(c[1]-OX),round(OY-c[0])) for c in ndi.center_of_mass(jm,lab,range(1,k+1))] if k else []
    return ext,jun
