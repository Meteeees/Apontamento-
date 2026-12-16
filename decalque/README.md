# Decalque

Escolha uma imagem: ela aparece transparente por cima da câmera e você desenha no
papel seguindo as linhas. Funciona como app instalado no celular, no tablet e no
computador, e abre sem internet depois da primeira vez.

**Endereço:** https://meteeees.github.io/Apontamento-/decalque/

## Instalar

- **Android:** abra o endereço no Chrome e toque em **Instalar o app** (no cartão de
  boas-vindas) ou em ⋮ → **Instalar app**.
- **iPhone/iPad:** abra no Safari e toque em Compartilhar → **Adicionar à Tela de Início**.
- **Computador:** no Chrome ou no Edge, clique no ícone de instalar da barra de endereço.

Na primeira abertura o app pede a câmera: toque em **Permitir**. Se a câmera for
negada, o app mostra onde liberar e o botão **Tentar de novo**.

## Por que abrir pelo link, e não pelo arquivo

O navegador só libera a câmera para páginas **https** (ou `localhost`). Aberto como
arquivo baixado ou dentro de outra página, ele bloqueia a câmera. Por isso o app fica
no GitHub Pages.

## Detalhes

- A imagem escolhida fica só no aparelho (IndexedDB), sem ocupar o espaço onde o app
  Justificativas, do mesmo site, guarda as folhas.
- Ao sair do app a câmera desliga (poupa bateria e libera para outros apps) e religa
  sozinha na volta.
- Ao mudar qualquer arquivo, aumente `VERSAO` em `sw.js` para os aparelhos pegarem a
  versão nova (ela entra na abertura seguinte).
- Fonte Rubik: SIL Open Font License 1.1 (`fontes/OFL-Rubik.txt`).
