# Tira da fonte variável os dois pesos usados, 100 e 400, em ttf comum.
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
for w in (100, 400):
    f = instantiateVariableFont(TTFont(sys.argv[1]), {'wght': w}); f.flavor = None; f.save(f'br{w}.ttf')
