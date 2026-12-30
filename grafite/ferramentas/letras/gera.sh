#!/bin/sh
# Refaz letras.js a partir da fonte variável Playwrite BR (licença OFL).
# uso: sh gera.sh playwrite-br-latin-wght-normal.woff2   (arquivo do pacote npm @fontsource-variable/playwrite-br)
# python com fonttools, brotli, uharfbuzz, numpy, scipy, scikit-image e pillow
set -e
FONTE=$(realpath "$1"); AQUI=$(cd "$(dirname "$0")" && pwd); OBRA=$(mktemp -d)
cp "$AQUI"/*.py "$OBRA"; cd "$OBRA"
python3 pesos.py "$FONTE"   # br100.ttf e br400.ttf
python3 sem_ij.py           # tira a ligadura ij, que não existe em português
python3 contexto.py         # descobre as formas que cada letra toma ao lado das outras
python3 fina.py             # fonte bem fina, para achar o meio do traço
python3 extrai.py           # esqueleto e ordem dos traços
python3 exporta.py          # letras.js
echo "pronto: $OBRA/letras.js"
