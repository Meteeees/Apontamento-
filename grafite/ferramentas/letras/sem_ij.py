# tira a ligadura "ij" (holandesa) para o i e o j ficarem como letras normais
from fontTools.ttLib import TTFont
for w in (100,400):
    f=TTFont(f'br{w}.ttf'); g=f['GSUB'].table
    for i,l in enumerate(g.LookupList.Lookup):
        if l.LookupType==4 and w==100:
            for st in l.SubTable: print(i,{k:[(x.Component,x.LigGlyph) for x in v] for k,v in st.ligatures.items()})
    for fr in g.FeatureList.FeatureRecord:
        fr.Feature.LookupListIndex=[k for k in fr.Feature.LookupListIndex if g.LookupList.Lookup[k].LookupType!=4]
        fr.Feature.LookupCount=len(fr.Feature.LookupListIndex)
    f.save(f'br{w}.ttf')
