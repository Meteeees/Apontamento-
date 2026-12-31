# Mirante

PWA de câmera para o Galaxy A26: reconhece a cena, mostra para onde virar, escolhe lente, filme e jeito de captar,
e revela com cara de filme. Roda inteiro no celular: nenhuma foto sai dele, a não ser quando a pessoa compartilha.

- **Olho** (`js/olho-worker.js`, fora da tela): modelos do MediaPipe 1.4.0 acham rosto, corpo, bicho, comida e tipo de lugar;
  `leitura.js` mede luz, horizonte, linhas, simetria, céu e o que ficou cortado na borda; `cena.js` decide a situação.
  As estatísticas de uso que a biblioteca manda para o Google estão bloqueadas no próprio worker.
- **Fotógrafo** (`fotografo.js`, `enquadre.js`): nota de 0 a 100 por regras que dá para ler (ângulo, enquadramento, luz, fundo,
  momento). Um defeito grave derruba a nota. O rosto nunca é julgado por ser claro ou escuro, só pela luz que bate nele.
- **Mira** (`mira.js`): o círculo fica preso a uma direção do mundo e some quando a pessoa chega. Só troca de ponto se outro
  bem melhor insistir. Prédio e interior pedem giro só para os lados, porque parede se fotografa com o celular reto.
- **Captura** (`captura.js`, `camera.js`, `empilhar.js`): foto cheia do sensor. Com gente ou bicho, se alguém piscou ou
  a foto saiu tremida, entra o melhor quadro do vídeo em volta do clique. Pouca luz e contraluz somam 12 quadros alinhados.
  `conferir` compara a foto com o visor e corrige giro, espelho e foto que veio escura.
- **Revelação** (`revelar.js`, `filmes.js`): WebGL2, 25 filmes e a opção "Sem filme", 9 lentes (5 distâncias e 4 de efeito)
  e 10 câmeras. O original fica guardado: dá para trocar de filme e de recorte depois.
- **Ângulos** (`guia.js`): "Achar o ângulo" varre a cena e leva de volta aos três melhores; "Me fotografe" fala com quem segura
  o celular; ideias de foto por situação.
- Instagram: 4:5, 3:4, 9:16 e carrossel já no tamanho que o app usa, com as faixas dos Stories livres.

Dados: IndexedDB `mirante` (fotos), `localStorage` `mr:prefs` (preferências), caches `mr-` (modelos em `mr-ia-1.4.0`, 35 MB,
baixados uma vez). Funciona sem internet depois da primeira abertura e recebe fotos pelo Compartilhar da Galeria.

Limites do navegador: sem RAW, sem controle fino de obturador e ISO, e o modo noturno da Samsung continua melhor em escuridão total
com tripé. Para esses casos, fotografe no app da Samsung e compartilhe a foto com o Mirante para achar o recorte e revelar.

Testes das contas, sem navegador (Node 22 ou mais novo): `node --test mirante/testes/*.mjs`.
A cada mudança, troque `VERSAO` em `sw.js`.

Licenças: MediaPipe e modelos, Apache 2.0 (`ia/LICENSE-mediapipe.txt`); fontes Goldman e Barlow, OFL (`fontes/LICENCA.txt`).
