# Justificativas diárias

Sistema para lançar as justificativas de ponto da obra (falta, folga, atraso,
esquecimento de batida e outras) numa folha igual ao `MODELO_DE_JUSTIFICATIVA.xlsx`,
sem passar do papel para a planilha.

## Como abrir

- **Pelo Claude:** abra o link da página publicada. As folhas ficam salvas na sua
  conta e aparecem no celular e no computador.
- **Direto no navegador:** abra o arquivo `index.html` desta pasta. As folhas ficam
  salvas só naquele navegador; baixe a cópia de segurança de vez em quando
  (aba **Ajustes**).

## Uso no dia a dia

1. A página abre na folha de **hoje**. Use ‹ e › ou o calendário para ir a outro dia,
   por exemplo quando alguém avisa depois.
2. Toque numa linha ou em **+ Adicionar justificativa**.
3. Digite parte do nome, o código ou o número da matrícula e escolha o funcionário.
   O N° e a função entram sozinhos; dá para mudar ali mesmo, e a mudança fica
   lembrada para as próximas vezes.
4. Escolha a data da ocorrência (já vem com a data da folha), a entrada e a saída
   ou **Sem horário**.
5. Toque numa justificativa pronta (FALTA, FOLGA, ATRASO…) ou escreva a sua.
6. **Salvar** fecha a janela; **Salvar e adicionar outra** já abre a próxima linha.

Se o nome não estiver na lista, a busca oferece **Adicionar “NOME” como novo
funcionário**.

Em **Linhas**, os botões − e + mudam a quantidade de linhas da folha (o padrão vem
dos Ajustes). Linhas vazias saem em branco na impressão, como no modelo.

## Imprimir, PDF e Excel

- **Imprimir** abre a impressão em A4 deitado, no mesmo formato do modelo. Dentro do
  Claude, a impressão direta é bloqueada, por isso o botão gera o PDF para você
  abrir e imprimir.
- **Excel** gera a planilha com a mesma formatação do modelo (uma aba por dia).
- Na aba **Histórico**, escolha um período e baixe o Excel ou o PDF de todos os dias.

## Outras abas

- **Histórico:** busca por nome ou justificativa, contagem por tipo e por pessoa, e
  atalho para abrir a folha de qualquer dia.
- **Funcionários:** a lista com 238 pessoas veio do arquivo do app de controle.
  Corrija N° e função, adicione quem falta ou oculte quem saiu da obra. A tabela
  "Função pelo código da matrícula" define a função de todos com o mesmo código
  (SO = Soldador, M = Montador…).
- **Ajustes:** título da folha, nomes das assinaturas, quantidade de linhas, lista de
  justificativas prontas e cópia de segurança (baixar e restaurar).

## Arquivos

| Arquivo | O que tem |
| --- | --- |
| `index.html` | A página e o visual (tela e impressão) |
| `app.js` | O funcionamento: folha, editor, histórico, funcionários, ajustes e onde salvar |
| `exportar.js` | Gera o PDF e o Excel iguais ao modelo, sem bibliotecas externas |
| `modelo-xlsx.js` | Estilos e tema copiados do modelo, usados no Excel |
| `funcionarios.js` | Lista de funcionários (matrícula e nome) e função de cada código |
