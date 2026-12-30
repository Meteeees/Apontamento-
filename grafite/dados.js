// Guarda o progresso no navegador e, quando a página está no Claude, também no banco dela.
// Cada documento leva "em" (hora em que mudou); entre duas cópias, vale a mais nova.
import {dia,ORDEM,MAIUSCULAS,NUMEROS,semAcento} from './conteudo.js';
export const D=new Map();
let idb=null,col=null,ouvinte=()=>{},erroAviso=()=>{};
const sujo=new Map();let relogio=0,gravando=false;
export const aoMudar=f=>ouvinte=f,aoFalhar=f=>erroAviso=f;
export const estado={nuvem:false,local:false};

const pede=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function abreLocal(){
  try{const r=indexedDB.open('grafite',1);r.onupgradeneeded=()=>r.result.createObjectStore('docs');
    idb=await Promise.race([pede(r),new Promise((_,no)=>setTimeout(()=>no(new Error('demorou')),2500))]);
    const s=idb.transaction('docs').objectStore('docs'),[k,v]=await Promise.all([pede(s.getAllKeys()),pede(s.getAll())]);k.forEach((c,i)=>D.set(c,v[i]));estado.local=true;
  }catch{idb=null}
}
async function abreNuvem(){
  if(!window.claude?.use)return;
  try{
    const [db,user]=await Promise.all([window.claude.use('db'),window.claude.use('user')]),id=await user?.id?.();if(!db||!id)return;
    const c=db.collection('data/users/'+id);let q=await c.get();if(q.metadata?.fromCache&&q.empty)q=await c.get();
    const la=new Map(q.docs.map(s=>[s.id,s.data()])),corte=Math.max(D.get('apagou')?.em||0,la.get('apagou')?.em||0);let mudou=false; // o que é mais velho que o último "apagar tudo" não volta
    for(const [k,v] of [...D])if((v.em||0)<corte){D.delete(k);local(k);mudou=true}
    for(const [k,v] of la){const a=D.get(k);if((v.em||0)>=corte&&(!a||(v.em||0)>(a.em||0))){D.set(k,structuredClone(v));local(k,v);mudou=true}}
    if(q.metadata?.fromCache)return; // sem resposta certa do banco, não escreve por cima
    col=c;estado.nuvem=true;
    for(const [k,v] of D)if(!k.startsWith('_')&&(v.em||0)>(la.get(k)?.em??-1))sujo.set(k,1);
    for(const k of la.keys())if(!D.has(k))sujo.set(k,1);
    agenda();if(mudou)ouvinte();
  }catch(e){console.warn('banco',e?.code||e)}
}
export async function abre(){await abreLocal();abreNuvem()}
const local=(k,v)=>{try{const s=idb?.transaction('docs','readwrite').objectStore('docs');v?s?.put(v,k):s?.delete(k)}catch{}};
export function salva(k,v){v.em=Date.now();D.set(k,v);local(k,v);if(!k.startsWith('_')){sujo.set(k,1);agenda()}}
const agenda=()=>{clearTimeout(relogio);relogio=setTimeout(grava,900)};
async function grava(){
  if(gravando||!col)return;gravando=true;
  for(const k of [...sujo.keys()]){sujo.delete(k);const v=D.get(k);
    try{if(v)await col.doc(k).set(structuredClone(v));else await col.doc(k).delete()}
    catch(e){if(['revoked','not_granted','capability_disabled','capability_removed','invalid_argument'].includes(e?.code)){if(e.code!=='invalid_argument'){col=null;estado.nuvem=false}break}
      if(e?.code==='quota_exceeded'){erroAviso('O espaço da página encheu. O progresso segue salvo neste tablet.');break}
      sujo.set(k,1);await new Promise(r=>setTimeout(r,1500+Math.random()*1500));break}
  }
  gravando=false;if(sujo.size)agenda();
}
export async function apagaTudo(){
  const K=[...D.keys()].filter(k=>!k.startsWith('_'));D.clear();P=null;for(const k of K)sujo.set(k,1);
  await new Promise(ok=>{try{const t=idb.transaction('docs','readwrite');t.objectStore('docs').clear();t.oncomplete=t.onabort=t.onerror=ok}catch{ok()}});
  salva('apagou',{});clearTimeout(relogio);for(let i=0;i<20&&col&&(gravando||sujo.size);i++)await(gravando?new Promise(r=>setTimeout(r,250)):grava());
}

// ---- perfil ----
export const CFG={mina:'HB',papel:'sulfite',som:true,volume:.7,direto:true,previsao:24,canhoto:false,incl:0,deita:true,borracha:2.4,meioLetra:13,meioPalavra:7,forca:[.1,.32,.62],calibrado:0};
let P=null;
export function perfil(){
  if(P&&D.get('perfil')===P)return P;
  P=D.get('perfil');if(!P){P={mm:0,dias:{},recordes:{},cfg:{}};D.set('perfil',P)}
  P.cfg={...CFG,...P.cfg};P.dias||={};P.recordes||={};for(const k of Object.keys(P.dias).sort().slice(0,-40))delete P.dias[k].partes; // dia antigo guarda só o total
  return P;
}
export const salvaPerfil=()=>salva('perfil',perfil());
export const hoje=()=>{const p=perfil(),d=dia();return p.dias[d]||={n:0,soma:0,seg:0,mm:0,partes:{}}};

// ---- letras ----
const chave=c=>'l-'+c.codePointAt(0).toString(16);
export const letra=c=>D.get(chave(c))||null;
// firmar leva dias: o nível 4 pede dois dias diferentes de treino e o 5 pede três
export const nivelDe=l=>{if(!l||!l.n)return 0;const d=l.hist?.length||0;return l.media>=90&&l.mem>=3&&d>=3?5:l.media>=83&&l.n>=6&&d>=2?4:l.media>=75&&l.n>=4?3:l.media>=64?2:1};
const ESPERA=[0,1,2,4,8,16];
export function anotaLetra(ch,nota,modo,amostra,erro){
  const c=/[\p{L}]/u.test(ch)?semAcento(ch):ch;if(!/[a-zA-Z0-9]/.test(c))return null;
  const l={ch:c,n:0,mem:0,media:0,melhor:0,hist:[],erros:{},...(letra(c)||{})},antes=nivelDe(l),d=dia();
  const a=!l.n?1:modo==='tracar'?.1:modo==='memoria'?.3:.24;l.media=l.n?l.media+(nota-l.media)*a:nota*(modo==='tracar'?.85:1);
  l.n++;if(modo==='memoria'&&nota>=75)l.mem++;if(modo!=='tracar'&&amostra&&nota>=l.melhor){l.melhor=nota;l.amostra=amostra}
  const h=l.hist=[...(l.hist||[])],u=h[h.length-1];if(u&&u[0]===d){u[1]=Math.round((u[1]*u[2]+nota)/(u[2]+1));u[2]++}else h.push([d,Math.round(nota),1]);if(h.length>60)h.shift();
  const e={};for(const k in l.erros){const v=Math.round(l.erros[k]*90)/100;if(v>.25)e[k]=v}if(erro)e[erro]=(e[erro]||0)+1;l.erros=e; // o erro antigo vai perdendo peso
  const nv=l.nivel=nivelDe(l),p=new Date();p.setDate(p.getDate()+ESPERA[nv]);l.prox=dia(p);
  salva(chave(c),l);return{antes,agora:nv,l};
}
export const dominio=()=>ORDEM.reduce((s,c)=>s+nivelDe(letra(c)),0)/(ORDEM.length*5);
export const postura=()=>{const v=dominio();return v>=.92?7:v>=.78?6:v>=.62?5:v>=.46?4:v>=.3?3:v>=.16?2:v>=.05?1:0};
// quais letras treinar: as mais fracas e as que já venceram o prazo, sem repetir família
export function escolhe(n,familiaDe){
  const d=dia(),V=ORDEM.map((c,i)=>{const l=letra(c),nv=nivelDe(l);return{c,v:(5-nv)*1.2+(l?(100-l.media)/22:2.2-i*.07)+(l?.prox&&l.prox<=d?1.4:l?-.9:0)-(i>22?3:i>19?.8:0)+Math.random()*.7}}).sort((a,b)=>b.v-a.v),R=[];
  for(const x of V){if(R.length>=n)break;if(!R.some(r=>familiaDe(r)===familiaDe(x.c)))R.push(x.c)}
  for(const x of V){if(R.length>=n)break;if(!R.includes(x.c))R.push(x.c)}
  return R;
}

// ---- traços guardados: inteiros em centésimos da altura da letra ----
function enxuga(P,e){if(P.length<3)return P;const a=P[0],b=P.at(-1),x=b[0]-a[0],y=b[1]-a[1],L=Math.hypot(x,y);let m=0,k=0;for(let i=1;i<P.length-1;i++){const d=L>1e-6?Math.abs(x*(P[i][1]-a[1])-y*(P[i][0]-a[0]))/L:Math.hypot(P[i][0]-a[0],P[i][1]-a[1]);if(d>m){m=d;k=i}}return m<=e?[a,b]:[...enxuga(P.slice(0,k+1),e).slice(0,-1),...enxuga(P.slice(k),e)]}
export function guardaTracos(T,{x,base,meio}){return T.map(t=>{const P=enxuga(t.pts.map(p=>[(p[0]-x)/meio*100,(base-p[1])/meio*100]),1.4).map(p=>[Math.round(p[0]),Math.round(p[1])]);return P.flatMap((p,i)=>i?[p[0]-P[i-1][0],p[1]-P[i-1][1]]:p)})}
export const abreTracos=V=>V.map(s=>{let x=s[0],y=s[1];const P=[[x/100,y/100]];for(let i=2;i<s.length;i+=2)P.push([(x+=s[i])/100,(y+=s[i+1])/100]);return P});

// ---- lápis gasto ----
export const VIDA=[25,40,60,80,100]; // metros de cada lápis, depois sempre 100
export function lapisGasto(mm){let m=mm/1000,i=0;for(;;){const v=VIDA[Math.min(i,VIDA.length-1)];if(m<v)return{feitos:i,resta:1-m/v,falta:v-m,vida:v};m-=v;i++}}
export const PREMIOS=['noite','vinho','mata','ameixa','cobre','ouro'];
export const treinou=d=>!!d&&(d.n>0||d.jogos>0);
export function dias(){ // dias seguidos até hoje (ou até ontem, se hoje ainda não treinou)
  const p=perfil(),d=new Date();let n=0;if(!treinou(p.dias[dia(d)]))d.setDate(d.getDate()-1);while(treinou(p.dias[dia(d)])){n++;d.setDate(d.getDate()-1)}return n;
}
export {MAIUSCULAS,NUMEROS};
