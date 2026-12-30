import uharfbuzz as hb, sys
from fontTools.ttLib import TTFont
blob=hb.Blob.from_file_path('br100.ttf'); face=hb.Face(blob); font=hb.Font(face)
tt=TTFont('br100.ttf'); go=tt.getGlyphOrder(); glyf=tt['glyf']
def shape(t):
    b=hb.Buffer(); b.add_str(t); b.guess_segment_properties(); hb.shape(font,b,{"calt":True,"kern":True,"liga":True})
    return [(go[i.codepoint],i.cluster,p.x_advance,p.x_offset,p.y_offset) for i,p in zip(b.glyph_infos,b.glyph_positions)]
if __name__=='__main__':
    for w in sys.argv[1:]:
        print(w)
        for g in shape(w): 
            gl=glyf[g[0]]
            comp=[(c.glyphName,c.x,c.y) for c in gl.components] if gl.isComposite() else gl.numberOfContours
            print('   ',g,comp)
