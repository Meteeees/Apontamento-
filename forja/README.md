# Forja: treino, dieta e corretor de IA

App pessoal de academia que roda no navegador do celular e pode ser instalado na tela inicial (PWA).
Funciona sem internet depois da primeira abertura. Nada é enviado para servidor: treinos, dieta e
vídeos ficam só no aparelho.

Endereço: https://meteeees.github.io/Apontamento-/forja/

## O que tem

**Treino**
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

## Privacidade

- Os dados ficam no IndexedDB do navegador. Use **Ajustes → Exportar backup** para guardar uma cópia.
- O vídeo é processado no próprio aparelho. O app bloqueia qualquer envio de dados para fora
  (inclusive a telemetria da biblioteca de visão).

## Créditos

- Detecção de pose: [MediaPipe](https://developers.google.com/mediapipe) (Google), licença Apache 2.0 (`ia/LICENSE-mediapipe.txt`).
- Fonte Archivo, licença SIL Open Font License (`fontes/OFL-Archivo.txt`).
- Valores nutricionais aproximados com base na Tabela TACO (Unicamp) e no USDA FoodData Central.

O corretor de IA dá orientações gerais de técnica e não substitui um profissional de educação física.
