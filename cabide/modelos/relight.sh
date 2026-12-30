#!/bin/bash
# relight.sh: refaz detalhes, luz e arquivos de todas as peças a partir da simulação guardada
cd "$(dirname "$0")"; printf '%s\n' "pecas_cima.py camiseta" "pecas_cima.py camisetajusta" "pecas_cima.py camisetaover" "pecas_cima.py camisetalonga" "pecas_cima.py regata" "pecas_cima.py polo" "pecas_cima.py camisa" "pecas_cima.py camisacurta" "pecas_cima.py sueter" \
 "pecas_baixo.py jeans" "pecas_baixo.py jeanslargo" "pecas_baixo.py calca" "pecas_baixo.py social" "pecas_baixo.py calcalarga" "pecas_baixo.py bermuda" "pecas_baixo.py short" "pecas_baixo.py jogger" \
 "camadas.py moletom" "camadas.py jaqueta" "camadas.py jaquetajeans" "camadas.py blazer" "camadas.py vestido" "camadas.py saia" \
 "pecas_pe.py tenis" "pecas_pe.py corrida" "pecas_pe.py sapato" "pecas_pe.py bota" "pecas_pe.py chinelo" \
 "acess.py bone" "acess.py cinto" "acess.py relogio" "acess.py oculos" "acess.py mochila" "acess.py corrente" "acess.py bolsa" "acess.py pulseira" "vitrine.py manequim" "vitrine.py manequimf" | xargs -P "${1:-3}" -L 1 sh -c 'OMP_NUM_THREADS=2 timeout 600 ../v/bin/python "$0" "$1" > log/$1.txt 2>&1 && echo "$(tail -n 1 log/$1.txt)" || echo "FALHOU $1"'
