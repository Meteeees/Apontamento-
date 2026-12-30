// Mão simulada: transforma um caminho em movimento de caneta com tempo, velocidade e força.
// Devagar na curva fechada, solta na reta; mais força descendo, menos subindo.
import {sorteio} from './lapis.js';
export function simula(tracos,{meio=40,ritmo=1,forca=.5,al=.95,az=.8,sem=3,treme=0,hz=240}={}){
  const r=sorteio(sem),v0=meio*4.6*ritmo,saida=[];let T=0,antes=null;
  for(const {tipo,segs} of tracos){
    const P=[],q=new Set();segs.forEach((s,i)=>{if(i)q.add(P.length-1);P.push(...(i?s.slice(1):s))});
    if(antes)T+=.09+Math.hypot(P[0][0]-antes[0],P[0][1]-antes[1])/(v0*2.6);
    antes=P[P.length-1];
    if(P.length<2||tipo==='d'){const [x,y]=P[0];saida.push({tipo,pts:[0,1,2,3,4,5,6,7].map(i=>({x:x+i*.12,y:y+i*.1,p:forca*Math.min(1,(i+1)/3),al,az,t:T+i*.008}))});T+=.07;continue}
    const n=P.length,v=P.map((p,i)=>{
      if(!i||i===n-1)return v0*.12;if(q.has(i))return v0*.08;
      const a=P[Math.max(0,i-2)],b=P[Math.min(n-1,i+2)],A=Math.hypot(p[0]-a[0],p[1]-a[1]),B=Math.hypot(b[0]-p[0],b[1]-p[1]),C=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const S=Math.abs((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))/2,R=S<1e-6?1e9:A*B*C/(4*S);
      return v0*Math.min(1.45,Math.max(.3,Math.cbrt(R/meio/.42)));
    }),ds=P.map((p,i)=>i?Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]):0),ac=v0*v0/meio*1.6;
    for(let i=1;i<n;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]**2+2*ac*ds[i]));
    for(let i=n-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+2*ac*ds[i+1]));
    const t=[0];for(let i=1;i<n;i++)t.push(t[i-1]+2*ds[i]/(v[i]+v[i-1]+1e-6));
    const F=t[n-1],pts=[];let i=1,f=forca,f1=r()*9,f2=r()*9;
    for(let u=0;;u+=1/hz){
      const w=Math.min(u,F);while(i<n-1&&t[i]<w)i++;
      const k=(w-t[i-1])/((t[i]-t[i-1])||1),a=P[i-1],b=P[i],d=ds[i]?(b[1]-a[1])/ds[i]:0;
      f+=(forca*(1+.34*d)-f)*.09;const borda=Math.min(1,(w+.012)/.045,(F-w+.012)/.045);
      const tr=treme*meio;
      pts.push({x:a[0]+(b[0]-a[0])*k+tr*Math.sin(w*52+f1),y:a[1]+(b[1]-a[1])*k+tr*Math.sin(w*47+f2),p:Math.max(.02,f*borda),al,az,t:T+w,l:b[2]});
      if(u>=F)break;
    }
    saida.push({tipo,pts});T+=F;
  }
  return saida;
}
