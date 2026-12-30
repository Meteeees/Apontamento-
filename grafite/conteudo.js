// Letras, palavras, frases e melodias.
export const FAMILIAS=[
  {id:'lacos',nome:'Laçadas',de:'elbhfk',fala:'Sobe em curva, volta reto.'},
  {id:'pontas',nome:'Pontas',de:'iutrspj',fala:'Sobe fino, desce firme.'},
  {id:'voltas',nome:'Voltas',de:'aocdgq',fala:'Gira para a esquerda e fecha.'},
  {id:'montes',nome:'Montes',de:'mnvwxyz',fala:'Sobe redondo e desce.'},
];
export const MAIUSCULAS=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],NUMEROS=[...'0123456789'];
// das mais simples e frequentes para as mais raras
export const ORDEM=[...'eliutaocdnmrsgqhbvpjfxzkyw'];
export const familia=c=>FAMILIAS.find(f=>f.de.includes(semAcento(c).toLowerCase()))||null;
export const semAcento=c=>c.normalize('NFD').replace(/[\u0300-\u036f]/g,'');

export const TEMAS=[
  {nome:'Dia a dia',de:'casa rua mesa porta janela chave relógio sapato camisa carta jornal livro caneta caderno lápis hoje amanhã semana trabalho escola viagem cidade praça padaria mercado banco igreja bairro vizinho telefone conversa'},
  {nome:'Cozinha',de:'café leite pão queijo bolo arroz feijão farinha açúcar sal alho cebola tomate batata milho mandioca pimenta coentro manteiga goiaba manga abacaxi laranja limão banana caju jabuticaba pamonha brigadeiro cuscuz'},
  {nome:'Bichos',de:'gato boi vaca cavalo galinha peixe sapo cobra onça tatu quati jabuti macaco arara tucano sabiá coruja beija-flor formiga abelha borboleta vaga-lume baleia golfinho capivara jacaré raposa zebra girafa hiena'},
  {nome:'Natureza',de:'lua sol mar rio nuvem chuva vento folha flor raiz semente jardim floresta montanha vale praia areia onda estrela noite aurora trovão relâmpago neblina orvalho pedra terra fogo ipê jequitibá'},
  {nome:'Sentimentos',de:'amor saudade alegria calma coragem esperança carinho vontade paz riso abraço sonho paciência confiança orgulho surpresa ternura gratidão desejo feliz'},
  {nome:'Difíceis',de:'exceção excelente ressurreição guarda-chuva quinquilharia xícara lhama ninho milharal barulho ferrugem pássaro excursão kiwi karaokê yakisoba wafer web yoga paralelepípedo hexágono vexame zíper queijinho'},
].map(t=>({nome:t.nome,palavras:t.de.split(' ')}));
export const PALAVRAS=[...new Set(TEMAS.flatMap(t=>t.palavras))];
export const FRASES=[
  'Devagar se vai ao longe.','Antes tarde do que nunca.','O barato sai caro.','Quem espera sempre alcança.','Cada macaco no seu galho.','Quem canta seus males espanta.',
  'De grão em grão a galinha enche o papo.','Água mole em pedra dura, tanto bate até que fura.','A pressa é inimiga da perfeição.','Uma andorinha só não faz verão.','Nem tudo que reluz é ouro.',
  'Filho de peixe, peixinho é.','Casa de ferreiro, espeto de pau.','Quem não arrisca não petisca.','Saco vazio não para em pé.','Deus ajuda quem cedo madruga.',
  'Minha terra tem palmeiras, onde canta o sabiá.','Amor é fogo que arde sem se ver.','Tudo vale a pena se a alma não é pequena.','Ao vencedor, as batatas.',
];
export const AUTOR={'Minha terra tem palmeiras, onde canta o sabiá.':'Gonçalves Dias','Amor é fogo que arde sem se ver.':'Camões','Tudo vale a pena se a alma não é pequena.':'Fernando Pessoa','Ao vencedor, as batatas.':'Machado de Assis'};
export const RETRATO='Um pequeno jabuti xereta viu dez cegonhas felizes.'; // tem quase todas as letras
// sem pingo, barra nem acento: um traço só, para a corda bamba
export const CORDAS=[['uuuuuu','nnnnnn'],['eeeeee','cccccc'],['lelele','ununun'],['lua','voa','ave','mel'],['onda','anel','leve','lago'],['bule','rede','gema','nuvem'],['verde','selva','grande','campo'],['cachorro','madrugada','amarelo','esconde']];
export const MELODIAS=[
  {nome:'Brilha, brilha, estrelinha',notas:[60,60,67,67,69,69,67,65,65,64,64,62,62,60]},
  {nome:'Ode à alegria',notas:[64,64,65,67,67,65,64,62,60,60,62,64,64,62,62]},
  {nome:'Frère Jacques',notas:[60,62,64,60,60,62,64,60,64,65,67,64,65,67]},
];
export const NIVEIS=['Garrancho','Rabisco','Rascunho','Letra de aluno','Letra firme','Letra bonita','Escrivão','Calígrafo'];
const semana=['domingo','segunda','terça','quarta','quinta','sexta','sábado'],mes=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
export const dia=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const deDia=s=>{const [a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d)};
export const curto=s=>{const d=deDia(s);return`${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`};
export const extenso=d=>`${semana[d.getDay()]}, ${d.getDate()} de ${mes[d.getMonth()]}`;
export const saudacao=(h=new Date().getHours())=>h<5?'Boa noite':h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
export const sorteia=(L,r=Math.random)=>L[Math.floor(r()*L.length)];
// palavras que treinam as letras pedidas, das que têm mais delas para as que têm menos
export function palavrasCom(letras,{n=3,max=9,min=3,fora=[]}={}){
  const V=PALAVRAS.filter(p=>p.length<=max&&p.length>=min&&!p.includes('-')&&!fora.includes(p)).map(p=>{const s=semAcento(p);let k=0,q=0;for(const c of letras){const t=s.split(semAcento(c).toLowerCase()).length-1;if(t){k++;q+=t}}return{p,v:k*2+q+Math.random()*.9}}).filter(x=>x.v>=2).sort((a,b)=>b.v-a.v);
  const R=V.slice(0,n).map(x=>x.p);while(R.length<n){const p=sorteia(PALAVRAS);if(p.length<=max&&!R.includes(p))R.push(p)}return R;
}
export const DOMINIO=['nova','começando','em treino','firme','boa','dominada'];
