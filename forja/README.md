# Forja: treino, rotina e finanças

App pessoal que roda no navegador do celular, do tablet ou do computador e pode ser instalado na tela inicial (PWA).
Tem três áreas, no topo da tela: **Treino**, **Rotina** e **Finanças**. Funciona sem internet depois da primeira
abertura. Os dados ficam no aparelho; só saem dele se a sincronia for ligada, e aí vão cifrados.

Endereço: https://meteeees.github.io/Apontamento-/forja/

## O que tem

### Treino

**Treinos**
- Registro de séries com carga, repetições e RIR (repetições na reserva), mostrando o que você fez da última vez.
- Progressão dupla: o app sugere quando subir a carga.
- Timer de descanso com aviso, recordes (1RM estimado pela fórmula de Epley) e histórico.
- Séries de aquecimento calculadas e calculadora de anilhas.

**Gerador de treino**
- Monta o treino do dia pelo programa escolhido (ABC, ABCD, ABCDE, Push/Pull/Legs, Superior/Inferior, Corpo inteiro).
- Evita repetir os exercícios das últimas sessões de cada músculo e não junta dois da mesma família no mesmo dia.
- Mapa de recuperação muscular: põe menos volume em músculo ainda cansado.
- Troca de exercício com um toque; exercícios marcados como fixos têm prioridade.

**Biblioteca**
- Mais de 70 exercícios com passo a passo, erros comuns e como corrigir, e respiração de cada um.

**Dieta**
- Calorias, proteína, carboidrato e gordura por refeição, com base de alimentos brasileiros e alimentos próprios.
- Água com copos rápidos, metas calculadas (Mifflin-St Jeor) e cópia do dia anterior.

**Progresso**
- Peso com linha de tendência, previsão para a meta e gasto calórico real estimado pelos seus dados.
- Medidas e % de gordura (método da Marinha americana).
- Frequência, volume por músculo, recordes e evolução de cada exercício.

**Corretor de IA**
- Analisa 15 exercícios (agachamento, terra, stiff, supino, flexão, rosca, desenvolvimento, elevação lateral,
  remada, afundo, elevação pélvica, barra fixa, tríceps na polia, leg press e prancha).
- Ao vivo pela câmera (com voz) ou por vídeo gravado/enviado.
- Conta as repetições, mede os ângulos das articulações e aponta erros por repetição: profundidade,
  joelhos entrando, calcanhar saindo do chão, tronco, amplitude, velocidade da descida e outros.
- Relatório com nota, replay com o esqueleto desenhado e opção de anotar as repetições no treino.
- **A IA errou?** No relatório, toque numa repetição e marque o que aconteceu de verdade. Com essas correções
  a IA ajusta os limites de cada erro só para você (dá para zerar no menu do exercício).
- Melhor resultado: celular parado, de lado (ou de frente, conforme a dica de cada exercício), corpo inteiro na imagem.

### Rotina

- **Hoje**: linha do tempo do dia com blocos de horário, o que é agora e o que vem depois, hábitos, tarefas e o botão
  "Atrasei", que empurra o resto do dia sem mexer no que é fixo.
- **Hábitos**: por dia da semana, por vezes na semana ou a cada tantos dias, com meta em número, corrente e grade de 4 meses.
  Pular um dia combinado não quebra a corrente.
- **Semana**: grade de blocos que dá para arrastar, só na semana ou em todas. Tipos de dia (normal, leve, folga...).
- **Foco**: cronômetro livre ou pomodoro por matéria, com questões feitas e certas.
- **Evolução**: calendário com X, estudo por semana, acertos por matéria, sono e revisão da semana.
- Agenda: exporta os blocos em `.ics` ou abre um por um na agenda do celular.

### Finanças

- **Resumo**: quanto sobra no mês, quanto dá por dia, contas a pagar e o que ficou para trás.
- **Extrato** com busca, repetição, parcelas, transferências e cartão com fatura.
- **Planejar**: contas fixas, limites por categoria, metas e projeção dos próximos meses.
- **Análise**: por categoria, entradas e saídas, regra 50/30/20 e maiores gastos. Exporta em CSV.

### Voz

Fale (ou escreva) do seu jeito e o app faz: "coloca um gasto de 35 reais em alimentação", "paguei a internet", "li 10 páginas",
"começa 50 minutos de foco em português", "quanto sobra neste mês?". Cada ação mostra o que foi feito, com **Desfazer**, e dá para
corrigir falando ("era 45", "muda para mercado").

- **Microfone** na barra de cima, nas três áreas, e o atalho "Falar" ao segurar o ícone do Forja.
- **Opa Forja** (https://meteeees.github.io/Apontamento-/opa-forja/): um segundo ícone que abre já ouvindo. Serve para chamar
  pelo assistente do celular ("Ok Google, abrir Opa Forja") ou pelo botão lateral, nos aparelhos que deixam escolher um app.
  Com `#ouvir` no endereço, abre ouvindo também numa aba do navegador: é assim que o widget da tela inicial (feito no app do Claude)
  o chama. Só vale para quem já aceitou ser ouvido, e um link numa página da internet não consegue ligar o microfone.
- Nenhum link executa comando: só a fala ou o texto da pessoa.

### Mensagens

Mais de 300 frases curtas e sérias, escolhidas pelo momento do dia e pelo que foi feito ou não. Aparecem na tela Hoje,
em tela cheia e em notificação. Com o app fechado, o navegador do Android pode mostrar uma ou duas por dia por conta
própria; para chegarem na hora certa é preciso o serviço descrito abaixo.

### Sincronia

Os mesmos dados em todos os aparelhos, inclusive o cronômetro e o treino em andamento. Para juntar um aparelho, digita-se
nele um código de oito letras que o outro mostra e que vale por 15 minutos.

- Cada aparelho guarda tudo e continua funcionando sem internet. O que mudar vai depois, mesmo com o app fechado se o
  navegador permitir.
- Cada aparelho escreve só na própria vaga do serviço, então um não apaga o que o outro mandou.
- A junção é por campo (`js/fusao.js`): mudar o nome de uma tarefa em um e o horário no outro mantém as duas mudanças. No
  mesmo campo vale a mudança mais recente. O relógio de cada aparelho é acertado pelo do serviço.

## Privacidade

- Os dados ficam no IndexedDB do navegador. Use **Dados e backup** para guardar uma cópia.
- Sincronia: os pacotes saem comprimidos e cifrados (AES-GCM) com uma chave que só os aparelhos têm. O serviço vê tamanhos,
  horários e quantos aparelhos são, mas não o conteúdo.
- Mensagens na hora certa: o serviço guarda o endereço de notificação do aparelho e os horários. Não recebe a frase nem o
  motivo dela: quem escolhe a mensagem é o próprio aparelho.
- Voz: quem transforma a fala em texto é o navegador. No Chrome do Android o som passa pelo Google e precisa de internet. O app
  recebe só o texto, entende no próprio aparelho e não guarda o som. O microfone só liga na tela de voz.
- O vídeo é processado no próprio aparelho. Fora o reconhecimento de voz, que é do navegador, o app só consegue falar com o próprio site e com o serviço das mensagens e da
  sincronia; qualquer outro envio é bloqueado (inclusive a telemetria da biblioteca de visão).

## Para quem mexe no código

- Sem etapa de montagem: são módulos JS servidos como estão.
- **Toda publicação precisa trocar `VERSAO` em `sw.js` e em `../opa-forja/sw.js`, e `FORJA_VERSAO` em `index.html`.** Os service
  workers guardam os arquivos por versão; sem isso, os aparelhos continuam na antiga. Arquivo novo entra também na lista do
  `sw.js`, e na do Opa Forja se ele usar: ele guarda a própria cópia dos módulos.
- Voz: `js/voz.js` entende a frase (só texto), `js/voz-acoes.js` faz (com as mesmas gravações das telas) e `js/telas-voz.js`
  ouve, mostra e responde. O Opa Forja é só uma casca em volta desse painel.
- Não mudar `start_url` do manifesto nem criar um `id`: o app instalado passaria a ser outro.
- Todo dado gravado passa por `js/db.js`, que anota o que mudou para a sincronia. Campos que são de um aparelho só ficam em `regra()`.
- Este repositório é público: nenhum dado pessoal entra aqui. Planos prontos são importados pelo app (link, arquivo ou texto).

### Serviço (`servidor/`)

Funções do Netlify para as mensagens na hora certa e para a sincronia. Sem ele o resto do app funciona igual, e essas duas opções não aparecem.

No ar em https://forja-servico.netlify.app. Para montar outro:

1. Criar um projeto no Netlify com a pasta `forja/servidor` e publicar. Projeto novo pode nascer fechado para quem não é da
   equipe: a produção precisa ficar aberta, porque quem chama é o app.
2. Pôr o endereço em `SERVIDOR`, no `js/servico.js`, e liberar o mesmo endereço em `connect-src`, no `index.html`.
3. Trocar as versões e publicar o app.

As chaves de assinatura das notificações são criadas sozinhas no primeiro uso e ficam no armazém do próprio projeto.

## Créditos

- Detecção de pose: [MediaPipe](https://developers.google.com/mediapipe) (Google), licença Apache 2.0 (`ia/LICENSE-mediapipe.txt`).
- Fonte Archivo, licença SIL Open Font License (`fontes/OFL-Archivo.txt`).
- Valores nutricionais aproximados com base na Tabela TACO (Unicamp) e no USDA FoodData Central.

O corretor de IA dá orientações gerais de técnica e não substitui um profissional de educação física.
