// Quatro jogos de traço. Todos usam a mesma folha, o mesmo lápis e a mesma avaliação dos exercícios.
import {compoe,emTela,caminhoTodo,MEIO} from './modelo.js';
import {simula} from './mao.js';
import * as T from './conteudo.js';
import {pauta,desenhaModelo,imprimeFolha,percorre,espera,media,corNota} from './treino.js';
import {danca,faisca,pintaFaiscas,calmo} from './boneco.js';
import {sorteio} from './lapis.js';
import {avalia} from './avalia.js';
const {min,max,hypot,PI,sin,cos,round,abs,floor}=Math,entre=(v,a,b)=>v<a?a:v>b?b:v;

function roda(app,quadro){ // laço de animação que convive com a caneta; acaba quando quadro devolve algo
  const {folha}=app,g=folha.g;let rq=0,fim=false;folha.efeito?.();folha.cima.hidden=false;
  return app.espera(new Promise(ok=>{let a=0,t0=0;const q=t=>{if(fim)return;t0||=t;const dt=min(.05,(t-(a||t))/1000);a=t;g.clearRect(0,0,folha.w,folha.h);const r=quadro(g,dt,(t-t0)/1000);if(r!==undefined)return ok(r);rq=requestAnimationFrame(q)};rq=requestAnimationFrame(q)}))
    .finally(()=>{fim=true;cancelAnimationFrame(rq);g.clearRect(0,0,folha.w,folha.h);folha.cima.hidden=true});
}
function centra(app,txt,maxMM=14,ocupa=.84){ // uma palavra só, grande, no meio da folha
  const {w,h,mm}=app.folha,L=compoe(txt).largura/MEIO,meio=min(maxMM*mm,w*ocupa/L,h/4.9);
  return{txt,x:(w-L*meio)/2,larg:L*meio,base:h/2+meio*.55,meio,incl:app.cfg.incl||0,modo:'tracar'};
}
const pena=app=>{const v=app.folha.vivo;if(!v||v.ap)return null;return v.tr.pts.at(-1)};

// ---------- Vaga-lume: siga a luz no escuro e descubra a palavra ----------
export async function vagalume(app,{palavras,rodadas=3,nivel=0}={}){
  const {folha,som}=app,P=palavras||T.palavrasCom([...'aeo'],{n:rodadas,min:4,max:5+min(3,nivel)}),R=[];
  for(let k=0;k<rodadas;k++){
    const c=centra(app,P[k]),S=simula(emTela(compoe(c.txt),c),{meio:c.meio,ritmo:(.46+.12*k)*(1+nivel*.13),hz:120}),m=c.meio;
    folha.limpa();folha.imprime((g,w)=>pauta(g,22,w-22,c.base,m));
    app.titulo('Vaga-lume',k?`Palavra ${k+1} de ${rodadas}. A luz anda mais rápido.`:'Encoste a ponta na luz e vá junto com ela.');app.marcha(k,rodadas);
    let i=0,u=0,vai=false,solta=false,luz=.55,tempo=0,perto=0,vx=S[0].pts[0].x,vy=S[0].pts[0].y,arma=0;const T0=[];
    // distância percorrida em cada traço, para iluminar só um pedaço à frente
    const acha=(p,t)=>{let a=0,b=p.length-1;while(a<b){const q=a+b>>1;p[q].t-p[0].t<t?a=q+1:b=q}return a};
    await roda(app,(g,dt,t)=>{
      const s=S[i],pts=s?.pts,pe=pena(app);
      if(!s){T0[0]??=t;const f=(t-T0[0])/1.1;noite(g,folha,vx,vy-m*1.4*f,m*(2+f*14),.93*(1-f));if(f<1)inseto(g,vx+sin(t*3)*m*.3,vy-m*1.6*f,m,t,1);return f>=1?1:undefined}
      const dur=pts.at(-1).t-pts[0].t,j=acha(pts,u),q=pts[j],d=pe?hypot(pe[0]-q.x,pe[1]-q.y):1e9;
      if(solta){if(!folha.vivo)solta=false}
      else if(!vai){if(pe&&d<m*.62){vai=true;som?.nota(76,{vol:.14,dur:.5})}}
      if(vai){const n=entre(1-(d-m*.2)/(m*.62),0,1);tempo+=dt;perto+=dt*n;u+=dt*(pe?.12+.88*n:0);luz+=(n-luz)*min(1,dt*5);
        arma+=dt*n;if(arma>.62){arma=0;som?.nota([72,74,76,79,81,84][floor(t*1.6)%6],{vol:.05+.06*luz,dur:.6})}
        if(u>=dur){i++;u=0;vai=false;solta=!!folha.vivo;if(S[i])som?.nota(79,{vol:.12,dur:.5})}
      }
      const al=S[i]?S[i].pts[acha(S[i].pts,u)]:q;vx+=(al.x-vx)*min(1,dt*(vai?40:7));vy+=(al.y-vy)*min(1,dt*(vai?40:7));
      app.alvo={x:al.x,y:al.y,s:i,vai};noite(g,folha,vx,vy,m*(1.7+1.5*luz),.93);
      if(S[i]){const p=S[i].pts,a=acha(p,u);let L=0,k0=a;g.lineCap='round';g.lineWidth=m*.1;
        for(let z=a+3;z<p.length&&L<m*1.7;z+=3){L+=hypot(p[z].x-p[k0].x,p[z].y-p[k0].y);g.strokeStyle=`rgba(116,73,143,${.75*(1-L/(m*1.8))})`;g.beginPath();g.moveTo(p[k0].x,p[k0].y);g.lineTo(p[z].x,p[z].y);g.stroke();k0=z}}
      const f=vai?0:m*.16;inseto(g,vx+sin(t*4)*f,vy-(vai?0:m*.1)+cos(t*5)*f,m,t,luz);
      app.placar(round(100*(tempo?perto/tempo:0)),null);
    });
    const pct=round(100*perto/max(.1,tempo)),r=avalia(c,folha.tracos)||{letras:[],trilha:[],nota:0,partes:{},dicas:[]};c.r=r;r.modo='tracar';R.push(pct);
    if(r.letras.length&&!r.perdido)app.anota(c,{...r,nota:round((pct+r.nota)/2)},{V:folha.tracos,seg:tempo});
    app.placar(pct,`Você escreveu “${c.txt}” com ${pct}% de luz.`);await danca(folha,c,r,som);await app.espera(espera(1100));
  }
  const m=round(media(R));return{jogo:'vaga',pontos:m,unidade:'% de luz',frase:m>=85?'A luz não apagou nenhuma vez.':m>=60?'Você ficou perto da luz quase o tempo todo.':'Vá mais devagar: a luz espera por você.'};
}
function noite(g,f,x,y,r,a){
  if(a<=0)return;g.fillStyle=`rgba(17,10,30,${a})`;g.fillRect(0,0,f.w,f.h);const m=g.createRadialGradient(x,y,0,x,y,r);
  for(const [k,b] of [[0,1],[.4,.97],[.62,.74],[.82,.32],[1,0]])m.addColorStop(k,`rgba(0,0,0,${b})`);g.globalCompositeOperation='destination-out';g.fillStyle=m;g.beginPath();g.arc(x,y,r,0,7);g.fill();
  g.globalCompositeOperation='source-over';g.fillStyle=`rgba(240,190,90,${.16*a})`;g.beginPath();g.arc(x,y,r*.98,0,7);g.fill(); // luz quente
}
function inseto(g,x,y,m,t,luz){
  const s=m/44,b=sin(t*46)*.5;g.save();g.translate(x,y-m*.02);
  g.fillStyle=`rgba(240,202,108,${.16+.2*luz})`;g.beginPath();g.arc(0,0,(20+6*sin(t*6))*s,0,7);g.fill();
  g.fillStyle='rgba(244,236,221,.75)';for(const l of [-1,1]){g.save();g.rotate(l*(.7+b));g.beginPath();g.ellipse(0,-13*s,4.6*s,10*s,0,0,7);g.fill();g.restore()}
  g.fillStyle='#2b2036';g.beginPath();g.ellipse(0,-4*s,4*s,5.5*s,0,0,7);g.fill();g.fillStyle='#f0ca6c';g.beginPath();g.ellipse(0,4*s,5*s,7*s,0,0,7);g.fill();g.restore();
}

// ---------- Corda bamba: o corredor aperta a cada travessia ----------
export async function corda(app,{ate=8}={}){
  const {folha,som}=app;let vidas=3,pontos=0,feitas=0;
  for(let k=0;k<ate&&vidas>0;k++){
    const txt=T.sorteia(T.CORDAS[k]),c=centra(app,txt,[20,18,17,17,15,14,12,11][k],.84),m=c.meio,larg=max(12,m*[.42,.37,.33,.3,.27,.25,.23,.21][k]),P=caminhoTodo(emTela(compoe(txt),c)[0]),N=P.length;
    let at=0,soma=0,n=0,cai=0,ok=null,F=null,fT=0,larga=false;
    const pinta=()=>folha.imprime((g,w,h)=>{
      g.fillStyle='#35214c';g.fillRect(0,0,w,h);const r=sorteio(k+9);for(let i=0;i<70;i++){g.fillStyle=`rgba(240,202,108,${.12+.4*r()})`;g.beginPath();g.arc(r()*w,r()*h,.8+1.4*r(),0,7);g.fill()}
      g.lineCap=g.lineJoin='round';const risca=(cor,l)=>{g.strokeStyle=cor;g.lineWidth=l;g.beginPath();P.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.stroke()};
      risca('#d9a441',larg+4);risca('#f6f2e8',larg);
      for(const [q,cor] of [[P[0],'#f6f2e8'],[P[N-1],'#f0ca6c']]){g.fillStyle='#d9a441';g.beginPath();g.arc(q[0],q[1],larg*.5+9,0,7);g.fill();g.fillStyle=cor;g.beginPath();g.arc(q[0],q[1],larg*.5+6,0,7);g.fill()}
      if(at>0){g.fillStyle='#a03019';g.beginPath();g.arc(P[at][0],P[at][1],6,0,7);g.fill()}
    });
    app.alvo={P,larg};folha.limpa();pinta();app.titulo('Corda bamba',k?'O corredor apertou. Não encoste na borda.':'Saia do círculo claro e chegue ao dourado sem encostar na borda.');app.marcha(k,ate);app.vidas(vidas);
    folha.aoDescer=null;
    const segue=(tr,q)=>{
      if(ok||larga)return;const ini=at;let b=1e9,z=at;
      if(tr.pts.length===1){const d=hypot(q[0]-P[at][0],q[1]-P[at][1]);if(d>larg*.5+16){larga=true;app.fala(at?'Continue do ponto vermelho.':'Comece no círculo claro.');return}}
      for(let i=max(0,ini-40);i<min(N,ini+40);i++)b=min(b,hypot(q[0]-P[i][0],q[1]-P[i][1])); // longe do caminho?
      for(let i=ini,v=1e9;i<min(N,ini+16);i++){const d=hypot(q[0]-P[i][0],q[1]-P[i][1]);if(d<v-1){v=d;z=i}} // avanço: na haste que sobe e desce, vale a primeira passagem
      at=max(at,z);const fora=hypot(q[0]-P[0][0],q[1]-P[0][1])<larg*.5+7||hypot(q[0]-P[N-1][0],q[1]-P[N-1][1])<larg*.5+7;
      n++;soma+=min(1,b/(larg/2));
      if(b>larg/2+1&&!fora){vidas--;cai++;larga=true;tr.id='cobre';app.vidas(vidas);som?.para();som?.baixo();setTimeout(()=>{folha.termina();folha.refaz();at=max(0,at-3);const l=P[at][2];while(at>0&&P[at-1][2]===l&&at%12)at--;pinta();if(vidas<=0)ok=false},0);return}
      if(at>=N-3||at>N*.8&&hypot(q[0]-P[N-1][0],q[1]-P[N-1][1])<larg*.5+5)ok=true;
    };
    folha.aoAndar=segue;folha.aoTerminar=(tr,v)=>{larga=false;app.contaRisco(tr,v)};
    const r=await roda(app,(g,dt,t)=>{
      if(ok===true){if(!F){F=faisca(26,P[N-1][0],P[N-1][1],k+5,1.2);fT=t;folha.aoAndar=null;som?.sobe(.95)}pintaFaiscas(g,F,t-fT);if(t-fT>1.1)return true;return}
      if(ok===false)return false;
      const q=P[at],p=(t*1.1)%1;g.strokeStyle=`rgba(217,164,65,${1-p})`;g.lineWidth=2.5;if(!folha.vivo){g.beginPath();g.arc(q[0],q[1],larg*.5+8+p*16,0,7);g.stroke()}
    }).finally(()=>{folha.aoAndar=null;folha.aoTerminar=(tr,v)=>app.contaRisco(tr,v)});
    if(r){feitas++;const p=round(100*(1-soma/max(1,n)*.6));pontos+=p;app.placar(pontos,`Travessia ${k+1} feita.`);await app.espera(espera(450))}
  }
  return{jogo:'corda',pontos,unidade:'pontos',frase:feitas>=ate?'Você atravessou todas as cordas.':feitas?`Você atravessou ${feitas} ${feitas>1?'cordas':'corda'} de ${ate}.`:'A corda pede calma: vá devagar no começo.'};
}

// ---------- Relâmpago: a palavra pisca e some ----------
export async function relampago(app,{rodadas=5,nivel=0}={}){
  const {folha,som}=app,R=[],usadas=[];
  for(let k=0;k<rodadas;k++){
    const [p]=T.palavrasCom([T.sorteia(T.ORDEM.slice(0,20)),T.sorteia([...'aeou'])],{n:1,min:3+floor(k/2),max:5+k,fora:usadas});usadas.push(p);
    const {w,h,mm}=folha,c=centra(app,p,9,.8),l={base:c.base,meio:c.meio},dur=max(.55,1.5-.17*k-.08*nivel);c.modo='memoria';c.linha=l;const ex={linhas:[l],campos:[c]};
    folha.limpa();imprimeFolha(app,ex);app.titulo('Relâmpago',`Palavra ${k+1} de ${rodadas}. Olhe para a folha.`);app.marcha(k,rodadas);folha.trava=true;
    try{
      await app.espera(espera(900));som?.nota(43,{vol:.4,dur:1.4});const raio=ziguezague(w*.82,0,c.base-c.meio*2.6,k+3);
      const M=emTela(compoe(p),c),calma=calmo();
      await roda(app,(g,dt,t)=>{
        if(!calma&&t<.34){g.fillStyle=`rgba(255,250,235,${t<.07||t>.14&&t<.2?.85:.25*(1-t/.34)})`;g.fillRect(0,0,w,h);g.strokeStyle='#d9a441';g.lineWidth=5;g.lineJoin='round';g.beginPath();raio.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));g.stroke()}
        const a=min(1,(t-.05)*12,(dur+.12-t)*8);if(a>0){g.globalAlpha=a;desenhaModelo(g,M,'#5c3d7c',max(3,c.meio*.085));g.globalAlpha=1}
        if(t>dur+.12)return 1;
      });
    }finally{folha.trava=false}
    app.fala('Escreva a palavra que passou.');
    const [r]=await percorre(app,ex,{ver:false});R.push(r.nota);
    if(r.nota<62){folha.imprime((g,W)=>{pauta(g,22,W-22,c.base,c.meio);desenhaModelo(g,emTela(compoe(p),{...c,base:c.base-c.meio*3.1>c.meio*1.6?c.base-c.meio*3.1:c.base,meio:c.meio*.7}),'rgba(116,73,143,.9)',c.meio*.05)});app.placar(r.nota,`A palavra era “${p}”.`)}
    await app.espera(espera(1700));
  }
  const m=round(media(R));return{jogo:'raio',pontos:m,unidade:'de média',frase:m>=85?'Memória e mão afiadas.':m>=65?'A forma já sai de cabeça.':'Treine as letras que falharam e volte.'};
}
function ziguezague(x,y0,y1,s){const P=[[x,y0]];for(let i=1;i<6;i++)P.push([x+(i%2?-1:1)*(18+((s*37+i*53)%26))-i*9,y0+(y1-y0)*i/6]);P.push([x-60,y1]);return P}

// ---------- Laços: cada crista toca a próxima nota; altura errada desafina ----------
export const PADROES=[{id:'e',nome:'laçadas baixas',alvo:[1]},{id:'l',nome:'laçadas altas',alvo:[2.28]},{id:'u',nome:'ondas',alvo:[1]},{id:'el',nome:'baixa e alta',alvo:[1,2.28]}];
export async function lacos(app,{padrao=0,melodia,curto=false}={}){
  const {folha,som}=app,p=PADROES[padrao],mel=melodia||T.sorteia(T.MELODIAS),N=curto?min(mel.notas.length,14):mel.notas.length*2,nota=i=>mel.notas[i%mel.notas.length];
  const {w,h,mm}=folha,meio=min(10*mm,h/(p.alvo.includes(2.28)?8.4:6.2)),alt=(p.alvo.includes(2.28)?3.1:2.15)*meio,q=max(1,floor((h-34)/alt)),B=Array.from({length:q},(_,i)=>30+(p.alvo.includes(2.28)?2.45:1.35)*meio+i*alt);
  const ex=p.id.repeat(p.id.length>1?2:4),M=emTela(compoe(ex),{x:34,base:B[0],meio,incl:app.cfg.incl||0}),C=[],F=[];let sub=false,yx=0,xx=0,tx=0,b=B[0],cor=[];
  folha.limpa();folha.imprime((g,W)=>{for(const y of B)pauta(g,22,W-22,y,meio,1,!p.alvo.includes(2.28));desenhaModelo(g,M,'rgba(116,73,143,.36)',max(2.5,meio*.1))});
  app.titulo('Laços',`${mel.nome}: faça ${p.nome} sem parar. Cada topo toca uma nota.`);app.marcha(0,N);
  folha.aoDescer=tr=>{const u=tr.pts[0];if(!u)return;b=B.reduce((a,y)=>abs(y-meio*.5-u[1])<abs(a-meio*.5-u[1])?y:a);sub=false;yx=u[1];xx=u[0]};
  folha.aoAndar=(tr,u)=>{
    if(C.length>=N)return;
    if(sub){if(u[1]<yx){yx=u[1];xx=u[0];tx=u[5]}else if(u[1]>yx+meio*.2){sub=false;const alto=(b-yx)/meio;
      if(alto>.45){const al=p.alvo.length>1?(alto>1.62?2.28:1):p.alvo[0],e=(alto-al)/al,des=abs(e)<.13?0:entre(e*2.2,-1,1);som?.nota(nota(C.length)+des,{vol:.3,dur:1.1});const T=tr.pts,z=T.length-1;let a=xx,c=xx;for(let i=z;i>=0&&z-i<70&&T[i][1]<yx+meio*.2+2;i--)if(T[i][1]<yx+meio*.13){a=min(a,T[i][0]);c=max(c,T[i][0])}C.push({x:(a+c)/2,y:yx,t:tx,e,alto,b});F.push({x:xx,y:yx,ok:!des,t:performance.now()});app.marcha(C.length,N);if(C.length%4===0)app.placar(notaAltura(C),null)}
      yx=u[1]}}
    else{if(u[1]>yx)yx=u[1];else if(u[1]<yx-meio*.2){sub=true;yx=u[1];xx=u[0];tx=u[5]}}
  };
  folha.aoTerminar=(tr,v)=>app.contaRisco(tr,v);app.pronto=()=>{C.pronto=C.length>=6};
  await roda(app,(g,dt,t)=>{
    const ag=performance.now();for(const f of F){const u=(ag-f.t)/650;if(u>1)continue;g.globalAlpha=1-u;g.strokeStyle=f.ok?'#c98a16':'#a03019';g.lineWidth=3;g.beginPath();g.arc(f.x,f.y,6+u*24,0,7);g.stroke();if(f.ok){g.fillStyle='#c98a16';g.beginPath();g.arc(f.x,f.y-10-u*30,4,0,7);g.fill();g.fillRect(f.x+2.4,f.y-26-u*30,1.8,16)}}g.globalAlpha=1;
    if((C.length>=N||C.pronto)&&!folha.vivo)return 1;
  }).finally(()=>{folha.aoAndar=folha.aoDescer=null;app.pronto=null});
  const A=notaAltura(C),dt=[],dx=[];for(let i=1;i<C.length;i++){if(C[i].b!==C[i-1].b||C[i].x<C[i-1].x)continue;const a=C[i].t-C[i-1].t;if(a<1600){dt.push(a);dx.push(C[i].x-C[i-1].x)}}
  const reg=V=>{if(V.length<3)return 70;const m=media(V),s=Math.sqrt(media(V.map(v=>(v-m)**2)))/m;return round(100*Math.exp(-Math.pow(max(0,s-.07)/.3,1.15)))},ri=reg(dt),es=reg(dx),m=round((A+ri+es)/3);
  app.registra(m,{tamanho:A,espaco:es,fluidez:ri});app.marcha(N,N);
  return{jogo:'lacos',pontos:m,unidade:'de regularidade',partes:[['Altura',A],['Ritmo',ri],['Espaço',es]],frase:m>=90?'Laços regulares do começo ao fim.':A<=min(ri,es)?'Leve todos os topos até a mesma linha.':ri<=es?'Mantenha a mesma velocidade, como quem conta em voz alta.':'Deixe a mesma distância entre um laço e outro.'};
}
const notaAltura=C=>C.length?round(100*Math.exp(-Math.pow(max(0,media(C.map(c=>abs(c.e)))-.05)/.24,1.15))):0;
export const JOGOS=[
  {id:'vaga',nome:'Vaga-lume',fala:'Siga a luz no escuro e descubra a palavra.',treina:'fluidez',f:vagalume,un:'% de luz'},
  {id:'corda',nome:'Corda bamba',fala:'Atravesse sem encostar na borda. Ela aperta.',treina:'precisão',f:corda,un:'pontos'},
  {id:'raio',nome:'Relâmpago',fala:'A palavra pisca e some. Escreva de cabeça.',treina:'memória',f:relampago,un:'de média'},
  {id:'lacos',nome:'Laços',fala:'Cada topo toca uma nota. Regular, vira música.',treina:'ritmo',f:lacos,un:'de regularidade'},
];
