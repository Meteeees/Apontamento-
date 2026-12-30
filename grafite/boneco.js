// O lápis desenhado e as animações que passam por cima da folha.
import {mina,CORES,sorteio} from './lapis.js';
export const calmo=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const TINTA={H:['#8f86a3','#a79fb9','#6f6684'],HB:['#5c3d7c','#7a5599','#442c5f'],'2B':['#b9822a','#d9a441','#8f621b'],'6B':['#3a2f45','#544560','#251d2d'],'0,5':['#8b93a7','#b4bbcb','#656c80']};
const hex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
function tinta(id){if(TINTA[id])return TINTA[id];const c=CORES[id]?.rgb||[.4,.3,.5];return[hex(c),hex(c.map(v=>v+.16)),hex(c.map(v=>v*.68))]}
/* lápis deitado com a ponta em (0,0). lado 1: corpo para a direita; -1: para a esquerda */
export function lapisSVG(id,{c=190,lado=1,gasto=0,borracha=true,nome=true}={}){
  const [a,b,e]=tinta(id),m=mina(id),g=Math.min(1,gasto),pt=hex(CORES[id]?CORES[id].rgb:[.24,.235,.27]),w=c+(borracha?34:0)+4;
  const corpo=id==='0,5'?`<path fill="#d8dbe4" d="M0-.9H12V.9H0z"/><path fill="${e}" d="M10-2.4 22-6V6L10 2.4z"/><path fill="${a}" d="M20-9h${c-20}V9H20z"/><path fill="${b}" d="M20-9h${c-20}v5H20z"/><path fill="${e}" d="M26-9h3V9h-3zM33-9h3V9h-3zM40-9h3V9h-3z"/><path fill="#c9ced9" d="M${c}-5h16V5H${c}z"/>`
  :`<path fill="${pt}" d="M${1+g*3.4}-${.5+g*1.5} 10-2.8V2.8L${1+g*3.4} ${.5+g*1.5}z"/><path fill="#e2bd8b" d="M10-2.8 41-11V11L10 2.8z"/><path fill="#c79a66" d="M10 .8 41 3.6V11L10 2.8z"/>
   <path fill="${a}" d="M${c}-11H40Q35-7.4 40-3.7 33 0 40 3.7 35 7.4 40 11H${c}z"/><path fill="${b}" d="M${c}-11H40Q35-7.4 40-3.7H${c}z"/><path fill="${e}" d="M${c} 11H40Q35 7.4 40 3.7H${c}z"/>
   ${borracha?`<path fill="#d9a441" d="M${c}-11.5h14v23H${c}z"/><path fill="#a57c34" d="M${c+3}-11.5h2v23h-2zM${c+9}-11.5h2v23h-2z"/><path fill="#d9b8c9" d="M${c+14}-10h12q8 0 8 10t-8 10h-12z"/>`:''}`;
  const txt=nome&&m?`<text x="${lado*46}" y="4.6" font-family="Goldman,sans-serif" font-weight="700" font-size="12" fill="${id==='2B'||id==='H'||id==='0,5'?'#1d1428':'#f0ca6c'}" text-anchor="${lado>0?'start':'end'}">${m.nome.length<4?m.nome:''}</text>`:'';
  return `<svg viewBox="${lado>0?-2:-w+2} -14 ${w} 28" width="${w}" height="28" aria-hidden="true"><g transform="scale(${lado} 1)">${corpo}</g>${txt}</svg>`;
}
export class Boneco{ // o lápis que escreve sozinho nas demonstrações
  constructor(folha){this.f=folha;this.el=document.createElement('div');this.el.className='boneco';this.el.hidden=true;folha.caixa.append(this.el);this.id=''}
  veste(id){if(id!==this.id||this.can!==this.f.cfg.canhoto){this.id=id;this.can=this.f.cfg.canhoto;this.el.innerHTML='<i></i>'+lapisSVG(id,{c:230})}}
  poe(x,y,alto){const a=this.can?128:47;this.el.style.transform=`translate(${x}px,${y-alto}px) rotate(${a-alto*.25}deg)`;this.el.firstChild.style.transform=`translate(${alto*.5}px,${alto*.9}px)`}
  vai(x,y){this.veste(this.quem||'HB');this.el.hidden=false;this.el.classList.remove('voa');this.poe(x,y,0);this.alvo=null}
  voa(a,b){if(this.alvo===b)return;this.alvo=b;this.veste(this.quem||'HB');if(this.el.hidden){this.poe(b.x+60,b.y+40,24);this.el.hidden=false;this.el.offsetWidth}this.el.classList.add('voa');this.poe(b.x,b.y,7)}
  solta(){this.el.hidden=true;this.alvo=null}
}

export function anima(folha,dur,quadro){ // desenha por cima da folha; para assim que a caneta encosta
  folha.efeito?.();const g=folha.g;folha.cima.hidden=false;
  return new Promise(ok=>{let rq=0,vivo=true;const t0=performance.now();
    const fim=()=>{if(!vivo)return;vivo=false;cancelAnimationFrame(rq);g.clearRect(0,0,folha.w,folha.h);folha.cima.hidden=true;if(folha.efeito===fim)folha.efeito=null;ok()};
    folha.efeito=fim;
    const q=()=>{if(!vivo)return;const t=(performance.now()-t0)/1000;g.clearRect(0,0,folha.w,folha.h);if(quadro(g,t)===false||t>dur)return fim();rq=requestAnimationFrame(q)};q()});
}
export function faisca(n,x,y,sem=1,f=1){const r=sorteio(sem);return Array.from({length:n},()=>{const a=r()*6.283,v=(60+r()*150)*f;return{x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-70*f,l:3+r()*6,c:r()<.6?'#d9a441':r()<.6?'#a57c34':'#a06fc6',d:.45+r()*.4}})}
export function pintaFaiscas(g,F,t){for(const p of F){if(t<0||t>p.d)continue;const x=p.x+p.vx*t,y=p.y+p.vy*t+210*t*t,k=1-t/p.d;g.globalAlpha=k;g.strokeStyle=p.c;g.lineWidth=2.2;g.lineCap='round';const vy=p.vy+420*t,h=Math.hypot(p.vx,vy)||1;g.beginPath();g.moveTo(x,y);g.lineTo(x-p.vx/h*p.l*k,y-vy/h*p.l*k);g.stroke()}g.globalAlpha=1}

// As letras escritas ganham vida: as boas pulam em onda tocando notas, a mais fraca balança.
export function danca(folha,campo,r,som,{seq=0}={}){
  const M=folha.motor,d=folha.d,m=campo.meio,porL=new Map(),pega=l=>porL.get(l)||porL.set(l,{T:[],b:[1e9,1e9,-1e9,-1e9]}).get(l);
  const abre=(o,x,y)=>{o.b[0]=Math.min(o.b[0],x);o.b[1]=Math.min(o.b[1],y);o.b[2]=Math.max(o.b[2],x);o.b[3]=Math.max(o.b[3],y)};
  let ant=null;for(const p of r.trilha||[]){const o=pega(p[2]);if(!ant||ant[2]!==p[2]||Math.hypot(p[0]-ant[0],p[1]-ant[1])>m*.4){o.T.push([]);if(ant&&Math.hypot(p[0]-ant[0],p[1]-ant[1])<m*.4)o.T.at(-1).push(ant)}o.T.at(-1).push(p);abre(o,p[0],p[1]);ant=p}
  for(const s of r.soltos||[]){const o=pega(s.l);o.T.push(s.pts);for(const p of s.pts)abre(o,p[0],p[1])}
  const L=[...porL.entries()].sort((a,b)=>a[1].b[0]-b[1].b[0]);if(!L.length||calmo())return Promise.resolve();
  let R=[1e9,1e9,-1e9,-1e9];const S=[];
  for(const [i,o] of L){
    const e=m*.26,x=o.b[0]-e,y=o.b[1]-e,w=o.b[2]-o.b[0]+2*e,h=o.b[3]-o.b[1]+2*e,c=M.recorta(x*d,y*d,w*d,h*d);if(!c)continue;
    const g=c.getContext('2d');g.globalCompositeOperation='destination-in';g.lineCap=g.lineJoin='round';g.lineWidth=m*.36*d;g.beginPath();
    const X=Math.max(0,x),Y=Math.max(0,y);for(const t of o.T)t.forEach((p,k)=>g[k?'lineTo':'moveTo']((p[0]-X)*d,(p[1]-Y)*d+(k?0:.01)));g.stroke();
    const nota=r.letras.find(l=>l.i===i)?.nota??70,s={c,x:X,y:Y,w:c.width/d,h:c.height/d,nota,i:S.length,base:Math.min(Y+c.height/d,campo.base+m*.2)};
    if(nota>=86){const q=document.createElement('canvas');q.width=c.width;q.height=c.height;const k=q.getContext('2d');k.drawImage(c,0,0);k.globalCompositeOperation='source-in';k.fillStyle='#c98a16';k.fillRect(0,0,q.width,q.height);s.ouro=q;s.F=faisca(7,X+s.w/2,Y+s.h*.25,i*31+7,m/60)}
    S.push(s);R=[Math.min(R[0],X),Math.min(R[1],Y),Math.max(R[2],X+s.w),Math.max(R[3],Y+s.h)];
  }
  if(!S.length)return Promise.resolve();
  const pior=S.reduce((a,b)=>b.nota<a.nota?b:a),passo=Math.min(.085,1.1/S.length),E=[0,2,4,7,9],toca=new Set(),alt=Math.min(16,m*.3);
  M.vela=R.map(v=>v*d);M.mostra();
  return anima(folha,passo*S.length+.75,(g,t)=>{
    for(const s of S){
      const u=(t-s.i*passo)/.42,bom=s.nota>=62&&!(s===pior&&s.nota<72);let dy=0,dx=0,k=1;
      if(bom&&u>0&&u<1){dy=-alt*Math.sin(Math.PI*u);k=1+.05*Math.sin(Math.PI*2*u)}else if(!bom&&u>0)dx=5*Math.sin(u*17)*Math.exp(-u*2.2);
      if(u>0&&!toca.has(s)){toca.add(s);if(bom){const n=s.i+seq;som?.nota(64+E[n%5]+12*(Math.floor(n/5)%2),{vol:s.nota>=86?.26:.15,dur:s.nota>=86?1.1:.7})}else som?.nota(52,{vol:.14,dur:.5})}
      const X=s.x+dx,Y=s.y+dy,h=s.h*k;g.drawImage(s.c,X,Y+s.h-h,s.w,h);
      if(s.ouro&&u>0){g.globalAlpha=Math.max(0,1-Math.abs(u-.45)/.75);g.drawImage(s.ouro,X,Y+s.h-h,s.w,h);g.globalAlpha=1;pintaFaiscas(g,s.F,t-s.i*passo-.1)}
    }
  }).finally(()=>{M.vela=[0,0,0,0];M.mostra()});
}
