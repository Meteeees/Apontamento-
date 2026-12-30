// Compara a escrita da pessoa com o modelo e diz o que melhorar.
// Tudo é medido em "alturas de letra": 0 é a linha de baixo, 1 é a linha do meio.
import {compoe,MEIO} from './modelo.js';
const {min,max,abs,hypot,PI,exp,sqrt,floor,round}=Math,entre=(v,a,b)=>v<a?a:v>b?b:v;
const media=V=>V.length?V.reduce((a,b)=>a+b,0)/V.length:0,mediana=V=>{if(!V.length)return 0;const s=[...V].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const desvio=V=>{const m=media(V);return sqrt(media(V.map(v=>(v-m)**2)))};
const cai=(e,folga,larg,pot=1.3)=>100*exp(-Math.pow(max(0,e-folga)/larg,pot));

function passo(P,d){ // reamostra em distância constante, mantendo tempo e força
  if(P.length<2)return P.slice();const R=[P[0].slice()];let falta=d;
  for(let i=1;i<P.length;i++){let a=P[i-1],b=P[i],L=hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;let u=falta;while(u<=L){const f=u/L;R.push(a.map((v,j)=>v+(b[j]-v)*f));u+=d}falta=u-L}
  if(R.length===1||hypot(R.at(-1)[0]-P.at(-1)[0],R.at(-1)[1]-P.at(-1)[1])>d*.4)R.push(P.at(-1).slice());return R;
}
const regua=V=>{const x=media(V.map(v=>v[0])),y=media(V.map(v=>v[1]));let a=0,b=0;for(const v of V){a+=(v[0]-x)*(v[1]-y);b+=(v[0]-x)**2}const k=b?a/b:1;return[k,y-k*x]}; // reta y = kx + c
const rumos=P=>P.map((p,i)=>{const a=P[max(0,i-1)],b=P[min(P.length-1,i+1)],x=b[0]-a[0],y=b[1]-a[1],h=hypot(x,y)||1;return[p[0],p[1],x/h,y/h]});
const extensao=P=>{let s=0;for(let i=1;i<P.length;i++)s+=hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return s};
const caixa=P=>{const b=[1e9,1e9,-1e9,-1e9];for(const p of P){b[0]=min(b[0],p[0]);b[1]=min(b[1],p[1]);b[2]=max(b[2],p[0]);b[3]=max(b[3],p[1])}return b};

// O que sobrou no papel depois da borracha
export function semApagado(tracos,raio){
  let V=[];
  for(const t of tracos){
    if(t.demo)continue;
    if(t.id!=='borracha'){V.push(t);continue}
    const E=t.pts,N=[];
    for(const s of V){let at=[];const fecha=()=>{if(at.length>1||at.length&&s.pts.length<3)N.push({...s,pts:at});at=[]};
      for(const p of s.pts){let fora=true;for(let i=0;i<E.length&&fora;i++)if(hypot(p[0]-E[i][0],p[1]-E[i][1])<raio)fora=false;if(fora)at.push(p);else fecha()}fecha()}
    V=N;
  }
  return V;
}

// Alinhamento no tempo entre o caminho A (pessoa) e B (modelo)
function alinha(A,B,{wx,cx,wd=.55,banda=.32}){
  const n=A.length,m=B.length,W=m+1,D=new Float32Array((n+1)*W).fill(1e9),V=new Uint8Array((n+1)*W);
  const c=(i,j)=>{const a=A[i],b=B[j];return min(wx*abs(a[0]-b[0]),cx)+abs(a[1]-b[1])+wd*(1-a[2]*b[2]-a[3]*b[3])/2};
  D[0]=0;const bd=max(banda,24/max(n,m));
  for(let i=1;i<=n&&i/n<bd;i++){D[i*W]=D[(i-1)*W]+.5;V[i*W]=1} // sobra no começo custa pouco
  for(let j=1;j<=m&&j/m<bd;j++){D[j]=D[j-1]+.5;V[j]=2}
  for(let i=1;i<=n;i++){
    const a=max(1,floor((i/n-bd)*m)),b=min(m,Math.ceil((i/n+bd)*m)),L=i*W,K=L-W;
    for(let j=a;j<=b;j++){const d=D[K+j-1],u=D[K+j]+.05,l=D[L+j-1]+.05,q=c(i-1,j-1);if(d<=u&&d<=l){D[L+j]=d+q;V[L+j]=0}else if(u<=l){D[L+j]=u+q;V[L+j]=1}else{D[L+j]=l+q;V[L+j]=2}}
  }
  const pares=[];let i=n,j=m;while(i>0&&j>0){pares.push([i-1,j-1]);const v=V[i*W+j];if(v===0){i--;j--}else if(v===1)i--;else j--}
  return{pares:pares.reverse(),custo:D[n*W+m]/max(n,m)};
}

// Fechos do modelo: onde a letra encosta nela mesma e cerca uma área (bojos e laçadas)
const fechos=new Map();
export function achaFechos(txt,P){
  if(fechos.has(txt))return fechos.get(txt);
  const R=[];let i0=0;
  while(i0<P.length){
    const L=floor(P[i0][2]);let i1=i0;while(i1<P.length&&floor(P[i1][2])===L)i1++;
    const usados=[];
    for(;;){let best=null;
      for(let i=i0;i<i1;i++)for(let j=i+16;j<i1;j++){const d=hypot(P[i][0]-P[j][0],P[i][1]-P[j][1]);if(d>.055||usados.some(([a,b])=>i<b+8&&j>a-8))continue;
        let S=0;for(let k=i;k<j;k++)S+=P[k][0]*P[k+1][1]-P[k+1][0]*P[k][1];S=abs(S+P[j][0]*P[i][1]-P[i][0]*P[j][1])/2;if(S<.15)continue;const q=(j-i)+d*60;if(!best||q<best.q)best={q,i,j,S}}
      if(!best)break;usados.push([best.i,best.j]);const b=caixa(P.slice(best.i,best.j+1));R.push({l:L,...best,b});if(usados.length>2)break}
    i0=i1;
  }
  fechos.set(txt,R);return R;
}
const BOJO=new Set('aáâãàdgqoóôõpbOÓÔÕQDP069'),semAcento=c=>c.normalize('NFD')[0];

export function modeloDe(txt,p){
  const m=compoe(txt),k=p/2;
  const abre=t=>t.segs.flatMap((s,i)=>i?s.slice(1):s).map(q=>[q[0]/MEIO,q[1]/MEIO,q[2]]);
  const corpo=[],tarde=[],cortes=[];
  for(const t of m.tracos){const P=abre(t);if(t.tipo==='m'){cortes.push(corpo.length);const R=passo(P,p);R.forEach(q=>q[2]=round(q[2]*2)/2);corpo.push(...R)}else tarde.push({tipo:t.tipo,P:P.length>1?passo(P,k):P,l:floor(P[0][2])})}
  return{m,corpo,tarde,cortes};
}

/* campo: {txt,x,base,meio,incl,modo:'tracar'|'copiar'|'memoria'}; tracos: os da folha
   devolve null se não há nada para avaliar */
export function avalia(campo,tracos,{raio=8,forcaMedia=0}={}){
  const {txt,x:x0,base,meio,incl=0,modo='copiar'}=campo,nLetras=[...txt].filter(c=>c!==' ').length;
  const p=nLetras>14?.09:.055,M=modeloDe(txt,p),K=Math.tan(incl*PI/180);
  let U=semApagado(tracos,raio).map(t=>({cru:t.pts,P:t.pts.map(q=>[(q[0]-x0)/meio,(base-q[1])/meio,q[5],q[2],q[6]])})).filter(t=>t.P.length);
  U.forEach(u=>{u.L=extensao(u.P);u.b=caixa(u.P)});
  if(!U.length)return null;
  const Lm=extensao(M.corpo),bm=caixa(M.corpo);
  // 1. separa pingos, barras e acentos do corpo da palavra
  const maior=max(1.9,1.4*M.tarde.reduce((s,t)=>max(s,extensao(t.P)),0)),cand=U.filter((u,i)=>u.L<.4||i&&u.L<maior&&(u.b[3]-u.b[1]<.6||M.tarde.some(t=>t.tipo==='t'&&t.P.length>12))),C=new Set(cand);
  let corpoU=U.filter(u=>!C.has(u));if(!corpoU.length){corpoU=[U.reduce((a,b)=>a.L>b.L?a:b)];C.delete(corpoU[0])}
  const bu=corpoU.reduce((b,u)=>[min(b[0],u.b[0]),min(b[1],u.b[1]),max(b[2],u.b[2]),max(b[3],u.b[3])],[1e9,1e9,-1e9,-1e9]);
  const ex=max(.2,(bu[2]-bu[0])/max(.3,bm[2]-bm[0])),paraU=x=>bu[0]+(x-bm[0])*ex;
  const faltam=[];
  for(const t of M.tarde){
    const b=caixa(t.P),cx=paraU((b[0]+b[2])/2),cy=(b[1]+b[3])/2,Lt=extensao(t.P);let melhor=null;
    for(const u of C){const ux=(u.b[0]+u.b[2])/2,uy=(u.b[1]+u.b[3])/2,q=abs(ux-cx)*.6+abs(uy-cy)*.9+abs(min(u.L,3)-Lt)*.35;if(q<1.25&&abs(uy-cy)<.62&&u.L<max(.5,Lt*2.6)&&(!melhor||q<melhor.q))melhor={q,u}}
    if(melhor){C.delete(melhor.u);t.u=melhor.u;melhor.u.tarde=t}else faltam.push(t);
  }
  for(const u of C)if(u.L>.5&&u.b[1]<1.3)corpoU.push(u); // era do corpo mesmo
  corpoU=U.filter(u=>corpoU.includes(u));
  // 2. ordem dos traços: em letra solta, testa outras ordens e sentidos
  const junta=(L,inv)=>L.flatMap((u,i)=>{const P=inv?.[i]?[...u.P].reverse():u.P;return passo(P,p)});
  let ordem=true,A=junta(corpoU);if(A.length<3)return{nota:0,vazio:true,partes:{},letras:[],dicas:[{tipo:'curto',texto:'Escreva a letra inteira para eu poder comparar.',peso:9}],desvio:[]};
  const solta=nLetras===1,Bm=rumos(M.corpo),nor=P=>{const b=caixa(P),s=(bm[2]-bm[0])/max(.25,b[2]-b[0]),e=entre(s,.4,2.5);return modo==='tracar'?P:P.map(q=>[bm[0]+(q[0]-(b[0]+b[2])/2)*e+(bm[2]-bm[0])/2,q[1],...q.slice(2)])};
  const tenta=P=>alinha(rumos(nor(P)),Bm,{wx:solta?.8:.28,cx:solta?1.2:.55});
  let al=tenta(A);
  if(solta&&corpoU.length<4){
    const n=corpoU.length,perms=n===1?[[0]]:n===2?[[0,1],[1,0]]:[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];let melhor={c:al.custo};
    for(const o of perms)for(let z=0;z<1<<n;z++){const L=o.map(i=>corpoU[i]),inv=L.map((_,i)=>z>>i&1);if(!z&&o.every((v,i)=>v===i))continue;const Q=junta(L,inv),r=tenta(Q);if(r.custo<melhor.c*.72)melhor={c:r.custo,Q,r,inv:z,o}}
    if(melhor.Q){A=melhor.Q;al=melhor.r;ordem=melhor.inv?'sentido':'ordem'}
  }
  // 3. segunda passada: desloca cada letra do modelo para perto da escrita e alinha de novo
  const letras=M.m.letras.map((l,i)=>({ch:l.ch,i:l.i}));let N=nor(A);
  if(!solta){
    const des={};for(const [i,j] of al.pares){const L=floor(M.corpo[j][2]);(des[L]||=[]).push(N[i][0]-M.corpo[j][0])}
    for(const k in des)des[k]=mediana(des[k]);
    // tira do caminho o tamanho e a altura gerais, que são cobrados à parte
    const a=regua(al.pares.map(([i,j])=>[M.corpo[j][1],N[i][1]])),s=entre(a[0],.6,1.6),b=entre(a[1],-.55,.55);N=N.map(q=>[q[0],(q[1]-b)/s,...q.slice(2)]);
    al=alinha(rumos(N),rumos(M.corpo.map(q=>[q[0]+(des[floor(q[2])]||0),q[1]])),{wx:.75,cx:1.1,banda:.26});
  }
  // 4. mede letra por letra
  const razao=extensao(A)/Lm,porL=new Map(),fim=new Map();
  for(const [i,j] of al.pares){const L=M.corpo[j][2],k=floor(L);if(!porL.has(k))porL.set(k,[]);if(L===k)porL.get(k).push([i,j]);if(!fim.has(j))fim.set(j,i)}
  const desv=[],hastes=[];
  for(const l of letras){
    const Q=porL.get(l.i)||[];
    const nM=new Set(Q.map(q=>q[1])).size,nU=new Set(Q.map(q=>q[0])).size;
    if(!M.corpo.some(q=>q[2]===l.i)){l.fora=true;continue}
    if(Q.length<4||nU<nM*.42){l.nota=l.forma=0;l.falta=true;continue}
    const u=Q.map(q=>A[q[0]]),m=Q.map(q=>M.corpo[q[1]]),k=u.map(q=>q[0]-K*q[1]); // desfaz a inclinação pedida
    const mx=media(m.map(q=>q[0])),my=media(m.map(q=>q[1])),ux=media(k),uy=media(u.map(q=>q[1]));
    const dmx=desvio(m.map(q=>q[0])),dmy=desvio(m.map(q=>q[1])),dux=desvio(k),duy=desvio(u.map(q=>q[1]));
    // endireita pela inclinação da própria letra, para não cobrar duas vezes
    let cov=0,vy=0;for(let i=0;i<u.length;i++){cov+=(k[i]-ux-(m[i][0]-mx)*(dmx>.05?dux/dmx:1))*(u[i][1]-uy);vy+=(u[i][1]-uy)**2}
    const sh=entre(vy?cov/vy:0,-.5,.5),kk=k.map((v,i)=>v-sh*(u[i][1]-uy)),dk=desvio(kk);
    const sy=dmy>.06?duy/dmy:1,sx=dmx>.08?dk/dmx:sy;l.sx=sx;l.sy=sy;l.sh=sh;
    const ay=entre(sy,.72,1.38),ax=entre(sx,.72,1.38),E=u.map((q,i)=>modo==='tracar'?hypot(k[i]-m[i][0],q[1]-m[i][1]):hypot((kk[i]-ux)/ax-(m[i][0]-mx),(q[1]-uy)/ay-(m[i][1]-my)));
    l.erro=media(E);const E9=[...E].sort((a,b)=>a-b)[floor(E.length*.9)];
    l.forma=modo==='tracar'?cai(l.erro*.8+E9*.2,.035,.17,1.2):cai(l.erro*.75+E9*.25,.04,.185,1.25);
    l.dx=ux-mx;l.dy=uy-my;l.cx=ux;l.cy=uy;l.mx=mx;l.my=my;l.a=[ax,ay];
    const bU=caixa(u),bM=caixa(m);l.topo=bU[3]-bM[3];l.fundo=bU[1]-bM[1];l.alt=bM[3];l.pe=bM[1];
    l.caixa=[x0+bU[0]*meio,base-bU[3]*meio,x0+bU[2]*meio,base-bU[1]*meio];
    l.giro=media(Q.map(([i,j])=>{const a=A[max(0,i-1)],b=A[min(A.length-1,i+1)],c=M.corpo[max(0,j-1)],d=M.corpo[min(M.corpo.length-1,j+1)];const h=hypot(b[0]-a[0],b[1]-a[1])*hypot(d[0]-c[0],d[1]-c[1])||1;return((b[0]-a[0])*(d[0]-c[0])+(b[1]-a[1])*(d[1]-c[1]))/h}));
    Q.forEach(([i],q)=>desv.push([i,E[q],l.i]));
    // hastes: trechos retos e verticais do modelo
    let ini=-1;for(let q=1;q<=m.length;q++){const vert=q<m.length&&abs(m[q][0]-m[q-1][0])<.16*abs(m[q][1]-m[q-1][1])&&m[q][1]<m[q-1][1];if(vert){if(ini<0)ini=q-1}else if(ini>=0){const h=m[ini][1]-m[q-1][1];if(h>.42){const S=u.slice(ini,q),dy=S[0][1]-S.at(-1)[1];if(dy>.25){const t=(S[0][0]-S.at(-1)[0])/dy;hastes.push({l:l.i,g:Math.atan(t)*180/PI,h})}}ini=-1}}
    // alturas
    const eb=l.pe>-.2?abs(l.fundo):0,ea=l.alt<1.35?abs(l.topo):abs(l.topo)*.6;l.linha=cai(eb,.05,.26);l.altura=cai(ea,.07,.36);
    l.nota=l.forma*.62+l.altura*.19+l.linha*.19;
  }
  const ok=letras.filter(l=>!l.falta&&!l.fora),dicas=[],dica=(tipo,texto,peso,l)=>dicas.push({tipo,texto,peso,l});
  const P0=media(letras.filter(l=>!l.fora).map(l=>l.forma||0));
  if(!ok.length||razao<.42||razao>2.6||al.custo>.62||nLetras>2&&al.custo>.3&&P0<38)return{nota:min(22,round(media(letras.map(l=>l.nota||0))*.3)),perdido:true,partes:{},letras,dicas:[{tipo:'perdido',texto:razao<.42?'Faltou um pedaço. Escreva até o fim da linha.':'Não reconheci a escrita. Siga o modelo com calma.',peso:9}],desvio:[],custo:al.custo,razao};
  // 5. bojos e laçadas
  const perto=j=>{for(let d=0;d<10;d++){const v=fim.get(j+d)??fim.get(j-d);if(v!==undefined)return v}};
  const F=achaFechos(txt+'|'+p,M.corpo);
  for(const f of F){
    const l=letras.find(q=>q.i===f.l);if(!l||l.falta||l.fora)continue;const a=perto(f.i),b=perto(f.j);if(a===undefined||b===undefined||b-a<6)continue;
    const w=round(.42/p);let g=1e9,ia=a,ib=b;for(let i=max(0,a-w);i<=min(A.length-1,a+w);i++)for(let j=max(i+6,b-w);j<=min(A.length-1,b+w);j++){const d=hypot(A[i][0]-A[j][0],A[i][1]-A[j][1]);if(d<g){g=d;ia=i;ib=j}}
    let S=0;for(let k=ia;k<ib;k++)S+=A[k][0]*A[k+1][1]-A[k+1][0]*A[k][1];S=abs(S+A[ib][0]*A[ia][1]-A[ia][0]*A[ib][1])/2;
    const c=l.ch,bojo=BOJO.has(c)&&!(f.b[1]<-.3||c==='b'&&f.b[3]>1.5||f.b[3]>1.8),lac=f.b[1]<-.3?'laçada de baixo':f.b[3]>1.5?'laçada de cima':'laçada';
    (l.fechos||=[]).push({g,area:S/f.S});
    if(g>.17&&bojo)dica('abre',`Feche o “${c}”: a volta termina onde começou.`,1.4+min(3,g*5),l.i);
    else if(S<f.S*.36)dica('laco',bojo?`Arredonde o “${c}”, ele ficou achatado.`:`Abra mais a ${lac} do “${c}”.`,2.4-S/f.S*3,l.i);
    if(g>.17&&bojo||S<f.S*.36)l.nota*=.9;
  }
  // 6. dicas de altura, apoio e sentido
  for(const l of ok){const c=l.ch;
    if(l.alt<1.35&&l.topo>.24)dica('alto',`O “${c}” passou da linha do meio.`,1+l.topo*4,l.i);else if(l.alt<1.35&&l.topo<-.2)dica('baixo',`Suba o “${c}” até a linha do meio.`,1-l.topo*4,l.i);
    else if(l.alt>1.8&&l.topo<-.42)dica('baixo',`Suba o “${c}” até a linha de cima.`,.8-l.topo*2.4,l.i);else if(l.alt>1.8&&l.topo>.4)dica('alto',`O “${c}” passou da linha de cima.`,.8+l.topo*2.4,l.i);
    if(l.pe>-.2){if(l.fundo>.17)dica('voa',`Apoie o “${c}” na linha de baixo.`,1+l.fundo*5,l.i);else if(l.fundo<-.19)dica('fura',`O “${c}” furou a linha de baixo.`,1-l.fundo*5,l.i)}
    else if(l.pe<-.8&&l.fundo>.45)dica('curta',`Desça mais a perna do “${c}”.`,.6+l.fundo*2,l.i);
    if(l.giro<-.1&&'oóôõaáâãàcçdgqeéêOÓÔÕQCÇGE'.includes(c))dica('sentido',`Gire o “${c}” para a esquerda, ao contrário do relógio.`,4,l.i);
    if(l.forma<62)dica('forma',`Compare o “${c}” com o traço lilás.`,.5+(62-l.forma)/40,l.i);
  }
  if(solta&&ordem!==true){const c=letras[0].ch;dica('ordem',ordem==='sentido'?`O “${c}” saiu no sentido contrário. Veja a mão fazendo.`:`Troque a ordem dos traços do “${c}”.`,3.4,letras[0].i);letras[0].nota*=.86}
  const some=letras.filter(l=>l.falta);if(some.length)dica('letra',some.length>1?`Faltaram letras: ${some.map(l=>l.ch).join(', ')}.`:`Faltou o “${some[0].ch}”.`,5,some[0].i);
  for(const t of faltam){const l=letras.find(q=>q.i===t.l);if(!l||l.falta)continue;l.nota=(l.nota||0)*.88;const c=l.ch,sc=semAcento(c);dica('falta',t.tipo==='d'?(/[ij]/.test(c)?`Faltou o pingo do “${c}”.`:`Faltou o ponto.`):c!==sc?(c.toLowerCase()==='ç'?'Faltou a cedilha.':`Faltou o acento do “${c}”.`):`Faltou cortar o “${c}”.`,2.6,l.i)}
  // 7. conjunto
  const P={forma:media(letras.filter(l=>!l.fora).map(l=>l.forma||0))};
  const base1=ok.filter(l=>l.pe>-.2);
  P.linha=base1.length?media(base1.map(l=>l.linha)):100;P.tamanho=media(ok.map(l=>l.altura));
  if(hastes.length){const g=hastes.reduce((s,h)=>s+h.g*h.h,0)/hastes.reduce((s,h)=>s+h.h,0),var_=hastes.length>2?desvio(hastes.map(h=>h.g)):0;
    P.graus=g;P.inclinacao=cai(abs(g-incl),4,15)*.6+cai(var_,3.5,11)*.4;
    if(abs(g-incl)>9&&modo!=='tracar')dica('inclina',incl?`As hastes estão a ${round(abs(g))}° para a ${g>0?'direita':'esquerda'}. O alvo é ${incl}°.`:`As hastes tombaram ${round(abs(g))}° para a ${g>0?'direita':'esquerda'}.`,.8+abs(g-incl)/9);
    else if(var_>8.5&&modo!=='tracar')dica('varia','Cada haste foi para um lado. Deixe todas paralelas.',.9+var_/10);
  }
  if(ok.length>2){
    const r=[],vao=[];for(let q=1;q<ok.length;q++){const a=ok[q-1],b=ok[q],d=(b.cx-a.cx)/max(.2,b.mx-a.mx);(txt.slice(a.i+1,b.i).includes(' ')?vao:r).push(d)}
    const m=mediana(r)||1,cv=r.length>1?desvio(r)/m:0;P.passo=m;P.espaco=cai(cv,.09,.3)*.7+cai(abs(Math.log(m)),.22,.35)*.3;
    if(modo!=='tracar'){if(m<.7)dica('junto','As letras ficaram espremidas. Dê mais espaço.',1+(.7-m)*6);else if(m>1.5)dica('longe','As letras ficaram longe umas das outras.',1+(m-1.5)*3);else if(cv>.27)dica('espaco','O espaço entre as letras varia. Mantenha o mesmo ritmo.',.8+cv*2);
      if(vao.length&&media(vao)/m<.72)dica('palavras','Separe mais as palavras: cabe um “o” no meio.',1.6)}
  }
  // 8. fluidez: quantas vezes a mão acelera e freia, contra o necessário
  const flu=fluidez(U,meio);let vai=1;for(let j=2;j<M.corpo.length;j++){const a=M.corpo[j-1][1]-M.corpo[j-2][1],b=M.corpo[j][1]-M.corpo[j-1][1];if(a*b<0)vai++}
  P.picos=flu.picos/(vai+M.tarde.length+U.length*.5);P.tempo=flu.tempo;P.pausas=flu.pausas;P.vel=flu.vel;
  P.fluidez=flu.tempo?entre(cai(P.picos,1.15,1.4,1.2)-min(45,flu.pausas/max(2,nLetras)*30),0,100):100;
  if(modo!=='tracar'&&P.picos>3.2)dica('treme','Faça cada letra de uma vez, sem parar no meio.',.7+min(2,P.picos/4));
  const fo=U.flatMap(u=>u.P.filter(q=>q[4]>0).map(q=>q[4]));P.forca=media(fo);
  if(forcaMedia&&P.forca>forcaMedia*1.45)dica('forca','Você está apertando mais que o normal. Alivie a mão.',1.3);
  let nota=media(letras.filter(l=>!l.fora).map(l=>l.nota||0));
  nota*=1-.9*some.length/max(3,letras.length);
  if(modo!=='tracar'){const ex=[[P.inclinacao,.08],[P.espaco,.08],[P.fluidez,.08]].filter(q=>q[0]!==undefined),w=ex.reduce((s,q)=>s+q[1],0);nota=nota*(1-w)+ex.reduce((s,q)=>s+q[0]*q[1],0)}
  for(const l of letras)l.nota=round(entre(l.nota||0,0,100));
  dicas.sort((a,b)=>b.peso-a.peso);
  // 9. pontos para pintar o desvio por cima da escrita
  const dv=[];for(const [i,e,l] of desv)dv[i]=[x0+A[i][0]*meio,base-A[i][1]*meio,e,l];
  const trilha=[];for(const [i,j] of al.pares)trilha[i]=[x0+A[i][0]*meio,base-A[i][1]*meio,floor(M.corpo[j][2])];
  for(let i=0,u=letras[0].i;i<A.length;i++)if(trilha[i])u=trilha[i][2];else trilha[i]=[x0+A[i][0]*meio,base-A[i][1]*meio,u];
  const soltos=M.tarde.filter(t=>t.u).map(t=>({l:t.l,pts:t.u.cru}));
  return{nota:round(entre(nota,0,100)),partes:P,letras,dicas,desvio:dv,trilha,soltos,ordem,custo:al.custo,razao};
}

// velocidade filtrada a uns 9 Hz; conta picos e pausas dentro dos traços
export function fluidez(U,meio){
  let picos=0,tempo=0,pausas=0,L=0;
  for(const {P,L:len} of U){
    const n=P.length;if(n<8||len<.3)continue;const T=(P[n-1][2]-P[0][2])/1000;if(T<.05)continue;tempo+=T;L+=len;
    const dt=.01,q=max(3,round(T/dt)),X=[],Y=[];let i=1;for(let k=0;k<=q;k++){const t=P[0][2]+k*dt*1000;while(i<n-1&&P[i][2]<t)i++;const a=P[i-1],b=P[i],f=entre((t-a[2])/((b[2]-a[2])||1),0,1);X.push(a[0]+(b[0]-a[0])*f);Y.push(a[1]+(b[1]-a[1])*f)}
    const g=V=>{const R=[];for(let k=0;k<V.length;k++){let s=0,w=0;for(let d=-5;d<=5;d++){const c=k+d;if(c<0||c>=V.length)continue;const e=exp(-d*d/7);s+=V[c]*e;w+=e}R.push(s/w)}return R},x=g(X),y=g(Y),v=[];
    for(let k=1;k<x.length;k++)v.push(hypot(x[k]-x[k-1],y[k]-y[k-1])/dt);
    const s=g(v),m=media(s)||1;let sobe=true,ult=0,parado=0;
    for(let k=1;k<s.length;k++){if(sobe&&s[k]<s[k-1]){if(s[k-1]-ult>.16*m)picos++;sobe=false;ult=s[k-1]}else if(!sobe&&s[k]>s[k-1]){if(ult-s[k-1]<.16*m)picos-=picos>0?1:0;sobe=true;ult=s[k-1]}
      if(s[k]<.07*m&&k>4&&k<s.length-5)parado++;else{if(parado>8)pausas++;parado=0}}
  }
  return{picos,tempo,pausas,vel:tempo?L/tempo:0};
}

// Já dá para corrigir? 0 = falta escrever, 1 = parece completo, 2 = completo com pingos e barras
export function completo(campo,tracos,raio=8){
  const V=semApagado(tracos,raio);if(!V.length)return 0;
  const M=modeloDe(campo.txt,.055),Lm=extensao(M.corpo)*campo.meio,L=V.reduce((s,t)=>s+extensao(t.pts),0),b=caixa(V.flatMap(t=>t.pts)),larg=(caixa(M.corpo)[2])*campo.meio;
  if(L<Lm*.6)return 0;const chega=(b[2]-campo.x)/larg;
  if(campo.txt.length>1&&chega<.45)return 0;
  const curtos=V.filter(t=>extensao(t.pts)<campo.meio*1.9).length;
  return L>=Lm*.74&&curtos>=M.tarde.length?2:1;
}
