// Monta qualquer texto em cursiva: devolve o caminho que a ponta do lápis faz, na ordem certa.
// Unidades do modelo: linha de base em y=0, linha do meio em y=500, y para cima.
import {LETRAS} from './letras.js';

export const MEIO=500, ALTO=1140, BAIXO=-640;
const {ca,cc,g,l,t}=LETRAS, acento=new Set(LETRAS.ac), glifos=[];
const maiuscula=c=>c!==c.toLowerCase(), numero=c=>c>='0'&&c<='9';

// caixa de ferramentas de pontos [x,y,letra]
export function comprimento(P){let s=0;for(let i=1;i<P.length;i++)s+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return s}
export function reamostra(P,passo){
  if(P.length<2)return P.map(p=>p.slice());
  const L=comprimento(P); if(L<1e-6)return[P[0].slice()];
  const n=Math.max(1,Math.round(L/passo)),d=L/n,R=[P[0].slice()]; let i=1,ac=0;
  for(let k=1;k<n;k++){
    const alvo=k*d; let s;
    while((s=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]))+ac<alvo&&i<P.length-1){ac+=s;i++}
    const f=s?Math.min(1,(alvo-ac)/s):0,a=P[i-1],b=P[i];
    R.push(a.map((v,j)=>j===2?(f<.5?v:b[2]):v+(b[j]-v)*f));
  }
  R.push(P[P.length-1].slice()); return R;
}
// alisa sem encurtar: as pontas ficam no lugar
export function alisa(P,sigma){
  const n=P.length; if(n<4||sigma<.3)return P;
  const r=Math.ceil(sigma*2.6),w=[]; let s=0;
  for(let k=-r;k<=r;k++){const v=Math.exp(-k*k/(2*sigma*sigma));w.push(v);s+=v}
  const em=(i,j)=>i<0?2*P[0][j]-P[Math.min(n-1,-i)][j]:i>=n?2*P[n-1][j]-P[Math.max(0,2*n-2-i)][j]:P[i][j];
  return P.map((p,i)=>{if(!i||i===n-1)return p.slice();let x=0,y=0;for(let k=-r;k<=r;k++){x+=w[k+r]*em(i+k,0);y+=w[k+r]*em(i+k,1)}const q=p.slice();q[0]=x/s;q[1]=y/s;return q});
}
const rumo=(P,i,n=4)=>{const a=P[Math.max(0,i-n)],b=P[Math.min(P.length-1,i+n)],x=b[0]-a[0],y=b[1]-a[1],h=Math.hypot(x,y)||1;return[x/h,y/h]};

function glifo(i){
  return glifos[i]||=g[i].map(([tipo,...segs])=>({tipo,segs:segs.map(s=>{
    let x=s[0],y=s[1];const P=[[x,y]];
    for(let k=2;k<s.length;k+=2)P.push([x+=s[k],y+=s[k+1]]);
    return reamostra(P,6);
  })}));
}
const classe=c=>numero(c)?'0':c;
export const temLetra=c=>c in t;
function itens(txt,i){
  let a=classe(txt[i-1]??'#'),c=classe(txt[i+1]??'#');
  const T=t[txt[i]],A=ca[a]??ca['#'],C=cc[c]??cc['#'],lin=T.length>1?T[A]:T[0];
  return l[lin.length>1?lin[C]:lin[0]];
}
function poe(cam,S){
  const u=cam[cam.length-1],a=rumo(u,u.length-1),b=rumo(S,0);
  if(u.length>1&&S.length>1&&a[0]*b[0]+a[1]*b[1]<-.35){cam.push([u[u.length-1],...S]);return} // vira para trás: ponta
  // as duas partes não se tocam no mesmo ponto: divide a diferença ao longo de 26 pontos de cada lado
  const E=u[u.length-1],dx=(E[0]-S[0][0])/2,dy=(E[1]-S[0][1])/2,n=26;
  S=S.map((p,i)=>{const f=i<n?(1+Math.cos(Math.PI*i/n))/2:0;return[p[0]+dx*f,p[1]+dy*f,p[2]]});
  for(let i=0;i<n&&i<u.length;i++){const p=u[u.length-1-i],f=(1+Math.cos(Math.PI*i/n))/2;p[0]-=dx*f;p[1]-=dy*f}
  u.push(...S);
}
function liga(cam,tr){
  const u=cam[cam.length-1],E=u[u.length-1],S=tr[0]; let k=0,m=1e9,L=0,Lk=0;
  S.forEach((p,i)=>{if(i)L+=Math.hypot(p[0]-S[i-1][0],p[1]-S[i-1][1]);const d=Math.hypot(p[0]-E[0],p[1]-E[1]);if(d<m){m=d;k=i;Lk=L}});
  const a=rumo(u,u.length-1),b=rumo(S,k);
  if(Lk>28&&a[0]*b[0]+a[1]*b[1]<0){poe(cam,S.slice(0,k+1).reverse());cam.push(...tr.map(s=>s.slice()))} // sobe pela própria letra e volta
  else{poe(cam,S.length-k>1?S.slice(k):S);cam.push(...tr.slice(1).map(s=>s.slice()))}
}
// só o que o modelo conhece; o resto vira espaço
export const limpaTexto=s=>[...s.normalize('NFC').replace(/[–—]/g,'-').replace(/[“”«»]/g,'"').replace(/[‘’]/g,"'").replace(/…/g,'...').replace(/\s+/g,' ')].filter(temLetra).join('').replace(/ +/g,' ').trim();

const guarda=new Map();
/* compoe('mapa') → {largura, letras:[{ch,x0,x1}], tracos:[{tipo:'m'|'t'|'d', segs:[[ [x,y,letra],… ]]}]}
   tipo m = corpo da palavra; t = barra ou segunda perna, feita depois; d = pingo */
export function compoe(txt){
  if(guarda.has(txt))return guarda.get(txt);
  let x=0,aberto=null,tarde=[]; const tr=[],letras=[],T=[...txt];
  T.forEach((ch,i)=>{
    const x0=x,ultimo=i===T.length-1; let lig=false;
    itens(T,i).forEach(([gi,adv,xo,yo],k)=>{
      const n=k&&!acento.has(gi)?i+.5:i; // ligação entre i e i+1 leva o meio-termo
      const S=glifo(gi).map(({tipo,segs})=>({tipo,segs:segs.map(s=>s.map(p=>[p[0]+x+xo,p[1]+yo,n]))}));
      if(!k){
        S.filter(s=>s.tipo==='m').forEach((s,j)=>{if(!j&&aberto)liga(aberto.segs,s.segs);else tr.push(aberto={tipo:'m',segs:s.segs})});
        (maiuscula(ch)||numero(ch)?tr:tarde).push(...S.filter(s=>s.tipo!=='m'));
      }else if(acento.has(gi))tarde.push(...S.map(s=>({...s,tipo:s.tipo==='m'?'t':s.tipo})));
      else for(const s of S)if(aberto){liga(aberto.segs,s.segs);lig=true}
      x+=adv;
    });
    if(!lig)aberto=null;
    if(ch!==' ')letras.push({ch,i,x0,x1:x});
    if(ultimo||ch===' '){tr.push(...tarde);tarde=[]}
  });
  for(const s of tr)s.segs=s.segs.filter(P=>P.length>1||s.tipo==='d').map(P=>reamostra(alisa(reamostra(P,6),1.5),10));
  const r={texto:txt,largura:x,letras,tracos:tr.filter(s=>s.segs.length)};
  if(guarda.size>400)guarda.clear();
  guarda.set(txt,r); return r;
}
// caminho em tela: x0,yBase em px, meio = altura das letras pequenas em px, incl = inclinação em graus
export function emTela(m,{x=0,base=0,meio=40,incl=0}){
  const s=meio/MEIO,k=Math.tan(incl*Math.PI/180);
  return m.tracos.map(({tipo,segs})=>({tipo,segs:segs.map(P=>P.map(p=>[x+(p[0]+p[1]*k)*s,base-p[1]*s,p[2]]))}));
}
export const caminhoTodo=tr=>tr.segs.flatMap((s,i)=>i?s.slice(1):s);
