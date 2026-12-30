// Liga tudo: folha, som, navegação, sessão de treino e registro.
import {Folha} from './folha.js';
import {Som} from './som.js';
import * as DD from './dados.js';
import * as T from './conteudo.js';
import * as X from './telas.js';
import {treinaLetra,treinaTexto,treinaPalavras,pauta,media} from './treino.js';
import {Boneco,lapisSVG,calmo} from './boneco.js';
import {JOGOS,lacos} from './jogos.js';
import {MINAS,CORES,PAPEIS,mina} from './lapis.js';
import {compoe,emTela} from './modelo.js';
import {simula} from './mao.js';
const $=s=>document.querySelector(s),corpo=document.body,{round,min,max,abs}=Math;
class Saiu extends Error{} class Virou extends Error{}

const app={seq:0,forcas:[],medida:null,etapas:null,get cfg(){return DD.perfil().cfg}};
await DD.abre();
if(app.cfg.mina==='borracha'||!MINAS[app.cfg.mina]&&!CORES[app.cfg.mina])app.cfg.mina='HB';
const som=app.som=new Som(app.cfg);let folha;
try{folha=app.folha=new Folha($('#papel'),{cfg:app.cfg,som})}
catch(e){console.error(e);$('#carrega').textContent='O papel precisa de WebGL 2, que este navegador não abriu. Atualize o Chrome e tente de novo.';throw e}
$('#carrega').remove();folha.deita=app.cfg.deita?1:0;app.boneco=new Boneco(folha);

// ---- entrar e sair de uma atividade ----
let vez=0,derruba=null,saida=null,passoEm=null;
const novaSaida=()=>{saida=new Promise((_,no)=>derruba=no);saida.catch(()=>{})};
app.espera=p=>Promise.race([p,saida]);
function zera(){
  folha.trava=false;folha.aoDescer=folha.aoAndar=null;folha.aoTerminar=(tr,v)=>app.contaRisco(tr,v);
  app.pronto=app.refaz=app.ver=app.desfaz=null;$('#opcoes').replaceChildren();app.vidas(null);app.placar(null);folha.limpa();folha.imprime(null);
}
async function atividade(tela,f){
  derruba?.(new Saiu());passoEm=null;const eu=++vez;novaSaida();zera();app.tela(tela);acordado(true);
  try{await f()}catch(e){if(e instanceof Saiu||vez!==eu)return;console.error(e);app.aviso('Este exercício parou por um erro. Volte e abra de novo.')}
}
async function passo(f){ // um exercício; se a tela girar, recomeça no tamanho novo
  for(;;){zera();vira();passoEm=[folha.w,folha.h];
    try{return await f()}catch(e){if(!(e instanceof Virou))throw e;novaSaida()}finally{passoEm=null}}
}
folha.aoMedir=(w,h)=>{if(passoEm){if(abs(w-passoEm[0])>30||abs(h-passoEm[1])>30)derruba(new Virou())}else if(corpo.dataset.tela==='inicio')recebe().catch(()=>{});else if(corpo.dataset.tela==='livre')folha.imprime()};
function vira(){som.vira();if(calmo())return;const p=$('#papel');p.getAnimations().forEach(a=>a.cancel());p.animate([{transform:'translateX(26px)',opacity:.5},{transform:'none',opacity:1}],{duration:190,easing:'ease-out'})}

app.tela=nome=>{corpo.dataset.tela=nome;$('#pagina').hidden=nome!=='pagina';$('#voltar').hidden=nome==='inicio';if(!app.etapas)$('#marcha').replaceChildren();if(nome!=='pagina'){trilho();folha.mede()}};

// ---- faixa de cima ----
app.titulo=(t,f)=>{$('#titulo').textContent=t;app.placar(null);app.fala(f||'')};
app.fala=(t,dica)=>{const e=$('#fala');e.textContent=t;e.classList.toggle('dica',!!dica)};
app.placar=(n,f)=>{const e=$('#nota');cancelAnimationFrame(e.q);if(n===null||n===undefined){e.hidden=true;e.v=0}
  else{e.hidden=false;const a=e.v||0,t0=performance.now();e.v=n;if(calmo()||a===n)e.textContent=n;else{const q=()=>{const u=min(1,(performance.now()-t0)/380);e.textContent=round(a+(n-a)*(1-(1-u)**3));if(u<1)e.q=requestAnimationFrame(q)};q()}}
  if(f)app.fala(f,true)};
app.marcha=(k,n)=>{const e=$('#marcha'),S=app.etapas;if(S)S.f=n?k/n:0;const N=S?S.n:n,K=S?S.k:k,f=S?S.f:0;
  if(e.children.length!==N)e.replaceChildren(...Array.from({length:N||0},()=>document.createElement('i')));
  [...e.children].forEach((i,j)=>{i.className=j<K?'f':j===K?'a':'';i.style.setProperty('--f',j===K?round(f*100)+'%':'0%')})};
app.vidas=n=>{const e=$('#vidas');e.hidden=n===null;if(n!==null){e.replaceChildren(...[0,1,2].map(i=>{const x=document.createElement('i');if(i>=n)x.className='x';return x}));e.setAttribute('aria-label',`${n} de 3 vidas`)}};
for(const [k,id] of [['pronto','bpronto'],['refaz','brefaz'],['ver','bver']]){const b=$('#'+id);let v=null;
  Object.defineProperty(app,k,{get:()=>v,set(f){v=f;b.disabled=!f;b.hidden=!f&&corpo.dataset.tela!=='treino'||$('#opcoes').childElementCount>0}});b.addEventListener('click',()=>v?.())}
app.escolhe=ops=>{const o=$('#opcoes');let tm=0;for(const i of ['bpronto','brefaz','bver'])$('#'+i).hidden=true;
  return app.espera(new Promise(ok=>{for(const p of ops){const b=document.createElement('button');b.className='botao'+(p.ouro?' ouro':'');const s=document.createElement('span');s.textContent=p.t;b.append(s);b.onclick=()=>ok(p.id);
      if(p.auto){b.classList.add('auto');b.style.setProperty('--t',p.auto+'ms');tm=setTimeout(()=>ok(p.id),p.auto);folha.aoDescer=()=>{clearTimeout(tm);b.classList.remove('auto')}}o.append(b)}}))
    .finally(()=>{clearTimeout(tm);folha.aoDescer=null;o.replaceChildren()})};
let avT=0;app.aviso=t=>{let a=$('.aviso');if(!a){a=document.createElement('div');a.className='aviso';a.setAttribute('role','status');corpo.append(a)}a.textContent=t;a.hidden=false;clearTimeout(avT);avT=setTimeout(()=>a.hidden=true,4600)};
DD.aoFalhar(app.aviso);

// ---- lápis, borracha e apontador ----
app.minaDe=()=>app.cfg.mina==='borracha'?app.ultima||'HB':app.cfg.mina;
const gasto=id=>min(1,(folha.desgaste[id]||0)/mina(id).vida);
const IC={apontar:'<path d="M3 6.5l10 2v7l-10 2z"/><path d="M5.2 9.2l5.6 5.6"/><path d="M13 9.7h6.5l1.5 2.3-1.5 2.3H13"/>',desfazer:'<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5 5 0 010 10H9"/>'};
function trilho(){
  const c=app.cfg,l=c.canhoto?1:-1,ab=DD.lapisGasto(DD.perfil().mm).feitos,ids=[...Object.keys(MINAS),...DD.PREMIOS.slice(0,ab)],e=$('#trilho'),y=e.scrollTop;
  e.innerHTML=ids.map(id=>`<button class="lap" data-m="${id}" aria-pressed="${c.mina===id}" aria-label="Lápis ${mina(id).nome}">${lapisSVG(id,{c:120,lado:l,borracha:false,gasto:gasto(id)})}</button>`).join('')
  +`<button class="lap bor" data-m="borracha" aria-pressed="${c.mina==='borracha'}" aria-label="Borracha"><svg viewBox="0 0 90 36" width="90" height="36" aria-hidden="true"><g transform="${l<0?'':'translate(90 0) scale(-1 1)'}"><path fill="#e9d3dc" d="M50 5h26q10 0 10 13t-10 13H50z"/><path fill="#c9a9b8" d="M50 24h33q-2 7-7 7H50z"/><path fill="#5c3d7c" d="M0 3h58v30H0z"/><path fill="#7a5599" d="M0 3h58v8H0z"/></g></svg></button><div class="rs"></div>
  <button class="ferr${gasto(app.minaDe())>.62?' chama':''}" data-f="apontar" aria-label="Apontar o lápis"><svg class="ic" viewBox="0 0 24 24">${IC.apontar}</svg>Apontar</button><button class="ferr" data-f="desfazer" aria-label="Desfazer o último traço"><svg class="ic" viewBox="0 0 24 24">${IC.desfazer}</svg>Desfazer</button>`;
  e.scrollTop=y;
}
$('#trilho').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const {m,f}=b.dataset;
  if(m){if(app.cfg.mina!=='borracha')app.ultima=app.cfg.mina;app.cfg.mina=m;if(m!=='borracha')app.ultima=m;som.toque(.4);$('#trilho').querySelectorAll('.lap').forEach(x=>x.setAttribute('aria-pressed',x.dataset.m===m));ponta(true);DD.salvaPerfil()}
  if(f==='apontar'){folha.desgaste[app.minaDe()]=0;som.aponta();trilho();lascas(b.isConnected?b:$('[data-f=apontar]'))}
  if(f==='desfazer')(app.desfaz||(()=>folha.desfaz()))()});
let ptA='';function ponta(ja){const g=round(gasto(app.minaDe())*8),k=app.minaDe()+g;if(k!==ptA||ja){ptA=k;trilho()}}
function lascas(b){if(calmo())return;for(let i=0;i<7;i++){const s=document.createElement('i'),r=b.getBoundingClientRect();s.style.cssText=`position:fixed;left:${r.left+26}px;top:${r.top+20}px;width:${7+i%3*3}px;height:4px;border-radius:4px;background:${i%2?'#e2bd8b':'#5c3d7c'};pointer-events:none;z-index:8`;corpo.append(s);const a=-2.6+i*.36;s.animate([{transform:'none',opacity:1},{transform:`translate(${Math.cos(a)*(26+i*6)}px,${Math.sin(a)*34+46}px) rotate(${i*80}deg)`,opacity:0}],{duration:620+i*50,delay:i*60,easing:'cubic-bezier(.2,.7,.5,1)',fill:'both'}).onfinish=()=>s.remove()}}

// ---- registro do que foi escrito ----
let salvaT=0;const guarda=()=>{clearTimeout(salvaT);salvaT=setTimeout(DD.salvaPerfil,2500)};
app.contaRisco=(tr,v)=>{
  if(tr.demo)return;const p=DD.perfil(),mm=folha.mmFeitos||0,a=DD.lapisGasto(p.mm).feitos;p.mm+=mm;DD.hoje().mm+=mm;medeCaneta(tr,v);ponta();guarda();
  const g=DD.lapisGasto(p.mm).feitos;if(g>a){const c=CORES[DD.PREMIOS[g-1]];app.aviso(c?`Você acabou um lápis inteiro. A cor ${c.nome.toLowerCase()} entrou no estojo.`:'Você acabou mais um lápis inteiro.');som.sobe(.95);trilho()}
};
function medeCaneta(tr,v){ // aprende o peso da mão e mostra o que a caneta entrega
  const P=tr.pts;if(!v?.cn||P.length<10)return;const c=app.cfg,F=P.slice(3,-3).map(q=>q[6]).filter(f=>f>0),dt=P.at(-1)[5]-P[0][5];if(!F.length||dt<30)return;
  const al=P[P.length>>1][3],o=app.medida;app.medida={hz:round((P.length-1)/dt*1000),f:[min(o?.f[0]??1,...F),max(o?.f[1]??0,...F)],incl:al===.95?0:round(90-al*180/Math.PI)};
  if(v.ap)return;const V=app.forcas;V.push(...F);if(V.length>4000)V.splice(0,V.length-4000);c.calibrado++;
  if(V.length>240&&(c.calibrado===6||c.calibrado%15===0)){const S=[...V].sort((a,b)=>a-b),q=k=>S[Math.floor(k*(S.length-1))],k=c.calibrado<30?1:.35,A=max(.008,q(.07)),B=max(A+.03,q(.5)),C=min(.98,max(B+.05,q(.93)));
    c.forca=[A,B,C].map((x,i)=>round((c.forca[i]+(x-c.forca[i])*k)*1000)/1000);DD.perfil().forcaMedia=round(media(V)*1000)/1000}
}
const soma=(o,P)=>{for(const [k] of X.PARTES){const v=P?.[k];if(v!==undefined&&!isNaN(v)){const q=o[k]||=[0,0];q[0]=round((q[0]+v)*10)/10;q[1]++}}};
app.registra=(nota,partes)=>{const h=DD.hoje();h.n++;h.soma+=nota;soma(h.partes,partes);const S=app.sessao;if(S){S.notas.push(nota);soma(S.partes,partes)}guarda()};
app.anota=(c,r,e)=>{
  const h=DD.hoje();h.seg+=min(180,round(e?.seg||0));if(c.modo!=='tracar')app.registra(r.nota,r.perdido?null:r.partes);else guarda();
  if(r.perdido||r.vazio)return;const um=[...c.txt].length===1,subiu=[];
  for(const l of r.letras){if(l.falta||l.fora)continue;const q=DD.anotaLetra(l.ch,l.nota,c.modo,um?DD.guardaTracos(e.V,c):null,r.dicas.find(d=>d.l===l.i&&d.peso>1)?.tipo);if(!q)continue;
    app.sessao?.letras.set(q.l.ch,q.l);if(q.agora>q.antes&&q.agora>2)subiu.push(q)}
  if(subiu.length)app.aviso(subiu.length>1?`Subiram de nível: ${[...new Set(subiu.map(q=>q.l.ch))].join(', ')}.`:`A letra “${subiu[0].l.ch}” agora está ${T.DOMINIO[subiu[0].agora]}.`);
};
// as duas letras do dia ficam as mesmas até o treino terminar
app.focoDoDia=novo=>{const p=DD.perfil(),d=T.dia();if(novo||p.foco?.dia!==d){p.foco={dia:d,L:DD.escolhe(2,c=>T.familia(c)?.id)};if(p.comecou)DD.salvaPerfil()}return app.foco=p.foco.L};
const novaSessao=()=>app.sessao={notas:[],partes:{},letras:new Map(),ini:new Map(T.ORDEM.map(c=>[c,DD.letra(c)?.media])),mm:DD.perfil().mm};
const medias=o=>Object.fromEntries(Object.entries(o).map(([k,q])=>[k,q[0]/q[1]]));
let sono=null;async function acordado(s){try{if(s&&!sono){sono=await navigator.wakeLock?.request('screen');sono?.addEventListener('release',()=>sono=null)}else if(!s)sono?.release()}catch{}}

// ---- atividades ----
const repete=async f=>{let r;do r=await passo(()=>f(r));while(r.repete);return r};
async function sessao(){
  const foco=app.focoDoDia(),p=DD.perfil(),S=novaSessao(),q=(p.sessoes||0)%3,frase=T.FRASES.map(f=>({f,v:foco.reduce((s,c)=>s+T.semAcento(f).split(c).length-1,0)-f.length/16+Math.random()*2})).sort((a,b)=>b.v-a.v)[0].f;
  const E=[()=>passo(()=>lacos(app,{padrao:q===1&&DD.postura()>1?3:q===2?1:0,curto:true})),...foco.map(c=>()=>repete(r=>treinaLetra(app,c,{ver:!r}))),
    ()=>repete(()=>{app.titulo('Palavras',`Todas têm ${foco.join(' ou ')}.`);return treinaPalavras(app,T.palavrasCom(foco,{n:3,max:9}))}),
    ()=>passo(()=>{const [j,o]=[[JOGOS[0],{rodadas:2}],[JOGOS[1],{ate:5}],[JOGOS[2],{rodadas:3}]][q];return j.f(app,{...o,nivel:p.nivelJogo?.[j.id]||0})}),
    ()=>passo(()=>{app.titulo('Para fechar, uma frase',T.AUTOR[frase]||'');return treinaTexto(app,frase)})];
  app.etapas={n:E.length,k:0,f:0};
  for(let k=0;k<E.length;k++){app.etapas.k=k;app.marcha(0,1);await E[k]()}
  app.etapas=null;p.sessoes=(p.sessoes||0)+1;p.comecou=true;app.focoDoDia(true);DD.salvaPerfil();app.sessao=null;som.sobe(.95);
  const L=[...S.letras.values()],ganho=foco.map(c=>({c,a:S.ini.get(c),b:S.letras.get(c)?.media})).filter(x=>x.a&&x.b-x.a>=1).sort((a,b)=>b.b-b.a-(a.b-a.a))[0],M=medias(S.partes),pior=X.PARTES.filter(([k])=>M[k]!==undefined).sort((a,b)=>M[a[0]]-M[b[0]])[0],k=DD.dias();
  X.resumo(app,{titulo:ganho?`O “${ganho.c}” subiu de ${round(ganho.a)} para ${round(ganho.b)}`:`Treino feito com ${foco.join(' e ')}`,sub:`${pior?FALA[pior[0]]:''}${k>1?` Já são ${k} dias seguidos.`:''}`,nota:round(media(S.notas)),unidade:'média de hoje',partes:X.barras(M),
    mostra:L.filter(l=>l.amostra&&foco.includes(l.ch)),botoes:[{t:'Voltar ao início',f:()=>app.ir('inicio')},{t:'Treinar mais 10 min',f:()=>app.ir('sessao')},{t:'Ver evolução',f:()=>app.ir('evolucao')}]});acordado(false);
}
const FALA={forma:'Amanhã, compare cada letra com o traço lilás antes de seguir.',tamanho:'Amanhã, leve o topo das letras baixas sempre até a linha do meio.',linha:'Amanhã, apoie toda letra na linha de baixo.',inclinacao:'Amanhã, deixe as hastes paralelas.',espaco:'Amanhã, dê a mesma distância entre as letras.',fluidez:'Amanhã, faça cada letra de uma vez, sem parar no meio.'};
async function retrato(){
  const p=DD.perfil(),primeiro=!p.comecou,S=novaSessao(),linhas=[];
  const r=await passo(()=>{linhas.length=0;app.titulo(primeiro?'Escreva do seu jeito':'A frase de comparar','Em letra cursiva, na velocidade de sempre. Cada linha é corrigida quando você termina.');
    return treinaTexto(app,T.RETRATO,{modo:'ditado',mmMeio:6,direto:true,aoFim:ex=>ex.campos.forEach((c,i)=>linhas.push(DD.guardaTracos(folha.tracos.slice(c.ini,ex.campos[i+1]?.ini).filter(t=>t.id!=='borracha'&&!t.demo),c)))})});
  await app.espera(new Promise(ok=>setTimeout(ok,1500)));app.sessao=null;
  DD.salva('retrato-'+Date.now(),{dia:T.dia(),quando:Date.now(),nota:r.nota,partes:medias(S.partes),linhas});p.comecou=true;app.focoDoDia(primeiro);DD.salvaPerfil();
  if(!primeiro){app.troca('evolucao');return}
  X.resumo(app,{titulo:`Comece por ${app.foco.join(' e ')}`,sub:'Seu ponto de partida está guardado em Evolução. São as letras que mais pedem treino agora.',nota:r.nota,unidade:'nota de partida',partes:X.barras(medias(S.partes)),botoes:[{t:'Começar 10 min',f:()=>app.ir('sessao')},{t:'Voltar ao início',f:()=>app.ir('inicio')}]});
}
async function letra(c){const r=await repete(r=>treinaLetra(app,c,{ver:!r}));app.troca('letras');app.aviso(`Letra “${c}”: ${r.nota} nesta folha.`)}
async function texto({t,op}){
  const tema=T.TEMAS.find(x=>x.palavras.includes(t)),usadas=[t];
  for(;;){const a=t;await repete(()=>{app.titulo(tema?tema.nome:'Texto',op.memoria?'Copie na primeira linha. Na segunda, escreva sem olhar.':'Copie linha por linha.');return treinaTexto(app,a,tema?{...op,mmMeio:min(11,app.cfg.meioPalavra*1.5)}:op)});
    if(!tema)break;const V=tema.palavras.filter(w=>!usadas.includes(w));if(!V.length)break;usadas.push(t=T.sorteia(V))}
  app.troca('palavras');
}
async function jogo(id){
  const j=JOGOS.find(x=>x.id===id),p=DD.perfil(),N=p.nivelJogo||={},r=await passo(()=>j.f(app,{nivel:N[id]||0})),a=p.recordes[id]||0,novo=r.pontos>a;
  if(novo)p.recordes[id]=r.pontos;if(id!=='corda')N[id]=max(0,min(4,(N[id]||0)+(r.pontos>=85?1:r.pontos<55?-1:0)));DD.hoje().jogos=(DD.hoje().jogos||0)+1;DD.salvaPerfil();som.sobe(novo?.95:.6);
  X.resumo(app,{titulo:novo&&a?`Novo recorde em ${j.nome}`:r.frase,sub:novo&&a?`${r.frase} O anterior era ${a}.`:a?`Seu recorde é ${max(a,r.pontos)} ${j.un}.`:'Este é o seu primeiro recorde.',nota:r.pontos,unidade:r.unidade,partes:r.partes?r.partes.map(([n,v])=>`<div class="bar"><span>${n}</span><div><i style="width:${v}%"></i></div><b>${v}</b></div>`).join(''):undefined,
    botoes:[{t:'Jogar de novo',f:()=>app.jogo(id)},{t:'Outro jogo',f:()=>app.ir('jogos')},{t:'Voltar ao início',f:()=>app.ir('inicio')}]});acordado(false);
}
const PAUTAS={lisa:()=>{},caderno:(g,w,h,m)=>{for(let y=m*14;y<h;y+=m*8)risco(g,0,y,w,y,.42);g.strokeStyle='rgba(176,60,60,.34)';g.beginPath();g.moveTo(m*17,0);g.lineTo(m*17,h);g.stroke()},
  caligrafia:(g,w,h,m)=>{const a=m*(app.cfg.meioPalavra||7);for(let y=a*2.6;y+a*1.3<h;y+=a*3.9)pauta(g,0,w,y,a)},quadriculada:(g,w,h,m)=>{for(let x=m*7;x<w;x+=m*7)risco(g,x,0,x,h,.24);for(let y=m*7;y<h;y+=m*7)risco(g,0,y,w,y,.24)},
  pontilhada:(g,w,h,m)=>{g.fillStyle='rgba(116,73,143,.5)';for(let y=m*6;y<h;y+=m*6)for(let x=m*6;x<w;x+=m*6){g.beginPath();g.arc(x,y,1.3,0,7);g.fill()}}};
const risco=(g,x,y,X,Y,a)=>{g.strokeStyle=`rgba(116,73,143,${a})`;g.lineWidth=1;g.beginPath();g.moveTo(round(x)+.5,round(y)+.5);g.lineTo(round(X)+.5,round(Y)+.5);g.stroke()};
async function livre(){
  const c=app.cfg,o=$('#opcoes');let lixo=null,tm=0;const imp=()=>folha.imprime((g,w,h)=>PAUTAS[c.pauta||'caderno'](g,w,h,folha.mm));
  const arq=()=>{clearTimeout(tm);tm=setTimeout(()=>DD.salva('_folha',{T:folha.tracos.map(t=>({...t,pts:t.pts.map(p=>p.map((v,i)=>i===5?round(v):round(v*1000)/1000))}))}),1200)};
  folha.tracos=structuredClone(DD.D.get('_folha')?.T||[]);imp();folha.refaz();app.titulo('Folha livre','Escreva, desenhe, sombreie com a caneta deitada. A folha fica guardada neste aparelho.');
  const bt=(t,f)=>{const b=document.createElement('button');b.className='botao';b.textContent=t();b.onclick=()=>{f();b.textContent=t()};o.append(b)},gira=(L,v)=>L[(L.indexOf(v)+1)%L.length];
  bt(()=>`Pauta: ${c.pauta||'caderno'}`,()=>{c.pauta=gira(Object.keys(PAUTAS),c.pauta||'caderno');imp();DD.salvaPerfil()});bt(()=>`Papel: ${PAPEIS[c.papel].nome.toLowerCase()}`,()=>{folha.papel(gira(Object.keys(PAPEIS),c.papel));DD.salvaPerfil()});
  bt(()=>lixo?'Trazer de volta':'Folha nova',()=>{if(lixo){folha.tracos=lixo;lixo=null;folha.refaz()}else if(folha.tracos.length){lixo=folha.tracos;folha.limpa();vira()}arq()});const novo=o.lastChild;
  folha.aoTerminar=(tr,v)=>{app.contaRisco(tr,v);if(lixo){lixo=null;novo.textContent='Folha nova'}arq()};app.desfaz=()=>{folha.desfaz();arq()};
  await app.espera(new Promise(()=>{}));
}

// ---- início ----
async function recebe(){ // o lápis escreve o cumprimento; a pessoa pode rabiscar por cima quando quiser
  folha.limpa();const {w,h,mm}=folha,p=DD.perfil(),a=T.saudacao(),L=compoe(a).largura/500,m=min(w*.8/L,h/9.4,14*mm),b1=h*.5-m*.55,b2=b1+4*m,x=(w-L*m)/2,bases=[];for(let b=b1;b>-m*2;b-=4*m)bases.unshift(b);for(let b=b2;b<h+m*3;b+=4*m)bases.push(b);
  folha.imprime((g,W)=>bases.forEach(b=>pauta(g,0,W,b,m,.62)));const V=emTela(compoe(a),{x,base:b1,meio:m});
  if(p.comecou&&b2+m*1.3<h){let u=x;for(const c of app.foco||[]){V.push(...emTela(compoe(c),{x:u,base:b2,meio:m}));u+=compoe(c).largura/500*m+m*1.1}}
  app.boneco.quem=app.minaDe();
  if(calmo()){for(const s of simula(V,{meio:m,forca:.55}))folha.tracos.push({id:app.minaDe(),sem:folha.tracos.length+5,des:0,demo:true,pts:s.pts.map(q=>[q.x,q.y,q.p,q.al,q.az,q.t*1000,0])});folha.refaz();return}
  await app.espera(folha.mostraEscrita(V,{meio:m,ritmo:1.35,forca:.58,boneco:app.boneco,id:app.minaDe(),espera:350}));
}
const inicio=()=>atividade('inicio',async()=>{app.etapas=null;app.sessao=null;$('#marcha').replaceChildren();acordado(false);X.lado(app);folha.mede();await recebe()});

// ---- navegação ----
const PAGS={letras:X.letras,palavras:X.palavras,jogos:X.jogos,evolucao:X.evolucao,ajustes:X.ajustes},DONA={letra:'letras',texto:'palavras',jogo:'jogos'},ATIV={sessao:()=>atividade('treino',sessao),retrato:()=>atividade('treino',retrato),livre:()=>atividade('livre',livre),letra:q=>atividade('treino',()=>letra(q)),texto:q=>atividade('treino',()=>texto(q)),jogo:q=>atividade('jogo',()=>jogo(q))};
let origem='inicio';
function vai(id){const q=app.ped;app.ped=null;app.etapas=null;app.sessao=null;if($('.aviso'))$('.aviso').hidden=true;
  if(DONA[id]&&!q)id=DONA[id];
  if(PAGS[id]){derruba?.(new Saiu());passoEm=null;vez++;zera();acordado(false);origem=id;PAGS[id](app);$('#pagina').focus({preventScroll:true})}
  else if(ATIV[id])ATIV[id](q);else{origem='inicio';inicio()}}
app.ir=(id,q=null)=>{app.ped=q;const onde=()=>location.hash.slice(1)||'inicio';if(onde()===id)return vai(id);try{location.hash=id}catch{}if(onde()!==id)vai(id)}; // se o endereço não puder mudar, vai direto
app.troca=id=>{try{history.replaceState(null,'','#'+id)}catch{}vai(id)};
app.letra=c=>app.ir('letra',c);app.texto=(t,op={})=>app.ir('texto',{t,op});app.jogo=id=>app.ir('jogo',id);
addEventListener('hashchange',()=>vai(location.hash.slice(1)||'inicio'));
const volta=()=>app.ir(corpo.dataset.tela==='pagina'?'inicio':origem);
$('#voltar').addEventListener('click',volta);$('#bajustes').addEventListener('click',()=>app.ir('ajustes'));
addEventListener('keydown',e=>{if(e.target.closest?.('textarea,input'))return;if(e.key==='Escape'&&corpo.dataset.tela!=='inicio')volta();if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();(app.desfaz||(()=>folha.desfaz()))()}});

// ---- som, tela cheia e ajustes ----
const pintaSom=()=>$('#bsom').setAttribute('aria-pressed',app.cfg.som!==false);
for(const n of ['pointerdown','pointerup','click'])addEventListener(n,()=>som.liga(),{passive:true,capture:true});
$('#bsom').addEventListener('click',()=>{app.cfg.som=app.cfg.som===false;som.volume();pintaSom();DD.salvaPerfil()});pintaSom();
$('#bcheia').hidden=!document.documentElement.requestFullscreen;
$('#bcheia').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen({navigationUI:'hidden'}).catch(()=>app.aviso('Tela cheia não está liberada aqui.'))});
app.aplica=k=>{const c=app.cfg;if(k==='canhoto')corpo.classList.toggle('canhoto',!!c.canhoto);if(k==='direto')folha.cria();if(k==='deita'){folha.deita=c.deita?1:0;folha.refaz()}if(k==='volume')som.volume()};
corpo.classList.toggle('canhoto',!!app.cfg.canhoto);
const renova=()=>{const c=folha.cfg=som.cfg=app.cfg;folha.deita=c.deita?1:0;app.aplica('canhoto');som.volume();pintaSom();if(folha.motor.tipoPapel!==c.papel)folha.papel(c.papel)};
app.zerado=()=>{app.forcas=[];app.medida=app.ultima=null;folha.desgaste={};renova();app.aplica('direto');app.ir('inicio');app.aviso('Tudo apagado. Pode começar de novo.')};
DD.aoMudar(()=>{renova();const f=()=>{if(corpo.dataset.tela==='inicio')X.lado(app)};if(folha.vivo&&!folha.vivo.tr.demo)folha.livre(f);else f()}); // chegou progresso de outro aparelho
addEventListener('visibilitychange',()=>{if(document.hidden){som.para();DD.salvaPerfil()}});
vai(location.hash.slice(1)||'inicio');
if(!window.claude&&window.top===window&&'serviceWorker' in navigator&&location.protocol==='https:'){const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l);navigator.serviceWorker.register('sw.js').catch(()=>{})}
window.grafite=app; // para os testes
