# Grafite

Treino de letra cursiva para tablet com caneta, feito para o Galaxy Tab S10 Lite com S Pen. É uma página comum: sem instalação de pacotes e sem etapa de montagem.

Para abrir no computador, rode `python3 -m http.server` nesta pasta e abra `http://localhost:8000` (o navegador precisa de WebGL 2).

| Arquivo | O que faz |
| --- | --- |
| `lapis.js` | Motor do lápis: papel com relevo, grafite, borracha e ponta que gasta |
| `folha.js` | Recebe a caneta (força, inclinação, pontos intermediários) e guarda os traços |
| `preve.js` | Adianta o traço alguns milissegundos para esconder o atraso da tela |
| `som.js` | Chiado do lápis e notas, sintetizados na hora |
| `letras.js`, `modelo.js` | Traços das letras, na ordem certa, e a montagem de palavras |
| `mao.js` | Mão simulada, usada nas demonstrações e nos testes |
| `avalia.js` | Compara a escrita com o modelo: nota por letra e dicas |
| `treino.js`, `jogos.js` | Exercícios e jogos |
| `telas.js`, `boneco.js`, `app.js` | Páginas, animações, navegação e registro |
| `dados.js` | Progresso no navegador e, dentro do Claude, na conta da pessoa |
| `conteudo.js` | Letras, palavras, frases e melodias |
| `sw.js` | Abre sem internet. Mude `VERSAO` a cada publicação |

Testes: `node --test testes/avalia.test.mjs testes/conteudo.test.mjs`, e `node testes/caneta.mjs 1408 880` para um treino inteiro com caneta simulada (precisa do Playwright, leva pouco mais de um minuto).

`ferramentas/letras/gera.sh` refaz `letras.js` a partir da fonte Playwrite BR. As licenças estão em `licencas.txt`.
