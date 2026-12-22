/*
 * Mensagens: as frases que cobram o caminho e a escolha de qual mostrar em cada momento.
 * Este arquivo roda nas telas (import) e no service worker (importScripts), por isso não tem import nem export:
 * tudo sai em globalThis.FORJA_MSG.
 *
 * Cada frase é "título|texto". Entre chaves entram dados do aparelho, e a frase só é usada quando o dado existe:
 * {norte} o que a pessoa quer, sempre um verbo ("passar no concurso") · {bloco} {hora} {min} do bloco · {falta} o que
 * não foi feito hoje · {corrente} {sem} {fora} dias · {acordar} hora de levantar · {prova} {dias} · {semdata} sem data marcada
 */
(() => {
  const BANCO = {
    rumo: [
      'Você já se perdeu?|O plano está onde você deixou. Quem saiu do lugar foi você.',
      'Está no caminho ou só enchendo o dia?|Dá para cansar até a noite sem andar um metro.',
      'Tu lembra por que começou?|Se precisou pensar, faz tempo que não olha para isso.',
      'Isso que você está fazendo leva aonde?|Se a resposta é lugar nenhum, levante.',
      'Ninguém vem.|Sem resgate, sem sorte, sem hora certa. É você e o que falta fazer hoje.',
      'Você disse que queria {norte}.|Dizer foi a parte fácil.',
      '{norte}.|Leia de novo. Agora olhe o que você fez hoje.',
      'Ainda quer {norte}?|Então a próxima hora já tem dono.',
      'Quem quer {norte} estaria fazendo o quê agora?|Compare com a tua resposta.',
      'Se alguém filmasse o teu dia|Daria para adivinhar o que você diz que quer?',
      'Você está mais perto do que ontem?|Sim ou não. Sem explicação.',
      'O mapa está pronto.|Falta andar.',
      'Continua?|Todo dia faz só essa pergunta.',
      'Largar o plano não faz barulho.|Parece um dia comum em que você deixou para depois.',
      'A vida que você não quer não exige esforço.|Ela vem sem chamar. A outra, não.',
      'Você já sabe o que fazer.|Faz tempo que sabe.',
      'Olhe os teus últimos sete dias.|Repita isso por um ano. É lá que você vai parar.',
      'Foi para isso que você acordou?|Responda olhando para o que está na tua mão.',
      'Ainda é isso que você quer?|Se é, prove na próxima hora.',
      'Quem não sabe o caminho se perde.|Você sabe. Então o nome é outro.',
      'Você prometeu no escuro, sem ninguém ver.|É essa promessa que eu estou cobrando.',
      'Daqui a um ano, o que você vai contar?|A história de hoje já faz parte.',
      'Todo desvio começa pequeno.|Cinco minutos aqui, um dia ali. Depois ninguém acha a volta.',
      'Você não esqueceu.|Está evitando.',
      'Quanto do teu dia foi teu?|E quanto foi da tela, dos outros e do acaso?',
      'Tem gente no mesmo ponto que você.|Uma parte vai continuar hoje. A outra vai ler isto e deitar.',
      'E se hoje fosse a prova de quem você é?|Você passaria?',
      'O que você está adiando agora?|A primeira coisa que veio na cabeça é a resposta.',
      'Você conhece o caminho de volta.|Pare de fingir que não.',
      'Um dia vão perguntar o que você fez com a tua chance.|Comece a resposta agora.',
      'Qual foi a última coisa difícil que você fez?|Se foi ontem, hoje está em branco.',
      'O teu plano tem testemunha.|É você, toda noite, antes de dormir.',
      'Querer, todo mundo quer.|Olhe em volta e conte quantos estão fazendo.',
      'Isso te aproxima ou te afasta?|Não existe terceira opção.',
      'Você parou de acreditar ou só parou?|São problemas diferentes. O segundo se resolve hoje.',
      'O destino é o mesmo de ontem.|E os teus passos de hoje, quais foram?',
      'Ninguém vai notar se você largar o plano.|É por isso que é tão fácil.',
      'Quem você seria se tivesse cumprido tudo que prometeu?|Ainda dá para conhecer essa pessoa.',
      'O caminho está vazio.|É assim para todo mundo que continua nele.',
      'Você mudou de ideia ou mudou de assunto?|Só uma dessas é uma decisão.'
    ],
    foco: [
      'Tu tá mantendo o foco ou tá se distraindo?|Responda a verdade. Ninguém mais está vendo.',
      'Largue o celular.|Depois de ler isto. Agora.',
      'Quantas vezes você abriu o celular sem motivo hoje?|Cada uma levou um pedaço do que você diz que quer.',
      'Rolar a tela é dormir de olho aberto.|Acorde.',
      'Alguém lucrou com a tua última hora.|E não foi você.',
      'O que você estava fazendo antes de se distrair?|Volte para lá.',
      'A distração não pede licença.|Não peça licença para fechar.',
      'Você está assistindo à vida dos outros.|E a tua, quem está vivendo?',
      'Só mais cinco minutos.|Foi com essa frase que anos inteiros sumiram.',
      'Feche.|Você sabe o quê.',
      'O celular chamou e você foi.|Quem manda em quem?',
      'Isso não é descanso.|É anestesia. Quando passa, tudo ainda está lá.',
      'O que te distrai foi desenhado para isso.|Tem gente paga para segurar você aí.',
      'Olhe o tempo de uso do teu celular.|Depois repita que faltou tempo.',
      'Uma aba a mais, uma página a menos.|Feche.',
      'Parou para quê?|Se não sabe responder, foi fuga.',
      'Cinco minutos sem tela.|Consegue, ou já perdeu isso também?',
      'Você nunca se distrai do que não importa.|Repare do que está fugindo agora.',
      'Do que você está fugindo?|Dê o nome. Depois encare.',
      'Amanhã você não vai lembrar de nada disso.|Nem do que viu, nem de por que parou.',
      'Você usa o celular ou ele usa você?|Olhe as horas e responda.',
      'A concentração morre aos poucos.|Um dia você percebe que não termina mais uma página.',
      'O mundo quer um minuto teu.|Ele nunca pega só um.',
      'Quem está no controle agora?|O dedo que rola a tela ou você?',
      'Você abriu isso para quê?|Se esqueceu, está respondido.',
      'Nenhuma novidade aí muda a tua vida.|O que muda está parado, esperando.',
      'A tua atenção é a única coisa que é só tua.|E você está dando de graça.',
      'Volte.|Antes de terminar esta frase.',
      'Uma hora de tela por dia são quinze dias por ano.|Duas são um mês. Faça a tua conta.',
      'Se a tua atenção tivesse preço|Você deixaria levarem assim?',
      'Você olha para a tela, o relógio olha para você.|Ele não pisca.',
      'Desligue o barulho.|O que sobrar no silêncio é o que você está evitando.',
      'Quem te distrai não vai dividir a conta com você.|Nem o arrependimento.',
      'Isso aí não pode esperar?|Pode. Sempre pôde.',
      'Está fazendo ou está se preparando para fazer?|Preparar demais também é fugir.'
    ],
    tempo: [
      'Um dia vai ser o último.|Você não vai saber qual. Use este.',
      'Hoje não tem segunda via.|O que não couber nele, não coube.',
      'Cada noite é um dia a menos.|Este foi gasto em quê?',
      'O tempo não está contra você.|Ele nem sabe que você existe. Só passa.',
      'Você não tem a vida toda.|Tem o que sobrou dela.',
      'Quantos domingos ainda?|Menos do que parece.',
      'O relógio não espera a vontade chegar.|Nunca esperou ninguém.',
      'Você vai morrer um dia.|Hoje não. Então use hoje.',
      'O arrependimento chega quando o prazo acaba.|Sempre depois, nunca antes.',
      'Os anos não avisam quando passam.|Só cobram no final.',
      'Ontem já levou a parte dele.|Hoje está levando a de agora.',
      'Você já adiou isso quantas vezes?|Um dia o depois vira nunca, e ninguém avisa a data.',
      'Daqui a dez anos você vai querer esta hora de volta.|Ela está na tua mão.',
      'Amanhã custa mais caro.|Sempre custou.',
      'A areia cai do mesmo jeito.|Com você olhando ou não.',
      'Muita gente queria ter mais um dia.|Você tem. Está fazendo o quê com ele?',
      'O que você adia não fica parado.|Cresce no escuro.',
      'Quem você vai ser está sendo decidido agora.|Nesta hora, com este gesto.',
      'Você já viveu este dia antes.|Igual, com a mesma desculpa. Mude o final.',
      'O calendário não aceita devolução.|Nem de ontem, nem de agora.',
      'A última vez de quase tudo passa sem aviso.|Faça esta valer.',
      'Tem uma versão tua que talvez nunca exista.|Ela depende do que você faz hoje.',
      'O teu tempo está sendo gasto agora.|Por quem?',
      'Ninguém encontra tempo.|Ele é tirado de alguma coisa. Tire da que não importa.',
      'Para onde foi o mês passado?|Este está indo para o mesmo lugar.',
      'O fim não manda convite.|Faça hoje o que não pode ficar por fazer.',
      'Tudo isso vai virar passado.|O que você quer encontrar quando olhar para trás?'
    ],
    regra: [
      'Vontade é visita.|Disciplina mora aqui.',
      'Faça sem vontade.|Ela nunca assinou contrato.',
      'Você não precisa querer.|Precisa começar.',
      'O combinado foi com você.|Quebrar em silêncio também é quebrar.',
      'Ninguém está olhando.|É agora que conta.',
      'A dor de fazer passa hoje.|A de não ter feito fica.',
      'Acabou a motivação?|Ótimo. Daqui para a frente é que separa.',
      'Faça o mínimo, mas faça.|É o zero que destrói.',
      'Não espere se sentir bem para começar.|Comece, e depois veja como se sente.',
      'Regra que só vale em dia bom não é regra.|Hoje é o teste.',
      'Quem negocia com a preguiça perde.|Ela tem mais prática.',
      'Já está decidido.|Não reabra a discussão.',
      'Uma página. Uma questão. Uma série.|Comece por uma e não pense na próxima.',
      'O corpo reclama, a cabeça inventa.|O horário não muda.',
      'A porta de saída fica sempre aberta.|Quem fica, decide ficar todo dia.',
      'Ninguém aplaude repetição.|E só ela constrói.',
      'Daqui a pouco você vai dizer que não deu tempo.|Ainda dá. Estou avisando agora.',
      'Onde o caminho fácil te deixou da última vez?|Lembre antes de pegar ele de novo.',
      'Comece feio.|Perfeito é o nome educado da desistência.',
      'Dias assim decidem.|Nos outros, você só acompanha.',
      'É cansaço ou é medo?|O medo some no primeiro minuto de trabalho.',
      'A desculpa é boa.|E continua sendo uma desculpa.',
      'Você confia na tua própria palavra?|Cada promessa quebrada responde um pouco.',
      'Mais uma vez.|Quem chegou só fez isso.',
      'Escolha a tua dor.|A da disciplina pesa. A do arrependimento não descansa.',
      'Faça do jeito que combinou.|Do jeito que der, você já conhece.',
      'Sem plateia, sem música, sem hora mágica.|Só a próxima tarefa.',
      'Não te falta informação.|Falta sentar e fazer.',
      'Você aguenta.|Já aguentou pior por menos.',
      'Hoje ninguém vai te cobrar.|Só isto aqui. E você.',
      'O fácil está sempre livre.|Pergunte por quê.'
    ],
    manha: [
      'Levante.|A cama nunca entregou nada a ninguém.',
      'Está escuro lá fora.|Melhor. Tem menos gente no caminho.',
      'O dia começou sem te esperar.|Alcance.',
      'O pé no chão.|É a primeira decisão. As outras vêm atrás.',
      'Mais dez minutos não descansam ninguém.|Só ensinam a ceder.',
      'Ontem acabou.|O que você fez ou deixou de fazer não paga nada hoje.',
      'Quem manda hoje, você ou a cama?|Decida em pé.',
      'O mundo ainda dorme.|Essa vantagem dura pouco.',
      'Acordar cedo não faz ninguém especial.|O que você faz com isso, talvez.',
      'Hoje também vai ser difícil.|Fácil não estava no combinado.',
      'Roupa, água, porta.|Sem pensar. É pensando que se perde.',
      'Foi você quem pediu essa cobrança.|Então de pé.',
      'Este dia acaba hoje à noite.|Com ou sem o que você prometeu.',
      'Frio, sono, escuro.|Nada disso estava no plano como motivo para parar.',
      'Já levantou?|Se está lendo isto na cama, a resposta é não.',
      'Por que você acordou?|Se foi só pelo alarme, lembre de novo.',
      'Mais um dia te foi dado.|Não estava garantido.',
      'Ninguém vai te ver agora.|É disso que o resto é feito.',
      'Quem quer {norte} já está de pé.|E você?',
      'O primeiro pensamento do dia é teu.|Não entregue para uma tela.',
      'O que hoje precisa ter quando acabar?|Responda antes de sair da cama. Depois vá buscar.'
    ],
    estudo: [
      'A vaga não sabe o teu nome.|Faça ela saber.',
      'Alguém está resolvendo agora a questão que você pulou.|Vocês vão sentar na mesma sala.',
      'Estudou ou só abriu o material?|A prova sabe a diferença.',
      'A prova não pergunta como foi o teu dia.|Só pergunta o que você sabe.',
      'Errar hoje é de graça.|Na prova, custa a vaga.',
      'A questão que você evita é a que vai cair.|Vá nela primeiro.',
      'A página que você pulou, alguém leu.|Duas vezes.',
      'Faltou tempo ou faltou prioridade?|Olhe a tua última hora antes de responder.',
      'Hoje tem {bloco}, às {hora}.|É um compromisso. Trate como um.',
      '{bloco}, {hora}.|Cadeira, questão, silêncio. Nessa ordem.',
      '{bloco} às {hora}.|Qual vai ser a desculpa dessa vez?',
      'Reler o que você já sabe é conforto.|Abra o que te derruba.',
      'Um erro anotado vale mais que uma hora bonita.|Anote onde dói.',
      'Quem estuda quando dá, passa quando der.|Ou seja, nunca.',
      'Você estuda para passar ou para dizer que estuda?|O resultado mostra.',
      'Matéria atrasada não some.|Ela espera o teu pior dia para aparecer.',
      'O caderno aberto não estuda por você.|Olhe para ele ou feche de vez.',
      'Quantas questões hoje?|O número é a resposta. O resto é história.',
      'Ler não é lembrar.|Feche o material e diga em voz alta o que ficou.',
      'A tua vaga tem mais de um dono possível.|Qual deles está estudando agora?'
    ],
    treino: [
      'O ferro não mente.|Ou você levantou, ou não.',
      'A barra não quer saber do teu dia.|Vá do mesmo jeito.',
      'Treino marcado é dívida.|Hoje vence.',
      'Força não se guarda.|Quem para, devolve.',
      'Ninguém se arrepende de ter ido.|Você já sabe disso. Vá.',
      'Faltar uma vez acontece.|Faltar duas é o começo do fim.',
      'Vá sem vontade.|Quem volta de lá é outra pessoa.',
      '{bloco} às {hora}.|Roupa no corpo. Depois você discute.',
      'A fraqueza também treina.|Cada falta é uma série para ela.',
      'O ferro pesa igual para todo mundo.|Só não pesa para quem não foi.',
      'Você vai lembrar deste treino ou do dia em que não foi?|Escolha agora.'
    ],
    dinheiro: [
      'Precisa disso ou quer preencher alguma coisa?|Espere um dia antes de comprar.',
      'O dinheiro que some tem nome.|Abra o extrato e leia.',
      'Parcela é o teu amanhã pagando o teu hoje.|Pergunte se ele concorda.',
      'Quem não olha o próprio dinheiro trabalha para os outros.|Olhe.',
      'Pequeno todo dia é grande no fim do mês.|Some.',
      'Quantas horas de trabalho isso custa?|Faça a conta antes de passar o cartão.',
      'Anotou o que gastou hoje?|O que você não anota, esconde de si.',
      'Cada compra à toa empurra o teu plano para longe.|Valeu?',
      'O prazer da compra acaba em casa.|A fatura, não.',
      'Dinheiro guardado é liberdade que ninguém vê.|Quanto você guardou este mês?'
    ],
    // ---------- só em certos momentos ----------
    meio: [
      'Metade do dia já foi.|O que tem para mostrar?',
      'Meio-dia.|Ainda dá para virar. Daqui a pouco não dá.',
      'Pare um minuto.|O que você já fez hoje para {norte}?',
      'É à tarde que os planos morrem.|Não enterre o teu hoje.',
      'O dia já escolheu um lado.|Você ainda pode puxar de volta.'
    ],
    noite: [
      'O dia está acabando.|Ainda falta: {falta}.',
      'O X de hoje ainda está vazio.|Falta: {falta}.',
      'Você ainda pode salvar este dia.|Por pouco tempo.',
      'Vai dormir devendo?|Falta: {falta}.',
      'Se o dia acabasse aqui, valeu?|Se não, ainda tem o que fazer.',
      'O que você vai dizer ao espelho hoje?|Ainda dá para mudar a frase.',
      'Faça o pouco que falta.|É esse pouco que separa um dia do outro.',
      'Últimas horas.|Sem drama, sem tela. Só o que falta.',
      'Hoje você se aproximou ou se afastou?|Responda antes de apagar a luz.',
      'Esta noite fecha a conta de hoje.|Confira antes de assinar.'
    ],
    dormir: [
      'Largue o celular.|O que ele te dá agora, cobra amanhã em sono.',
      'Cama.|Amanhã às {acordar} não tem negociação.',
      'O dia de amanhã se perde agora, com a tela acesa.|Apague.',
      'Dormir também é disciplina.|A mais silenciosa. Vá.',
      'Nada de bom chega depois desta hora.|Só mais tela e menos sono.',
      'Roupa separada? Material pronto?|Então acabou. Apague a luz.',
      'Quem rouba do sono paga com foco.|E o juro é alto.',
      'O dia terminou.|O que faltou, faltou. Durma e volte.',
      'Sem tela na cama.|Regra simples. Quase ninguém cumpre.',
      'Apague a luz.|O escuro também trabalha para você.',
      'Amanhã às {acordar} você vai agradecer ou reclamar.|Depende do que fizer agora.'
    ],
    queda: [
      'Ontem você caiu.|Cair leva um dia. Ficar no chão é escolha de todo dia.',
      'Um dia sem X é tropeço.|Dois já é direção.',
      'Ontem ficou em branco.|Hoje você decide se vira costume.',
      'Não tente compensar ontem.|Só não repita.',
      'A corrente está por um fio.|O fio é hoje.',
      'É aqui que a maioria some.|No dia seguinte ao erro.',
      'Falhar dois dias seguidos é o que mata o plano.|Falta um.',
      'Sem culpa e sem discurso.|Faça o primeiro item da lista.',
      'Ontem está enterrado.|Não cave. Faça o de hoje.',
      'Você escorregou.|Levante antes de se acostumar com o chão.',
      'O erro de ontem foi um dia.|Repetir hoje faz dele um hábito.'
    ],
    sumiu: [
      '{sem} dias sem X.|Não precisa de coragem para voltar. Precisa de dez minutos.',
      'Faz {sem} dias.|O caminho ainda está lá. Ele não guarda rancor.',
      '{sem} dias longe.|Quanto mais você espera, mais estranho fica voltar. Volte estranho mesmo.',
      'Foi aqui que você parou, há {sem} dias.|O próximo passo continua do mesmo tamanho.',
      'Você disse que dessa vez seria diferente.|Já são {sem} dias. Ainda dá para ser verdade.'
    ],
    ausente: [
      'Você não abriu o plano hoje.|O dia foi teu ou foi dos outros?',
      'Nenhum sinal teu hoje.|O X continua vazio.',
      'Faz {fora} dias que você não aparece.|O plano continua aqui. E você?',
      'O silêncio também é uma resposta.|{fora} dias sem abrir o plano.',
      'Você se perdeu ou largou?|Se só se perdeu, é só voltar.'
    ],
    corrente: [
      '{corrente} dias seguidos.|Leva tudo isso para construir e um só para quebrar.',
      '{corrente} dias.|Não se orgulhe. Repita.',
      'A corrente tem {corrente} elos.|O de hoje ainda não existe.',
      'Quebrar agora custa {corrente} dias.|Vale?',
      '{corrente} dias no calendário.|Ninguém te deu nenhum.',
      'Você já provou {corrente} vezes que consegue.|Hoje é só mais uma.'
    ],
    cumprido: [
      'Dia cumprido.|Amanhã ele não vale mais. Descanse e repita.',
      'Feito.|Sem aplauso. É assim que se chega.',
      'Hoje você foi quem disse que seria.|Guarde isso para um dia ruim.',
      'Mais um.|O silêncio depois do dever feito é o prêmio. Aproveite.',
      'Você venceu hoje.|Só hoje. Amanhã tem outro.',
      'O X de hoje é teu.|Ninguém tira. Mas ele não cobre amanhã.'
    ],
    prova: [
      'Faltam {dias} dias para a prova.|Todos vão passar, com ou sem estudo.',
      '{dias} dias.|Parece muito. Foi assim que os outros perderam.',
      '{prova}: faltam {dias} dias.|Cada um deles vai te perguntar a mesma coisa.',
      'Quando a prova chegar, acabou o tempo de se preparar.|Esse tempo é agora.',
      'A data da prova ainda não saiu.{semdata}|Quando sair, vai ser tarde para começar.'
    ],
    domingo: [
      'A semana acabou.|O que ela diz sobre você?',
      'Dois minutos de verdade.|O que funcionou, o que travou, o que muda.',
      'Quem não olha para trás repete.|Faça a revisão da semana.',
      'Conte os X da semana.|Não explique. Só conte.',
      'Se toda semana fosse igual a esta, onde você chegaria?|Responda antes que a próxima comece.'
    ],
    // ---------- cobrança de um bloco que começou ----------
    cobra: [
      '{bloco} começou às {hora}.|Cadê você?',
      'Era para você estar em {bloco}.|São {min} minutos de atraso. Por enquanto.',
      '{min} minutos de presente para a distração.|{bloco} continua esperando.',
      'Começou sem você.|{bloco}, {hora}. Ainda dá para entrar.',
      'O que foi mais importante que {bloco}?|Diga em voz alta e veja se convence.',
      'Você marcou {bloco} às {hora}.|Foi você. Ninguém obrigou.',
      'Já inventou a desculpa ou ainda dá tempo?|{bloco} começou às {hora}.',
      '{bloco} está correndo sem você.|Entre agora, do jeito que der.',
      'É assim que se perde um ano.|Um horário de cada vez. O de agora é {bloco}.',
      'Nenhum sinal teu desde as {hora}.|{bloco} não se faz de intenção.',
      'Você sumiu.|{bloco} era às {hora}. Volte antes que vire costume.',
      'Fugindo de {bloco}?|Amanhã vai estar no mesmo lugar, mais pesado.'
    ],
    cobraE: [
      'A cadeira está vazia.|{bloco} começou faz {min} minutos.',
      'Sente e faça dez minutos de {bloco}.|Depois decida se para.',
      'Quem vai sentar na tua cadeira no dia da prova?|{bloco} começou às {hora}.'
    ],
    cobraT: [
      'A barra está parada.|{bloco} começou faz {min} minutos.',
      '{bloco} era às {hora}.|Vista a roupa. O resto vem depois.'
    ],
    firme: [
      'Continue.|Não responda, não abra, não pare.',
      'É isto.|Volte para o que você estava fazendo.',
      'Você está onde disse que estaria.|Fique.',
      'Ninguém viu. Conta do mesmo jeito.|Siga.',
      'Presença confirmada.|Agora largue isto.',
      'Assim.|Do começo ao fim, sem olhar para cá.'
    ],
    chamada: [
      'Feche o que está aberto.', 'Celular longe. Comece pela parte difícil.', 'Não espere a vontade.', 'Encerre o resto. Este horário é teu.',
      'É a hora que você marcou.', 'Atraso vira costume. Chegue antes.', 'Sem negociar.', 'Comece no minuto certo.', 'O mais difícil é sentar.',
      'Ninguém vai te lembrar de novo.', 'Entre sem pensar.', 'Você combinou. Cumpra.'
    ],
    // ---------- depois da resposta ----------
    volta: [
      'Reconhecer já é metade da volta.|A outra metade são os próximos dez minutos.',
      'Se perder acontece.|Ficar por lá é escolha. Feche tudo e faça uma coisa só.',
      'Sem castigo.|Volte de onde parou, agora.',
      'Você não mentiu.|Já é mais do que a maioria faz. Agora levante.',
      'Dez minutos.|Só isso. Comece antes de pensar.',
      'O caminho não cobra explicação.|Cobra presença.',
      'Respire uma vez.|Depois faça a próxima coisa do plano. Só ela.',
      'O desvio acaba quando você vira o corpo.|Vire.',
      'O tempo que você perdeu já foi.|O próximo minuto ainda não.'
    ],
    seguir: [
      'Então largue isto e continue.', 'Bom. Não comemore, repita.', 'Fique aí. É aí que acontece.', 'Registrado. Se for mentira, só você perde.',
      'Continue até ficar estranho parar.', 'Eu volto a perguntar.', 'É assim. Um dia, depois o outro.'
    ]
  };

  /** Os assuntos que dá para ligar e desligar. Os outros grupos dependem do momento. */
  const ASSUNTOS = { rumo: 'O caminho', foco: 'Distração', tempo: 'O tempo passando', regra: 'Disciplina', estudo: 'Estudo', treino: 'Treino', dinheiro: 'Dinheiro' };
  const MOMENTOS = { manha: 'Ao acordar', meio: 'No meio do dia', noite: 'Fim do dia', dormir: 'Hora de dormir', cobra: 'Bloco que não começou', cobraE: 'Estudo que não começou', cobraT: 'Treino que não começou', queda: 'Depois de um dia sem X', sumiu: 'Muitos dias sem X', ausente: 'Sem abrir o app', corrente: 'Corrente de dias', cumprido: 'Dia cumprido', prova: 'Contagem da prova', domingo: 'Fim da semana', volta: 'Quando você responde que se perdeu' };

  const idDe = s => { let h = 5381; for (const c of s) h = (Math.imul(h, 33) ^ c.codePointAt(0)) >>> 0; return 'm' + h.toString(36); };
  const todas = Object.entries(BANCO).flatMap(([g, l]) => l.map(s => ({ id: idDe(g + s), g, s })));
  const porId = new Map(todas.map(m => [m.id, m]));
  const hm = m => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
  const maiuscula = s => s.replace(/^\p{Ll}/u, c => c.toUpperCase());
  const difDias = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), b.slice(5, 7) - 1, +b.slice(8)) - Date.UTC(+a.slice(0, 4), a.slice(5, 7) - 1, +a.slice(8))) / 864e5);

  /** O objetivo entra no meio das frases: começa em minúscula e sem ponto no fim. */
  const arrumarNorte = s => { s = String(s || '').trim().replace(/[.!\s]+$/, ''); return /^\p{Lu}\p{Lu}/u.test(s) ? s : s.replace(/^\p{Lu}/u, c => c.toLowerCase()); };
  const serve = (s, d) => [...s.matchAll(/\{(\w+)\}/g)].every(([, k]) => d[k] != null && (k === 'semdata' || d[k] !== ''));
  function preencher(s, d) {
    const [t, c = ''] = s.replace(/\{(\w+)\}/g, (_, k) => d[k] ?? '').split('|');
    return { titulo: maiuscula(t), corpo: maiuscula(c) };
  }

  /** Sorteia entre as que apareceram há mais tempo, para não repetir. */
  function tirar(lista, vistas, rnd) {
    const pos = new Map(vistas.map((id, i) => [id, i])), l = lista.map(m => [pos.get(m.id) ?? -1, rnd(), m]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return l[Math.floor(rnd() * Math.max(1, Math.ceil(l.length / 3)))]?.[2] || null;
  }

  /** Peso de cada grupo neste momento. */
  function pesos(x) {
    if (x.quer === 'manha') return { manha: 6, queda: x.sem === 1 ? 4 : 0, sumiu: x.sem >= 2 ? 4 : 0, corrente: x.corrente && !x.sem ? 2 : 0 };
    if (x.quer === 'dormir') return x.x ? { cumprido: 4, dormir: 3 } : { noite: 4, dormir: 3 };
    const p = { rumo: 4, foco: 4, tempo: 3, regra: 3 };
    if (x.estuda) p.estudo = 3;
    if (x.treina) p.treino = 2;
    if (x.fin) p.dinheiro = 1;
    if (x.minhas) p.minhas = Math.min(6, 2 + x.minhas);
    if (x.dias != null || x.semdata != null) p.prova = 1;
    if (x.corrente && !x.sem && !x.x) p.corrente = 2; // com falha perdoada no meio não são dias seguidos
    if (x.domingo) p.domingo = 4;
    if (x.min >= 660 && x.min < 840) p.meio = 5;
    if (x.sem === 1) p.queda = 9; else if (x.sem >= 2) p.sumiu = 8;
    if (x.min >= x.dorme - 180 && !x.x) p.noite = 9;
    if (x.longe >= 2 || (x.longe === 1 && x.min >= 840)) p.ausente = x.longe >= 2 ? 12 : 8;
    if (x.x) { p.cumprido = 14; p.estudo = p.treino = 0; }
    if (x.min < x.acorda + 75) { p.manha = 22; p.meio = p.noite = p.ausente = 0; }
    if (x.min >= x.dorme - 50) p.dormir = x.x ? 24 : 14;
    return p;
  }

  /** Escolhe uma frase. d: dados para as chaves e o momento; vistas: ids já mostrados, do mais antigo ao mais novo. */
  function escolher(d, { vistas = [], cfg = {}, rnd = Math.random, grupos = null } = {}) {
    const minhas = (cfg.minhas || []).map(m => ({ id: m.id, g: 'minhas', s: `${m.t}|${m.d || ''}` })), fora = new Set(cfg.ocultas || []), sem = new Set(cfg.sem || []);
    const p = grupos || pesos({ ...d, minhas: minhas.length }), opcoes = {};
    for (const g in p) {
      if (!(p[g] > 0) || sem.has(g)) continue;
      const l = (g === 'minhas' ? minhas : todas.filter(m => m.g === g)).filter(m => !fora.has(m.id) && serve(m.s, d));
      if (l.length) opcoes[g] = l;
    }
    const gs = Object.keys(opcoes);
    if (!gs.length) return { id: idDe('rumo' + BANCO.rumo[0]), g: 'rumo', ...preencher(BANCO.rumo[0], d) };
    let r = rnd() * gs.reduce((a, g) => a + p[g], 0), g = gs.at(-1);
    for (const x of gs) { r -= p[x]; if (r < 0) { g = x; break; } }
    const m = tirar(opcoes[g], vistas, rnd);
    return { id: m.id, g, ...preencher(m.s, d) };
  }

  /**
   * Dados do momento, a partir do que o app deixou guardado: ctx (a situação na última vez que ele foi usado) e
   * agenda (o que vem nos próximos dias). Cada dia da agenda é { j: [acorda, dorme], t: toques, e: blocos de estudo e treino }.
   */
  function momento({ hoje, min, ctx = {}, agenda, cfg = {} }) {
    const [a, m, d] = hoje.split('-').map(Number), dt = new Date(a, m - 1, d + 1), am = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const dia = agenda?.dias?.[hoje], j = dia?.j || [cfg.de ?? 420, cfg.ate ?? 1320], hj = ctx.dia === hoje, longe = ctx.dia ? Math.max(0, difDias(ctx.dia, hoje)) : 0;
    const vem = (dia?.e || []).filter(b => b.ini > min), b = vem.find(x => x.cat === 'estudo') || vem[0], dias = ctx.prova?.data ? difDias(hoje, ctx.prova.data) : null;
    const sem = longe ? (ctx.x ? 0 : (ctx.sem || 0) + 1) + longe - 1 : ctx.sem || 0; // dias seguidos sem X, sem contar hoje
    return {
      min, acorda: j[0], dorme: j[1], longe, x: hj && !!ctx.x, domingo: dt.getDay() === 1, fin: !!ctx.fin, estuda: vem.some(x => x.cat === 'estudo'), treina: vem.some(x => x.cat === 'treino'),
      sem: hj && ctx.x ? null : sem || null, fora: longe >= 2 ? longe : null, corrente: longe <= 1 && ctx.corrente >= 3 ? ctx.corrente : null, falta: hj ? ctx.falta || null : null,
      norte: arrumarNorte(cfg.norte) || null, acordar: agenda?.dias?.[am] ? hm(agenda.dias[am].j[0]) : null, prova: ctx.prova?.nome || null, dias: dias > 0 ? dias : null, semdata: ctx.prova && !ctx.prova.data ? '' : null,
      bloco: b?.t || null, hora: b ? hm(b.ini) : null
    };
  }

  /**
   * Monta o aviso deste minuto. e: { hoje, min, cfg (r_cfg), agenda, ctx, foco, dia (r_dias de hoje), vistas, solto }.
   * O aviso do servidor chega vazio: é aqui, no aparelho, que ele vira texto. "solto" é o aviso sem hora marcada:
   * fora do horário de vigília volta null.
   */
  function notificacao(e, rnd = Math.random) {
    const cfg = e.cfg?.msg || {}, d = momento({ ...e, cfg }), chave = t => `${e.hoje}|${t[0]}${t[1]}`;
    if (e.solto && (e.min < d.acorda || e.min > d.dorme)) return null;
    // o último toque mostrado não vale de novo, mesmo que o próximo empurrão chegue logo atrás dele
    const perto = (e.agenda?.dias?.[e.hoje]?.t || []).filter(t => t[0] <= e.min + 2 && t[0] >= e.min - 14 && chave(t) !== e.ultima?.tq);
    const t = e.toque || perto.sort((a, b) => 'cbm'.indexOf(a[1]) - 'cbm'.indexOf(b[1]) || b[0] - a[0])[0] || [e.min, 'm'];
    return { ...montar(e, t, d, { vistas: e.vistas, cfg, rnd }), tq: chave(t) };
  }
  function montar(e, t, d, op) {
    const { rnd } = op, [, tipo, quer, id, bloco, ini, cat] = t, url = '#/rotina/msg', focando = !!e.foco?.seg && !e.foco.pausado && e.foco.fase !== 'pausa';
    if (tipo === 'b') {
      const falta = ini - e.min, m = tirar(todas.filter(x => x.g === 'chamada'), e.vistas || [], rnd);
      return { tipo, id: m.id, titulo: falta > 0 ? `${bloco} em ${falta} min` : `Hora de: ${bloco}`, corpo: m.s, url: '#/rotina', acoes: cat === 'estudo' ? [['foco', 'Começar']] : cat === 'treino' ? [['treino', 'Abrir o treino']] : [], bloco: id, cat };
    }
    if (tipo === 'c') {
      const andou = e.dia?.b?.[id] || (cat === 'estudo' ? focando : e.ctx?.treino === e.hoje);
      if (andou) return { tipo: 'firme', ...escolher(d, { ...op, grupos: { firme: 1 } }), url, silencio: true, acoes: [], bloco: id, cat };
      const dd = { ...d, bloco, hora: hm(ini), min: Math.max(1, e.min - ini) };
      return { tipo, ...escolher(dd, { ...op, grupos: { cobra: 6, [cat === 'treino' ? 'cobraT' : 'cobraE']: 2 } }), url, acoes: [cat === 'treino' ? ['treino', 'Vou agora'] : ['foco', 'Começar agora'], ['nao', 'Me perdi']], bloco: id, cat };
    }
    if (focando) return { tipo: 'firme', ...escolher(d, { ...op, grupos: { firme: 1 } }), url, silencio: true, acoes: [] };
    return { tipo: 'm', ...escolher(quer ? { ...d, quer } : d, op), url, acoes: [['sim', 'No caminho'], ['nao', 'Me perdi']] };
  }

  /** Opções do showNotification, iguais na tela e no service worker. */
  const opcoes = (n, em = Date.now()) => ({
    body: n.corpo, tag: 'caminho', renotify: true, icon: 'icones/icone-192.png', badge: 'icones/aviso-96.png', timestamp: em, lang: 'pt-BR',
    ...(n.silencio ? { silent: true } : { vibrate: [90, 60, 90, 60, 320] }), // com "silent", passar "vibrate" dá erro
    actions: n.acoes.map(([action, title]) => ({ action, title })), data: { url: './' + n.url, bloco: n.bloco || null, cat: n.cat || null, id: n.id, em }
  });

  globalThis.FORJA_MSG = { BANCO, ASSUNTOS, MOMENTOS, todas, porId, idDe, preencher, arrumarNorte, escolher, momento, notificacao, opcoes, difDias, hm };
})();
