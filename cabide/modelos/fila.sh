#!/bin/bash
# fila.sh script n_paralelo nomes... : roda várias peças ao mesmo tempo, cada uma com seu registro
cd "$(dirname "$0")"; s=$1; j=$2; shift 2; printf '%s\n' "$@" | xargs -P "$j" -I{} sh -c "OMP_NUM_THREADS=2 timeout 1500 ../v/bin/python $s {} $OPS > log/{}.txt 2>&1 || echo FALHOU {}"; for n in "$@"; do echo "$n: $(tail -n 1 log/$n.txt)"; done
