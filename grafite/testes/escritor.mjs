// Escritores simulados: pegam o modelo, estragam de um jeito conhecido e devolvem traços como os da folha.
import {compoe,emTela} from '../modelo.js';
import {simula} from '../mao.js';
import {sorteio} from '../lapis.js';
export function escreve(campo,{sem=1,natural=1,incl=0,escala=1,sobe=0,largura=1,abre=0,espreme=1,letra,inverte,semPingo,pula,ritmo=1.3,treme=0,torto=0,ondula=0,para=0,texto}={}){
  const r=sorteio(sem*97+13),g=()=>(r()+r()+r()-1.5)/1.5,{x,base,meio}=campo,txt=texto||campo.txt,m=compoe(txt);
  let T=m.tracos.map(t=>({tipo:t.tipo,segs:t.segs.map(s=>s.map(p=>[p[0]/500,p[1]/500,p[2]]))}));
  if(semPingo)T=T.filter(t=>t.tipo==='m');
  if(pula!==undefined)T=T.map(t=>({...t,segs:t.segs.map(s=>s.filter(p=>Math.floor(p[2])!==pula)).filter(s=>s.length>1||t.tipo==='d')})).filter(t=>t.segs.length);
  const pl={},f1=r()*9,f2=r()*9,f3=r()*9,f4=r()*9;
  const de=l=>pl[l]||={dy:g()*.05*natural+(torto?g()*torto:0),s:1+g()*.06*natural,w:1+g()*.05*natural,i:g()*3*natural};
  const cx={};for(const t of T)for(const s of t.segs)for(const p of s){const l=Math.floor(p[2]);(cx[l]||=[1e9,-1e9]);cx[l][0]=Math.min(cx[l][0],p[0]);cx[l][1]=Math.max(cx[l][1],p[0])}
  T=T.map(t=>({...t,segs:t.segs.map(s=>s.map(p=>{
    const l=Math.floor(p[2]),q=de(l),alvo=letra===undefined||letra===l,c=(cx[l][0]+cx[l][1])/2;let X=p[0],Y=p[1];
    X=c+(X-c)*q.w*(alvo?espreme:1);Y=Y*q.s*(alvo?escala:1)+q.dy+(alvo?sobe:0);
    X+=natural*.035*Math.sin(Y*3.1+X*1.7+f1)+natural*.02*Math.sin(X*5+f2);Y+=natural*.03*Math.sin(X*3.3+f3)+natural*.018*Math.sin(Y*5.2+X*2+f4);
    Y+=ondula*Math.sin(X*.5);X+=Y*Math.tan((incl+q.i)*Math.PI/180);
    return[X*largura,Y,p[2]];
  }))}));
  if(abre)T=T.map(t=>({...t,segs:t.segs.map(s=>{const l=Math.floor(s[0][2]);if(letra!==undefined&&l!==letra)return s;return s.map((p,i)=>{const k=Math.max(0,1-i/44);return[p[0]-abre*k*.8,p[1]-abre*k*.5,p[2]]})})}));
  if(inverte)T=T.map(t=>t.tipo==='m'?{...t,segs:t.segs.slice().reverse().map(s=>s.slice().reverse())}:t);
  const tela=T.map(t=>({tipo:t.tipo,segs:t.segs.map(s=>s.map(p=>[x+p[0]*meio,base-p[1]*meio,p[2]]))}));
  let atraso=0;
  return simula(tela,{meio,ritmo,treme,sem}).map((s,i)=>({id:'HB',sem:i,des:0,pts:s.pts.flatMap((p,k)=>{
    const q=[p.x+g()*.15,p.y+g()*.15,p.p,p.al,p.az,p.t*1000+atraso,p.p*.6];
    if(!para||s.pts.length<60||k%Math.round(s.pts.length/para)!==7)return[q];
    const R=[q];for(let j=1;j<44;j++)R.push([q[0]+g()*.2,q[1]+g()*.2,q[2],q[3],q[4],q[5]+j*4.17,q[6]]);atraso+=184;return R; // a mão empaca
  })}));
}
