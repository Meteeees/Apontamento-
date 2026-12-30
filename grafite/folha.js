// A folha: recebe a caneta, guarda os traços e manda o motor desenhar.
import {Motor,Riscador,mina,une} from './lapis.js';
import {preve} from './preve.js';
import {simula} from './mao.js';
const PI=Math.PI,entre=(v,a,b)=>v<a?a:v>b?b:v;

function pose(e,canhoto){ // altura e direção do corpo da caneta
  if(e.altitudeAngle!==undefined&&e.pointerType==='pen'&&(e.altitudeAngle<PI/2-.01||e.azimuthAngle))return[e.altitudeAngle,e.azimuthAngle];
  const x=Math.tan((e.tiltX||0)*PI/180),y=Math.tan((e.tiltY||0)*PI/180);
  if(!x&&!y)return[.95,canhoto?PI-.8:.8];
  return[Math.atan(1/Math.hypot(x,y)),Math.atan2(y,x)];
}
// traço: {id:mina ou 'borracha', sem, des, pts:[[x,y,carga,altura,direção,ms,força crua],…], demo}
export class Folha{
  constructor(caixa,{cfg,som}){
    this.caixa=caixa;this.cfg=cfg;this.som=som;this.tracos=[];this.desgaste={};this.caneta=false;this.pontos=0;
    this.cima=document.createElement('canvas');this.cima.className='cima';this.cima.hidden=true;caixa.append(this.cima);this.g=this.cima.getContext('2d');
    this.impresso=document.createElement('canvas');this.cria();
    this.vigia=new ResizeObserver(()=>this.mede());this.vigia.observe(caixa);
  }
  cria(){
    this.tela?.remove();const t=this.tela=document.createElement('canvas');t.className='papel';this.caixa.prepend(t);
    this.motor=new Motor(t,{direto:this.cfg.direto!==false,papel:this.cfg.papel});this.motor.aoVoltar=()=>{this.imprime();this.refaz()};
    const cru='onpointerrawupdate' in window&&window.isSecureContext;
    t.addEventListener('pointerdown',e=>this.desce(e));t.addEventListener(cru?'pointerrawupdate':'pointermove',e=>this.anda(e));
    if(cru)t.addEventListener('pointermove',e=>{if(this.vivo?.pid===e.pointerId&&!this.vivo.cru)this.anda(e)});
    for(const n of ['pointerup','pointercancel','lostpointercapture'])t.addEventListener(n,e=>this.sobe(e));
    for(const n of ['contextmenu','touchstart','touchmove','selectstart','dragstart'])t.addEventListener(n,e=>e.preventDefault(),{passive:false});
    this.w=0;this.mede();
  }
  mede(){
    const r=this.caixa.getBoundingClientRect(),d=window.devicePixelRatio||1,w=Math.round(r.width),h=Math.round(r.height);
    if(!w||!h||w===this.w&&h===this.h&&d===this.d)return;
    this.w=w;this.h=h;this.d=d;const W=Math.round(w*d),H=Math.round(h*d);
    for(const c of [this.cima,this.impresso]){c.width=W;c.height=H}
    this.g.setTransform(d,0,0,d,0,0);this.motor.tamanho(W,H);this.termina();this.imprime();this.refaz();this.aoMedir?.(w,h);
  }
  get mm(){return this.cfg.mm||(this.d>=1.3?9/this.d:6)} // px de CSS por milímetro; a tela do Tab S10 Lite tem 9 px do aparelho por mm
  // ---- desenho impresso no papel (pautas e letras-guia) ----
  imprime(f){
    if(f!==undefined)this.arte=f;const c=this.impresso;if(!this.w)return;
    if(this.arte){const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(this.d,0,0,this.d,0,0);g.lineCap=g.lineJoin='round';this.arte(g,this.w,this.h);this.motor.guia(c)}
    else this.motor.guia(null);
    this.motor.mostra();
  }
  papel(p){this.cfg.papel=p;this.motor.papel(p);this.refaz()}
  // ---- caneta ----
  desce(e){
    const cn=e.pointerType==='pen',c=this.cfg;if(this.trava)return;
    if(cn){this.caneta=true;if(!c.canetaVista)c.canetaVista=c.soCaneta=true} // viu a caneta: dali em diante a palma não risca
    else if(e.pointerType==='touch'&&c.soCaneta){this.aoDedo?.();return}
    if(this.vivo){if(!cn||this.vivo.cn||this.vivo.tr.demo)return;const t=this.vivo.tr;this.vivo=null;this.resto=null;this.som?.para();this.tracos=this.tracos.filter(q=>q!==t);this.refaz()} // a palma encostou antes da ponta
    if(e.pointerType==='mouse'&&e.button)return;
    e.preventDefault();try{this.tela.setPointerCapture(e.pointerId)}catch{}
    const r=this.tela.getBoundingClientRect(),apaga=this.cfg.mina==='borracha'||cn&&(e.buttons&34)>0||this.apagando;
    this.org=[r.left,r.top];this.para?.();this.efeito?.();
    this.comeca({id:apaga?'borracha':this.minaFixa||this.cfg.mina,pid:e.pointerId,cn});
    this.amostra(e);this.som?.toque(this.vivo.c);this.aoDescer?.(this.vivo.tr);
  }
  anda(e){
    const v=this.vivo;if(!v||v.pid!==e.pointerId)return;v.cru=e.type==='pointerrawupdate';
    const L=e.getCoalescedEvents?.();if(L?.length)for(const q of L)this.amostra(q);else this.amostra(e);
    if(this.motor.direto&&v.cru)this.pinta();
  }
  sobe(e){const v=this.vivo;if(!v||v.pid!==e.pointerId)return;if(e.type==='pointercancel')v.tr.cortado=true;this.termina()}
  amostra(e){
    const v=this.vivo,x=e.clientX-this.org[0],y=e.clientY-this.org[1],t=e.timeStamp,[al,az]=pose(e,this.cfg.canhoto),P=v.tr.pts,u=P[P.length-1];
    let f=e.pressure,vel=0;
    if(u){const dt=t-u[5];if(dt<=0&&x===u[0]&&y===u[1])return;const d=Math.hypot(x-u[0],y-u[1]);if(dt>=0&&!d&&Math.abs(f-u[6])<.004)return;v.vel+=(d/Math.max(dt,1)-v.vel)*.35;vel=v.vel}
    const real=v.cn||f>0&&f!==.5&&f!==1;
    this.poe(x,y,real?this.forca(f):entre(.62-.2*vel,.3,.62)*Math.min(1,(P.length+2)/7),al,az,t,real?f:0,vel);
  }
  forca(f){const [a,b,c]=this.cfg.forca||[.1,.32,.62];return f<=a?.2*f/a:f<=b?.2+.3*(f-a)/(b-a):f<=c?.5+.35*(f-b)/(c-b):Math.min(1,.85+.15*(f-c)/(1-c||1))}
  // ---- traço, venha da caneta ou da mão simulada ----
  comeca({id,pid=-1,cn=false,demo=false}){
    const d=this.d,ap=id==='borracha',des=demo?0:this.desgaste[id]||0,sem=(Math.random()*1e9)|0,m=mina(id);
    const tr={id,sem,des,pts:[],demo};this.tracos.push(tr);
    this.vivo={tr,pid,cn,m,ap,vel:0,c:.3,R:new Riscador(m,this.mm*d,sem,des,{deita:this.deita??1,borracha:ap?this.cfg.borracha||2.2:0})};
  }
  poe(x,y,c,al,az,t,f=0,vel=0){
    const v=this.vivo,P=v.tr.pts,u=P[P.length-1],d=this.d;
    if(u){const k=entre(.5+vel*2.2,.5,1);x=u[0]+(x-u[0])*k;y=u[1]+(y-u[1])*k;c=u[2]+(c-u[2])*.5} // tira só o tremido do sensor
    v.c=c;P.push([x,y,c,al,az,t,f]);v.R.ponto({x:x*d,y:y*d,c,al,az});
    this.som?.risca(vel*1000/this.mm,c,v.ap);this.aoAndar?.(v.tr,P[P.length-1],vel);
    this.agenda||=requestAnimationFrame(()=>{this.agenda=0;this.pinta()});
  }
  pinta(){
    const v=this.vivo,M=this.motor;let r=this.resto,p=null;this.resto=null;
    if(v){
      const q=v.R.tira();if(q.n){M.carimba(q.b,q.n,v.m,v.ap?2:0);r=une(r,q.ret)}
      if(!v.ap){const d=this.d,u=v.tr.pts[v.tr.pts.length-1],h=v.tr.demo?0:this.cfg.previsao??24;
        p=v.R.rabicho(u&&h?preve(v.tr.pts.slice(-14).map(a=>[a[0],a[1],a[5]]),h).map(a=>({x:a[0]*d,y:a[1]*d,c:u[2],al:u[3],az:u[4]})):[]);
        r=une(r,p.ret);this.resto=p.ret}
    }
    if(r)M.mostra(r);if(p?.n)M.carimba(p.b,p.n,v.m,1);
  }
  termina(){
    const v=this.vivo;if(!v)return;v.R.fim();this.vivo.fim=true;
    const q=v.R.tira();if(q.n)this.motor.carimba(q.b,q.n,v.m,v.ap?2:0);this.vivo=null;
    const r=une(this.resto,q.ret);this.resto=null;if(r)this.motor.mostra(r);
    this.som?.para();if(!v.tr.demo&&!v.ap)this.desgaste[v.tr.id]=v.R.des;
    if(!v.tr.demo)this.mmFeitos=v.ap?0:v.R.s/this.d/this.mm;
    this.aoTerminar?.(v.tr,v);const L=this.fila;if(L&&!this.vivo){this.fila=null;for(const f of L)f()}
  }
  livre(f){if(this.vivo)(this.fila||=[]).push(f);else f()} // faz agora ou assim que a caneta levantar
  // ---- folha inteira ----
  refaz(){
    const M=this.motor;if(!this.w)return;M.limpa();
    for(const tr of this.tracos){const vivo=this.vivo?.tr===tr,m=mina(tr.id),ap=tr.id==='borracha',R=new Riscador(m,this.mm*this.d,tr.sem,tr.des,{deita:this.deita??1,borracha:ap?this.cfg.borracha||2.2:0});
      for(const p of tr.pts)R.ponto({x:p[0]*this.d,y:p[1]*this.d,c:p[2],al:p[3],az:p[4]});if(vivo)this.vivo.R.tira();else R.fim();const q=R.tira();M.carimba(q.b,q.n,m,ap?2:0)}
    M.mostra();
  }
  limpa(){this.para?.();this.efeito?.();this.vivo=null;this.fila=null;this.som?.para();this.tracos=[];this.resto=null;this.motor.esconde=[0,0,0,0];this.motor.vela=[0,0,0,0];this.motor.limpa();this.motor.mostra()}
  desfaz(){for(let i=this.tracos.length-1;i>=0;i--)if(!this.tracos[i].demo){const t=this.tracos.splice(i,1)[0];this.refaz();return t}}
  tira(f){this.tracos=this.tracos.filter(t=>!f(t));this.refaz()}
  // ---- mão que mostra ----
  mostraEscrita(caminhos,{meio,ritmo=1,forca=.5,boneco,id,aoPonto,espera=0}={}){
    this.para?.();const S=simula(caminhos,{meio,ritmo,forca,hz:120});
    return new Promise(ok=>{
      let i=0,k=0,t0=0,rq=0;const fim=v=>{cancelAnimationFrame(rq);if(this.vivo?.tr.demo)this.termina();this.para=null;boneco?.solta();ok(v)};
      this.para=()=>fim(false);
      const passo=T=>{
        t0||=T+espera;const t=(T-t0)/1000;
        while(i<S.length){
          const s=S[i];if(!k){if(s.pts[0].t>t){boneco?.voa(i?S[i-1].pts.at(-1):null,s.pts[0],t);break}this.comeca({id:id||'HB',demo:true})}
          while(k<s.pts.length&&s.pts[k].t<=t){const p=s.pts[k],a=s.pts[k-1]||p,v=k?Math.hypot(p.x-a.x,p.y-a.y)/Math.max(1e-3,p.t-a.t)/1000:0;this.poe(p.x,p.y,p.p,p.al,p.az,p.t*1000,0,v);boneco?.vai(p.x,p.y,p.p);aoPonto?.(p,i);k++}
          if(k<s.pts.length)break;this.termina();i++;k=0;
        }
        if(i>=S.length)fim(true);else rq=requestAnimationFrame(passo);
      };
      rq=requestAnimationFrame(passo);
    });
  }
}
