// Exercícios: imprime a pauta, mostra a mão fazendo, espera a escrita, dá nota e dica.
import {compoe,emTela,caminhoTodo,MEIO,limpaTexto} from './modelo.js';
import {avalia,completo} from './avalia.js';
import * as T from './conteudo.js';
import * as DD from './dados.js';
import {danca} from './boneco.js';
const LI='116,73,143',{min,max,round,floor}=Math;
export const corNota=n=>n>=82?'#1d6536':n>=62?'#76510a':'#a03019';
export const espera=ms=>new Promise(r=>setTimeout(r,ms));

// ---- o que vai impresso no papel ----
export function pauta(g,x0,x1,base,meio,f=1,curta=false){ // curta: só a base e a linha do meio
  const L=(y,a,w,d=[])=>{g.strokeStyle=`rgba(${LI},${a*f})`;g.lineWidth=w;g.setLineDash(d);g.beginPath();g.moveTo(x0,round(y)+.5);g.lineTo(x1,round(y)+.5);g.stroke()};
  g.fillStyle=`rgba(150,110,185,${.085*f})`;g.fillRect(x0,base-meio,x1-x0,meio);
  if(!curta){L(base-2.28*meio,.2,1);L(base+1.28*meio,.2,1)}L(base-meio,.42,1,[6,5]);L(base,.72,1.6);g.setLineDash([]);
}
export function desenhaModelo(g,tr,cor,larg){
  g.strokeStyle=g.fillStyle=cor;g.lineWidth=larg;g.lineCap=g.lineJoin='round';
  for(const t of tr){const P=caminhoTodo(t);g.beginPath();if(P.length<2||t.tipo==='d'){g.arc(P[0][0],P[0][1],larg*.72,0,7);g.fill();continue}P.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.stroke()}
}
export function setas(g,tr,meio){ // números na ordem dos traços e setas no caminho
  const k=min(1,meio/60),R=10*k+2,usados=[];
  tr.forEach((t,n)=>{
    const P=caminhoTodo(t);let s=0,alvo=meio*.42;
    g.strokeStyle=`rgba(${LI},.95)`;g.lineWidth=1.8;
    for(let i=2;i<P.length-1;i++){s+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(s<alvo)continue;alvo+=meio*1.05;
      const a=Math.atan2(P[i][1]-P[i-2][1],P[i][0]-P[i-2][0]),z=5.5*k+1.5;g.beginPath();g.moveTo(P[i][0]-z*Math.cos(a-.62),P[i][1]-z*Math.sin(a-.62));g.lineTo(P[i][0],P[i][1]);g.lineTo(P[i][0]-z*Math.cos(a+.62),P[i][1]-z*Math.sin(a+.62));g.stroke()}
    let [x,y]=P[0];if(P.length>3){const a=Math.atan2(P[3][1]-P[0][1],P[3][0]-P[0][0]);x-=Math.cos(a)*R*1.15;y-=Math.sin(a)*R*1.15}else y-=R*1.7;
    while(usados.some(u=>Math.hypot(u[0]-x,u[1]-y)<R*1.9))x-=R*1.2;usados.push([x,y]);
    g.fillStyle='#d9a441';g.beginPath();g.arc(x,y,R,0,7);g.fill();g.fillStyle='#1d1428';g.font=`700 ${round(12*k+3)}px Barlow,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(n+1,x,y+.5);
  });
}
const pontoInicial=(g,p,m)=>{g.fillStyle='#d9a441';g.beginPath();g.arc(p[0],p[1],max(3.5,m*.075),0,7);g.fill()};
const tela=c=>c.tela||=emTela(compoe(c.txt),c);
function fantasma(g,c){ // o modelo encaixado em cima da letra escrita, para comparar
  const r=c.r,m=c.meio;if(!r?.letras?.length||r.perdido)return;const M=compoe(c.txt),pior=r.dicas[0]?.l,um=r.letras.length===1,K=Math.tan((c.incl||0)*Math.PI/180);
  for(const l of r.letras){if(!l.a||l.falta||!(l.nota<76||l.i===pior||um&&l.nota<92))continue;
    const X=p=>{const u=l.cx+(p[0]/MEIO-l.mx)*l.a[0],v=l.cy+(p[1]/MEIO-l.my)*l.a[1];return[c.x+(u+v*K)*m,c.base-v*m]};
    g.strokeStyle=g.fillStyle=`rgba(${LI},.62)`;g.lineWidth=max(1.8,m*.045);g.beginPath();
    for(const t of M.tracos){let ab=false;for(const s of t.segs)for(const p of s){if(p[2]!==l.i){ab=false;continue}const [x,y]=X(p);g[ab?'lineTo':'moveTo'](x,y);if(!ab&&t.tipo==='d')g.lineTo(x+.1,y);ab=true}}g.stroke()}
}
function imprimeCampo(g,c,ativo){
  if(c.modo==='tracar'&&!c.r)desenhaModelo(g,tela(c),`rgba(${LI},${c.guia??.34})`,max(2.5,c.meio*.1));
  if(c.modo==='tracar'&&c.r){desenhaModelo(g,tela(c),`rgba(${LI},.2)`,max(2,c.meio*.07));g.strokeStyle='rgba(204,82,55,.34)';g.lineWidth=max(5,c.meio*.17);let a=null;for(const p of c.r.desvio||[]){if(p&&p[2]>.125&&a){g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(p[0],p[1]);g.stroke()}a=p||null}}
  else if(c.r)fantasma(g,c);
  if(ativo&&!c.r){if(c.setas)setas(g,tela(c),c.meio);else pontoInicial(g,caminhoTodo(tela(c)[0])[0],c.meio)}
  if(c.r){const n=c.r.nota;g.font=`700 ${min(24,max(15,c.meio*.34))}px Goldman,sans-serif`;g.textAlign='right';g.textBaseline='alphabetic';g.fillStyle=corNota(n);g.fillText(n,c.x+c.larg+c.meio*.55,c.base-c.meio*2.28+min(24,c.meio*.34)*.8)}
}
export function imprimeFolha(app,ex){
  app.folha.imprime((g,w,h)=>{
    for(const l of ex.linhas){
      if(l.tapada)continue;pauta(g,l.x0??22,l.x1??w-22,l.base,l.meio,l.modelo&&!l.rots?.6:1);
      for(const [t,x] of l.rots||(l.rot?[[l.rot,26]]:[])){g.font='600 15px Barlow,sans-serif';g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle='rgba(91,77,105,.95)';g.fillText(t,x+4,l.base-2.28*l.meio-6)}
      if(l.dito){const t=min(30,l.meio*.72);g.font=`600 ${t}px Barlow,sans-serif`;g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle='#241a30';g.fillText(l.dito,l.x??34,l.base-2.28*l.meio-t*.45)}
      if(l.modelo&&!l.semModelo)desenhaModelo(g,emTela(compoe(l.modelo.txt),l.modelo),l.modelo.cor||`rgba(${LI},.95)`,max(1.8,l.modelo.meio*.062));
    }
    for(const c of ex.campos)if(!c.linha?.tapada)imprimeCampo(g,c,c===ex.ativo);
    ex.extra?.(g,w,h);
  });
}

// ---- espera a pessoa escrever um campo ----
function escrito(app,c,prox){
  const {folha,cfg}=app,raio=()=>(cfg.borracha||2.4)*folha.mm;let rel=0,ok,t0=0;
  const meus=()=>folha.tracos.slice(c.ini).filter(t=>!t.demo),nota=V=>avalia(c,V||meus(),{raio:raio(),forcaMedia:DD.perfil().forcaMedia||0});
  const acaba=(V,r)=>{clearTimeout(rel);ok({V,r:r||nota(V),seg:t0?(performance.now()-t0)/1000:0})};
  const confere=insiste=>{ // parece completo: só fecha se a última letra existe
    const r=nota();if(!r)return;const u=r.letras?.at(-1);if(!insiste&&(r.perdido||u?.falta)&&c.txt.length>1){rel=setTimeout(()=>confere(true),2600);return}acaba(meus(),r)};
  const tenta=()=>{clearTimeout(rel);const n=completo(c,meus(),raio());if(n)rel=setTimeout(()=>confere(false),n===2?c.txt.length>1?1050:640:c.txt.length>1?2100:1500)};
  folha.aoDescer=tr=>{clearTimeout(rel);t0||=performance.now();const p=tr.pts[0];
    if(prox&&p&&meus().length>1&&prox.linha===c.linha&&p[0]>prox.x-prox.meio*.6){const V=meus().filter(t=>t!==tr);if(completo(c,V,raio())){prox.ini=folha.tracos.indexOf(tr);acaba(V)}}};
  folha.aoTerminar=(tr,v)=>{app.contaRisco(tr,v);if(meus().length)tenta()};
  if(meus().length&&!folha.vivo)tenta(); // já escreveu enquanto a folha se preparava
  app.pronto=()=>{if(meus().length)confere(true)};
  app.refaz=()=>{clearTimeout(rel);if(meus().length){folha.tracos.length=c.ini;folha.refaz()}else ok({volta:true})};
  app.desfaz=()=>{clearTimeout(rel);if(folha.tracos.length>c.ini){folha.desfaz();if(meus().length)tenta()}};
  return app.espera(new Promise(r=>ok=r)).finally(()=>{clearTimeout(rel);folha.aoDescer=null;folha.aoTerminar=(tr,v)=>app.contaRisco(tr,v);app.pronto=app.refaz=app.desfaz=null});
}
export async function demonstra(app,c,{ritmo=.85,some=true}={}){
  const {folha}=app;app.boneco.quem=app.minaDe();
  const foi=await app.espera(folha.mostraEscrita(tela(c),{meio:c.meio,ritmo,forca:.5,boneco:app.boneco,id:app.minaDe()}));
  if(some){if(foi)await app.espera(espera(420));folha.tira(t=>t.demo)}return foi;
}

// frase curta sobre o que saiu bem, quando não há o que corrigir
function elogio(r){const p=r.partes;if(r.nota>=95)return'Igual ao modelo.';const V=[[p.linha,'Bem apoiada na linha.'],[p.tamanho,'Tamanho certo.'],[p.inclinacao,'Hastes paralelas.'],[p.espaco,'Espaço regular entre as letras.'],[p.forma,'Forma muito próxima do modelo.']].filter(x=>x[0]!==undefined).sort((a,b)=>b[0]-a[0]);return V[0]?.[1]||'Letra lida sem dúvida.'}
export const falaDe=r=>r.dicas[0]&&(r.nota<93||r.dicas[0].peso>2)?r.dicas[0].texto:elogio(r);

// percorre os campos da folha, um por um
export async function percorre(app,ex,{aoResultado,antes,ver=true}={}){
  const R=[];app.ex=ex;
  for(let k=0;k<ex.campos.length;k++){
    const c=ex.campos[k];c.ini??=app.folha.tracos.length;ex.ativo=c;await antes?.(c,k);app.folha.livre(()=>imprimeFolha(app,ex));
    app.ver=ver?async()=>{if(!app.folha.vivo)await demonstra(app,c).catch(()=>{})}:null;
    const e=await escrito(app,c,ex.campos[k+1]);app.ver=null;
    if(e.volta){delete c.ini;if(k){const a=ex.campos[k-1];app.folha.tracos.length=a.ini;app.folha.refaz();delete a.r;R.pop();k-=2}else k--;continue}
    const r=c.r=e.r;r.modo=c.modo;app.anota(c,r,e);R.push(r);app.seq=r.nota>=78?(app.seq||0)+1:0;
    ex.ativo=ex.campos[k+1]||null;
    const mostra=()=>{app.placar(r.nota,falaDe(r));imprimeFolha(app,ex);if(!app.folha.vivo)danca(app.folha,c,r,app.som,{seq:min(app.seq,14)})};
    app.folha.livre(mostra);await aoResultado?.(c,r,k);
  }
  ex.ativo=null;return R;
}
export const media=V=>V.length?V.reduce((s,v)=>s+v,0)/V.length:0;

// ---- montagem das folhas ----
const larg=(t,meio)=>compoe(t).largura*meio/MEIO;
export function folhaLetra(app,ch,{nivel=0}={}){
  const {w,h,mm}=app.folha,incl=app.cfg.incl||0,M=22,deitada=w>h*1.35,L=[],campos=[];
  // cada grupo: rótulo, modo, quantas letras; o modelo ocupa a primeira casa da cópia
  const n=nivel>=4?[1,3,4]:nivel>=2?[2,3,4]:[3,3,4],G=[['Trace por cima','tracar',n[0]],['Copie','copiar',n[1]+1],['Agora de memória','memoria',n[2]]];
  const linhas=deitada?[[G[0],G[1]],[G[2]]]:G.map(g=>[g]),cols=max(...linhas.map(l=>l.reduce((s,g)=>s+g[2],0)));
  let meio=min((app.cfg.meioLetra||13)*mm,(h-30*linhas.length)/(4.02*linhas.length));const cel=()=>max(2.25*meio,larg(ch,meio)+1.2*meio);
  while(cel()*cols+M*2>w&&meio>22)meio*=.97;
  const cw=min((w-2*M)/cols,cel()*1.25),alt=h/linhas.length;
  linhas.forEach((gs,i)=>{
    const l={base:round(i*alt+(alt-3.56*meio+14)/2+2.28*meio),meio,rots:[]};L.push(l);let k=0;
    for(const [rot,modo,q] of gs){l.rots.push([rot,M+cw*k]);for(let j=0;j<q;j++,k++){const x=M+cw*k+(cw-larg(ch,meio))/2;
      if(modo==='copiar'&&!j)l.modelo={txt:ch,x,base:l.base,meio,incl};else campos.push({txt:ch,x,larg:larg(ch,meio),base:l.base,meio,incl,modo,linha:l,guia:[.42,.27,.13][j+3-n[0]],setas:modo==='tracar'&&!j})}}
  });
  return{linhas:L,campos,ch};
}
export function quebra(txt,w,meio){const R=[];let a='';for(const p of txt.split(' ')){const b=a?a+' '+p:p;if(a&&larg(b,meio)>w){R.push(a);a=p}else a=b}if(a)R.push(a);return R}
export function folhaTexto(app,txt,{mmMeio,modo='copiar',vezes=1,escala=.62,memoria=false}={}){
  const {w,h,mm}=app.folha,incl=app.cfg.incl||0,M=34;let meio=(mmMeio||app.cfg.meioPalavra||7)*mm,V;
  const dita=modo==='ditado',alt=()=>(modo==='copiar'?3.72*escala:dita?1.05:0)*meio+3.95*meio*vezes+(memoria?4.25*meio:0);
  for(;;){V=Array.isArray(txt)?txt:quebra(txt,w-2*M,meio);if(V.length*alt()<=h-16&&V.every(l=>larg(l,meio)<=w-2*M)||meio<=17)break;meio*=.96}
  const cabe=max(1,floor((h-16)/alt())),pag=[];
  for(let i=0;i<V.length;i+=cabe){
    const L=[],campos=[],P=V.slice(i,i+cabe),sobra=max(0,(h-16-P.length*alt())/(P.length+1));let y=8+sobra;
    for(const t of P){
      if(modo==='copiar'){const m=meio*escala;y+=2.35*m;L.push({base:y,meio:m,modelo:{txt:t,x:M,base:y,meio:m,incl}});y+=1.37*m}
      for(let v=0;v<vezes+(memoria?1:0);v++){const mem=memoria&&v===vezes;y+=(dita?3.5:mem?2.75:2.45)*meio;const l={base:y,meio,rot:mem?'Agora de memória':'',dito:dita?t:''};L.push(l);campos.push({txt:t,x:M,larg:larg(t,meio),base:y,meio,incl,modo:mem||dita?'memoria':modo,linha:l});y+=1.5*meio}
      y+=sobra;
    }
    pag.push({linhas:L,campos});
  }
  return pag;
}

// três palavras: modelo, cópia e memória lado a lado (em pé, o modelo fica em cima)
export function folhaPares(app,P){
  const {w,h,mm}=app.folha,incl=app.cfg.incl||0,M=26,deitada=w>h*1.35,cols=deitada?3:2,cw=(w-2*M)/cols,altL=deitada?4.05:6.9,alt=(h-14)/P.length,L=[],campos=[];
  const meio=min((app.cfg.meioPalavra||7)*mm*1.5,(alt-6)/altL,(cw-34)/max(...P.map(p=>larg(p,1)))),x=M+8;
  P.forEach((txt,i)=>{
    const topo=14+i*alt+(alt-altL*meio)/2,m=meio*.62,base=round(topo+(deitada?2.55:2.35*.62+1.37*.62+2.9)*meio),l={base,meio,rots:deitada&&i?[]:deitada?[['Modelo',M-4],['Copie',M+cw],['De memória',M+2*cw]]:[['Copie',M-4],['De memória',M+cw]]};
    const mod=deitada?l:{base:topo+2.35*m,meio:m};mod.modelo={txt,x,base:mod.base,meio:deitada?meio:m,incl};if(!deitada)L.push(mod);L.push(l);
    const a=x+(deitada?cw:0),o={txt,larg:larg(txt,meio),base,meio,incl,linha:l,mod};campos.push({...o,x:a,modo:'copiar'},{...o,x:a+cw,modo:'memoria',tapa:[0,base-3.1*meio,a+cw-16,base+1.6*meio]});
  });
  return{linhas:L,campos};
}

// ---- exercícios ----
const LEMBRA={abre:'feche a volta',laco:'abra a laçada',alto:'pare na linha',baixo:'suba até a linha',voa:'apoie na linha de baixo',fura:'não fure a linha de baixo',curta:'desça mais a perna',sentido:'gire para a esquerda',ordem:'siga a ordem dos traços',falta:'não esqueça o pingo, a barra ou o acento'};
export async function treinaLetra(app,ch,{ver=true}={}){
  const nv=DD.nivelDe(DD.letra(ch)),f=/[a-z]/.test(ch)&&T.familia(ch),ex=folhaLetra(app,ch,{nivel:nv});
  const [m]=Object.entries(DD.letra(ch)?.erros||{}).filter(x=>x[1]>=1.3&&LEMBRA[x[0]]).sort((a,b)=>b[1]-a[1]);
  app.titulo(`Letra ${ch}`,m?`Hoje, cuide de uma coisa: ${LEMBRA[m[0]]}.`:f?`${f.nome}: ${f.fala[0].toLowerCase()+f.fala.slice(1)}`:'Da linha de cima até a linha de baixo. Siga os números e as setas.');
  app.folha.limpa();imprimeFolha(app,ex);
  const R=await percorre(app,ex,{antes:async(c,k)=>{
    if(!k&&ver){ex.ativo=null;imprimeFolha(app,ex);await demonstra(app,c);ex.ativo=c}
    if(c.modo==='memoria'){if(!ex.tapou){await app.espera(espera(app.folha.vivo?0:950));tapa(app,ex,c.linha)}}else if(ex.tapou)destapa(app,ex);
  }});
  destapa(app,ex);return fecha(app,R,{ch});
}
function tapa(app,ex,fica){ // esconde o que já foi feito, para escrever de cabeça
  ex.tapou=true;app.folha.efeito?.();const M=app.folha.motor,d=app.folha.d,alto=min(...ex.linhas.filter(l=>l===fica).map(l=>l.base-2.28*l.meio-24));
  for(const l of ex.linhas)if(l!==fica&&l.base<fica.base)l.tapada=true;M.esconde=[0,0,app.folha.w*d,alto*d];imprimeFolha(app,ex);app.som.vira();app.fala('O modelo saiu. Escreva como você lembra.');
}
function destapa(app,ex){ex.tapou=false;for(const l of ex.linhas)l.tapada=false;app.folha.motor.esconde=[0,0,0,0];imprimeFolha(app,ex)}
export async function treinaPalavras(app,P){
  const {folha}=app,M=folha.motor,ex=folhaPares(app,P.map(limpaTexto));folha.limpa();imprimeFolha(app,ex);
  const R=await percorre(app,ex,{
    antes:async c=>{if(c.modo!=='memoria'){c.mod.semModelo=false;M.esconde=[0,0,0,0];return}await app.espera(espera(folha.vivo?0:900));folha.efeito?.();c.mod.semModelo=true;M.esconde=c.tapa.map(v=>v*folha.d);app.som.vira();app.fala('Agora sem olhar o modelo.')},
    aoResultado:c=>{if(c.modo==='memoria'){c.mod.semModelo=false;M.esconde=[0,0,0,0];folha.livre(()=>imprimeFolha(app,ex))}}});
  return fecha(app,R,{txt:P});
}
export async function treinaTexto(app,txt,op={}){
  txt=Array.isArray(txt)?txt.map(limpaTexto):limpaTexto(txt);const pag=folhaTexto(app,txt,op);let R=[];
  for(const ex of pag){
    app.folha.limpa();imprimeFolha(app,ex);
    R.push(...await percorre(app,ex,{antes:async c=>{if(c.modo==='memoria'){if(!ex.tapou){await app.espera(espera(app.folha.vivo?0:1100));tapa(app,ex,c.linha)}}else if(ex.tapou)destapa(app,ex)}}));
    destapa(app,ex);op.aoFim?.(ex);if(ex!==pag.at(-1))await app.espera(espera(1300));
  }
  return op.direto?{nota:round(media(R.map(r=>r.nota))),R,txt}:fecha(app,R,{txt});
}
// fim da folha: média, dica principal e escolha de repetir ou seguir
async function fecha(app,R,{ch,txt}){
  const copia=R.filter(r=>r.modo!=='tracar'),V=copia.length?copia:R,m=round(media(V.map(r=>r.nota))),cont={};
  for(const r of R)for(const d of r.dicas.slice(0,2)){const k=d.texto;(cont[k]||=[0,d])[0]+=d.peso}
  const d=Object.values(cont).sort((a,b)=>b[0]-a[0])[0]?.[1];
  app.placar(m,m>=90&&!d?'Folha limpa. Pode seguir.':d?d.texto:'Pode seguir.',true);
  await app.espera(espera(500));
  const q=await app.escolhe([{id:'segue',t:'Seguir',ouro:true,auto:m>=80?4200:0},{id:'repete',t:'Repetir'}]);
  return{nota:m,R,ch,txt,repete:q==='repete',dica:d};
}
