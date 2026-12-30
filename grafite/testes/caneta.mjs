// Faz um treino inteiro com uma caneta simulada, num navegador de verdade.
// node testes/caneta.mjs [largura] [altura]   (precisa do Playwright)
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const RAIZ=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),TIPO={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{
  const f=path.join(RAIZ,path.normalize(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));
  if(!f.startsWith(RAIZ)||!fs.existsSync(f)){r.writeHead(404).end();return}
  r.writeHead(200,{'content-type':TIPO[path.extname(f)]||'text/plain; charset=utf-8'});fs.createReadStream(f).pipe(r);
}).listen(0,'127.0.0.1');
await new Promise(r=>srv.once('listening',r));
const w=+process.argv[2]||1408,h=+process.argv[3]||880,t0=Date.now(),diz=(...a)=>console.log(`${((Date.now()-t0)/1000).toFixed(0).padStart(3)}s`,...a);
const b=await chromium.launch(),p=await b.newPage({viewport:{width:w,height:h}}),erros=[];
p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
try{
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await p.waitForFunction(()=>window.grafite,null,{timeout:9000});
  await p.evaluate(async()=>{
    const {simula}=await import('./mao.js'),{compoe,emTela}=await import('./modelo.js'),D=ms=>new Promise(r=>setTimeout(r,ms)),mv='onpointerrawupdate' in window&&isSecureContext?'pointerrawupdate':'pointermove',$=s=>document.querySelector(s);
    const ev=(k,x,y,f)=>{const t=grafite.folha.tela,r=t.getBoundingClientRect();t.dispatchEvent(new PointerEvent(k,{pointerId:7,pointerType:'pen',clientX:r.left+x,clientY:r.top+y,pressure:k==='pointerup'?0:f,tiltX:30,tiltY:25,bubbles:true,cancelable:true,buttons:1}))};
    const escreve=async(txt,c)=>{const S=simula(emTela(compoe(txt),c),{meio:c.meio,ritmo:4,hz:110,treme:.02,sem:Math.random()*1e6|0}),t0=performance.now();
      for(const s of S){while(performance.now()-t0<s.pts[0].t*1000)await D(1);ev('pointerdown',s.pts[0].x,s.pts[0].y,.3);for(const q of s.pts){while(performance.now()-t0<q.t*1000)await D(1);ev(mv,q.x,q.y,.15+q.p*.4)}ev('pointerup',s.pts.at(-1).x,s.pts.at(-1).y,0)}};
    window.titulo=()=>$('#titulo').textContent;
    // escreve cada campo da folha que está aberta
    window.campos=async()=>{const ex=grafite.ex;for(const c of ex.campos){let n=0;while(ex.ativo!==c||!grafite.pronto){if(n++>900)return'esperou demais por '+c.txt;await D(10)}
        await escreve(c.txt,c);await D(20);grafite.pronto?.();n=0;while(!c.r){if(n++>400)return'sem nota em '+c.txt;await D(10)}}
      return ex.campos.map(c=>c.modo[0]+c.r.nota).join(' ')};
    window.lacos=()=>{const f=grafite.folha,m=Math.min(10*f.mm,f.h/6.2);return escreve('e'.repeat(Math.min(15,Math.floor(f.w/m/1.05)-1)),{x:34,base:30+1.35*m,meio:m,incl:0})};
    window.segueLuz=async()=>{let s=-1,on=false,x=0,y=0,u=null;while(titulo()==='Vaga-lume'){const A=grafite.alvo;if(A&&A!==u){if(A.s!==s){if(on)ev('pointerup',x,y);on=false;await D(40);({x,y,s}=grafite.alvo);ev('pointerdown',x,y,.3);on=true}else{x+=(A.x-x)*.6;y+=(A.y-y)*.6;ev(mv,x,y,.3)}u=A}await D(8)}if(on)ev('pointerup',x,y)};
  });
  const vira=(t,ms=20000)=>p.waitForFunction(t=>titulo().startsWith(t),t,{timeout:ms}),segue=()=>p.click('#opcoes .botao.ouro',{timeout:9000});
  await p.evaluate(()=>{grafite.focoDoDia(true);grafite.ir('sessao')});await vira('Laços');await p.waitForTimeout(300);
  for(let i=0;i<4&&await p.evaluate(()=>titulo()==='Laços');i++){await p.evaluate(()=>lacos());await p.waitForTimeout(300)}diz('laços feitos'); // em pé cabem menos laços por linha
  for(const c of await p.evaluate(()=>grafite.foco)){await vira('Letra '+c);await p.waitForFunction(c=>grafite.ex?.campos[0].txt===c,c,{timeout:9000});diz('letra',c+':',await p.evaluate(()=>campos()));await segue()}
  await vira('Palavras');await p.waitForFunction(()=>grafite.ex?.campos[0].txt.length>1);diz('palavras:',await p.evaluate(()=>campos()));await segue();
  await vira('Vaga-lume');const luz=p.evaluate(()=>segueLuz()).catch(()=>{});await vira('Para fechar',60000);await luz;diz('vaga-lume feito');
  await p.waitForFunction(()=>grafite.ex?.campos[0].txt.includes(' ')||grafite.ex?.campos[0].txt.length>9,null,{timeout:9000});
  for(;;){diz('frase:',await p.evaluate(()=>{window.antes=grafite.ex;return campos()}));await p.waitForFunction(()=>grafite.ex!==antes||document.querySelector('#opcoes .botao'),null,{timeout:9000});if(await p.evaluate(()=>grafite.ex===antes))break}
  await segue();await p.waitForFunction(()=>document.body.dataset.tela==='pagina',null,{timeout:9000});diz('resumo:',await p.textContent('#pagina h1'));
}catch(e){erros.push(e.message.split('\n')[0]+' em "'+await p.evaluate(()=>titulo()).catch(()=>'?')+'"')}
await b.close();srv.close();diz(erros.length?'erros: '+erros.join(' | '):'sem erros');process.exitCode=erros.length?1:0;
