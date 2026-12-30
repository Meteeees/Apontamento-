// Páginas do app: início, letras, palavras, jogos, evolução, ajustes e resumo.
import {compoe,limpaTexto} from './modelo.js';
import * as T from './conteudo.js';
import * as DD from './dados.js';
import {JOGOS} from './jogos.js';
import {lapisSVG} from './boneco.js';
import {MINAS,CORES,PAPEIS} from './lapis.js';
const {round,min,max}=Math,$=s=>document.querySelector(s);
export const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const n1=v=>v.toFixed(1).replace('.',',').replace(',0',''),val=(k,v,u)=>k==='volume'?round(v*100)+'%':n1(+v)+u;

// ---- desenhos feitos com as próprias letras ----
export function dDe(txt,x=0,y=0,k=1){return compoe(txt).tracos.map(t=>{const P=t.segs.flat();return'M'+P.filter((_,i)=>i%2===0||i===P.length-1).map(p=>`${round((x+p[0]*k)*10)/10} ${round((y-p[1]*k)*10)/10}`).join('L')+(P.length<2||t.tipo==='d'?'h.1':'')}).join('')}
export function svgTexto(txt,cls='',alto=[-1160,680]){const w=compoe(txt).largura;return`<svg viewBox="-30 ${alto[0]} ${w+60} ${alto[1]-alto[0]}" aria-hidden="true"><path class="cur ${cls}" style="stroke-width:52" d="${dDe(txt)}"/></svg>`}
export function svgTracos(V,cls='seu',{folga=.12,quadro}={}){
  const S=DD.abreTracos(V),P=S.flat();if(!P.length)return'';const b=quadro||[min(...P.map(p=>p[0]))-folga,min(...P.map(p=>p[1]))-folga,max(...P.map(p=>p[0]))+folga,max(...P.map(p=>p[1]))+folga],z=v=>round(v*1000)/10;
  return`<svg viewBox="${z(b[0])} ${z(-b[3])} ${z(b[2]-b[0])} ${z(b[3]-b[1])}" aria-hidden="true"><path class="cur ${cls}" d="${S.map(s=>'M'+s.map(p=>`${z(p[0])} ${z(-p[1])}`).join('L')+(s.length<2?'h.1':'')).join('')}"/></svg>`;
}
const quadroLetra=c=>{const w=compoe(c).largura/500;return[-.45,-1.4,w+.45,2.45]};

function pagina(app,html){const p=$('#pagina');p.innerHTML=html;p.hidden=false;app.tela('pagina');p.scrollTop=0;return p}
const liga=(p,sel,f)=>p.querySelectorAll(sel).forEach(e=>e.addEventListener('click',()=>f(e.dataset,e)));

// ---- início ----
export function lado(app){
  const p=DD.perfil(),novo=!p.comecou,foco=app.focoDoDia(),d=new Date(),seg=new Date(d);seg.setDate(d.getDate()-(d.getDay()+6)%7);
  const sem=['seg','ter','qua','qui','sex','sáb','dom'].map((n,i)=>{const x=new Date(seg);x.setDate(seg.getDate()+i);const k=T.dia(x),ok=DD.treinou(p.dias[k]);return`<li class="${ok?'ok':''} ${k===T.dia()?'hoje':''}">${n}<b>${ok?'×':x.getDate()}</b></li>`}).join('');
  const g=DD.lapisGasto(p.mm),k=DD.dias(),dom=round(DD.dominio()*100),e=$('#lado');
  const cart=(id,nome,fala,des,cl='')=>`<button class="cartao ${cl}" data-ir="${id}">${des}<div><b>${nome}</b><span>${fala}</span></div></button>`;
  e.innerHTML=(novo?`<h1>Primeiro, a sua letra de hoje</h1><p class="apoio">Escreva uma frase do seu jeito. Ela mostra o que treinar e fica guardada para você comparar depois.</p>
    <button class="botao ouro grande" data-ir="retrato">Escrever a primeira frase</button><button class="botao" data-ir="sessao">Pular e começar o treino</button>`
  :`<div><h1>${DD.treinou(p.dias[T.dia()])?`Já treinou hoje. Mais um pouco de ${foco.join(' e ')}?`:`Hoje: letras ${foco.join(' e ')}`}</h1><p class="apoio" style="margin-top:8px">Aquecimento, duas letras, palavras com elas e um jogo.</p></div>
    <button class="botao ouro grande" data-ir="sessao">Começar 10 min</button><ul class="semana" aria-label="Dias treinados nesta semana">${sem}</ul>
    <div class="lapisvida">${lapisSVG(app.minaDe(),{c:round(52+138*g.resta)})}<span>${T.NIVEIS[DD.postura()]}, ${dom}% do alfabeto${k>1?`, ${k} dias seguidos`:''}.<br>Este lápis ainda escreve ${n1(g.falta)} m.</span></div>`)
  +`<div class="cartoes">${cart('letras','Letras','Uma por vez, da mão à memória',svgTexto('Aa'))}${cart('palavras','Palavras','Temas, frases e o seu texto',svgTexto('flor'))}${cart('jogos','Jogos','Luz, corda, raio e música',`<svg viewBox="0 0 150 74" aria-hidden="true"><path class="cur" d="${dDe('ee',34,56,.075)}"/><g fill="#e3b75b"><circle cx="27" cy="30" r="13" opacity=".25"/><circle cx="27" cy="30" r="6"/><path d="M96 4 82 34h11l-7 28 25-36H99l10-22z"/></g></svg>`)}
  ${cart('livre','Folha livre','Papel, lápis e borracha',`<svg viewBox="0 0 150 74" aria-hidden="true"><path fill="#f4f0e7" d="M10 4h84v66H10z"/><g stroke="#b9a7cf">${[18,30,42,54].map(y=>`<path d="M16 ${y}h72"/>`).join('')}</g><g transform="translate(52 46) rotate(-26) scale(.62)">${lapisSVG('2B',{c:120}).replace(/^<svg[^>]*>|<\/svg>$/g,'')}</g></svg>`)}
  ${cart('evolucao','Evolução','Antes e depois da sua letra',svgTexto('eu','o',[-560,60]),'largo')}</div>`;
  liga(e,'[data-ir]',q=>app.ir(q.ir));
}

// ---- letras ----
export function letras(app){
  const cel=c=>{const l=DD.letra(c),nv=DD.nivelDe(l);return`<button class="lt" data-l="${c}" style="--v:${nv*20}%" aria-label="Letra ${c}, ${l?`média ${round(l.media)}`:'ainda não treinada'}">${l?.amostra?svgTracos(l.amostra,'seu',{quadro:quadroLetra(c)}):svgTracosModelo(c)}${l?.n?`<small>${round(l.media)}</small>`:''}<i></i></button>`};
  const g=(nome,fala,L)=>`<section><h2>${nome}</h2><p class="apoio" style="margin:4px 0 12px">${fala}</p><div class="letras">${L.map(cel).join('')}</div></section>`;
  const p=pagina(app,`<div><h1>Escolha uma letra</h1><p class="apoio" style="margin-top:6px">Cada quadro mostra a sua melhor. A barra enche conforme a letra firma.</p></div>${T.FAMILIAS.map(f=>g(f.nome,f.fala,[...f.de])).join('')}${g('Maiúsculas','Todas começam na linha de cima.',T.MAIUSCULAS)}${g('Números','Mesma altura das maiúsculas.',T.NUMEROS)}`);
  liga(p,'[data-l]',q=>app.letra(q.l));
}
const svgTracosModelo=c=>{const b=quadroLetra(c);return`<svg viewBox="${b[0]*100} ${-b[3]*100} ${(b[2]-b[0])*100} ${(b[3]-b[1])*100}" aria-hidden="true"><path class="cur" d="${dDe(c,0,0,.2)}"/></svg>`};

// ---- palavras ----
export function palavras(app,tema=app.tema||0){
  app.tema=tema;const per=DD.perfil(),t=T.TEMAS[tema];
  const p=pagina(app,`<div><h1>Escolha o que escrever</h1><p class="apoio" style="margin-top:6px">Você copia uma vez e escreve outra de memória.</p></div>
  <section><div class="fila">${T.TEMAS.map((x,i)=>`<button class="filtro" data-t="${i}" aria-pressed="${i===tema}">${x.nome}</button>`).join('')}</div><div class="fila" style="margin-top:14px">${t.palavras.map(w=>`<button class="pal" data-w="${w}">${w}</button>`).join('')}</div></section>
  <section class="painel"><h3>Seu texto</h3><textarea id="seutexto" maxlength="600" placeholder="Um bilhete, uma receita, a letra de uma música que você gosta">${esc(per.texto||'')}</textarea><div class="fila" style="margin-top:10px"><button class="botao ouro" id="btexto"><span>Escrever este texto</span></button><span class="apoio" id="avtexto"></span></div></section>
  <section><h2 style="margin-bottom:12px">Frases</h2><div class="frases">${T.FRASES.map((f,i)=>`<button class="pal" data-f="${i}">${f}${T.AUTOR[f]?`<small>${T.AUTOR[f]}</small>`:''}</button>`).join('')}</div></section>`);
  liga(p,'[data-t]',q=>{const y=p.scrollTop;palavras(app,+q.t);p.scrollTop=y});liga(p,'[data-w]',q=>app.texto(q.w,{memoria:true}));liga(p,'[data-f]',q=>app.texto(T.FRASES[q.f],{}));
  const a=$('#seutexto');a.addEventListener('input',()=>{per.texto=a.value;clearTimeout(a.t);a.t=setTimeout(DD.salvaPerfil,700)});
  $('#btexto').addEventListener('click',()=>{const s=limpaTexto(a.value);if(!s){$('#avtexto').textContent='Escreva algo acima primeiro.';a.focus();return}app.texto(s,{})});
}

// ---- jogos ----
const CENA={
  vaga:`<rect width="440" height="150" fill="#110c16"/><circle cx="262" cy="70" r="74" fill="#4a3a35"/><circle cx="262" cy="70" r="56" fill="#cdbf9f"/><circle cx="262" cy="70" r="42" fill="#f4f0e7"/><clipPath id="lz"><circle cx="262" cy="70" r="72"/></clipPath><g clip-path="url(#lz)"><path class="cur" style="stroke:#5c3d7c;stroke-width:4.5" d="${dDe('saudade',74,98,.105)}"/></g><g transform="translate(300 52)"><circle r="20" fill="#f0ca6c" opacity=".35"/><ellipse cx="-8" cy="-10" rx="5" ry="11" transform="rotate(-40)" fill="#f4ecdd"/><ellipse cx="8" cy="-10" rx="5" ry="11" transform="rotate(40)" fill="#f4ecdd"/><ellipse cy="-3" rx="4" ry="6" fill="#2b2036"/><ellipse cy="6" rx="6" ry="8" fill="#f0ca6c"/></g><g fill="#e3b75b"><circle cx="52" cy="36" r="2"/><circle cx="110" cy="112" r="1.6"/><circle cx="392" cy="30" r="2"/><circle cx="372" cy="118" r="1.6"/></g>`,
  corda:`<rect width="440" height="150" fill="#4a3166"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#e3b75b" stroke-width="31" d="M58 100C120 100 120 40 180 40S240 108 296 108 350 52 386 46"/><path stroke="#f4f0e7" stroke-width="26" d="M58 100C120 100 120 40 180 40S240 108 296 108 350 52 386 46"/><path stroke="#3a393e" stroke-width="3.4" d="M58 100C118 102 122 42 180 38S236 104 280 110"/></g><circle cx="58" cy="100" r="21" fill="#f4f0e7" stroke="#e3b75b" stroke-width="3"/><circle cx="386" cy="46" r="21" fill="#f0ca6c" stroke="#a57c34" stroke-width="3"/><g transform="translate(280 110) rotate(47) scale(.8)">${lapisSVG('HB',{c:120}).replace(/^<svg[^>]*>|<\/svg>$/g,'')}</g>`,
  raio:`<rect width="440" height="150" fill="#31253f"/><path fill="#5c3d7c" d="M0 0h440v38q-60 30-120 6t-128 10T70 50 0 44z"/><path fill="#f0ca6c" d="M262 18 214 84h34l-22 52 74-74h-36l26-44z"/><path fill="#a57c34" d="M262 18 214 84h12l44-66z"/><path class="cur" style="stroke:#cda8de;stroke-width:4;opacity:.8" d="${dDe('lua',46,116,.082)}"/><path class="cur" style="stroke:#cda8de;stroke-width:4;opacity:.28" d="${dDe('sol',310,116,.082)}"/>`,
  lacos:`<rect width="440" height="150" fill="#f4f0e7"/><g stroke="#b9a7cf"><path d="M0 70h440M0 130h440"/></g><path fill="none" stroke="#3a393e" stroke-width="3.6" stroke-linecap="round" d="${dDe('eeeeeeee',26,130,.12)}"/><g fill="#a57c34">${[[78,52],[134,42],[190,54],[246,36]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="7" ry="5.4" transform="rotate(-18 ${x} ${y})"/><path d="M${x+5} ${y-22}h2.6v22h-2.6z"/>`).join('')}</g>`,
};
export function jogos(app){
  const r=DD.perfil().recordes,p=pagina(app,`<div><h1>Escolha um jogo</h1><p class="apoio" style="margin-top:6px">Todos valem como treino e contam metros no lápis.</p></div><div class="jogos">${JOGOS.map(j=>`<button class="jogo" data-j="${j.id}"><svg viewBox="0 0 440 150" aria-hidden="true">${CENA[j.id]}</svg><div><b>${j.nome}</b><p>${j.fala}</p><em>${r[j.id]?`Recorde: ${r[j.id]} ${j.un}`:`Treina ${j.treina}`}</em></div></button>`).join('')}</div>`);
  liga(p,'[data-j]',q=>app.jogo(q.j));
}

// ---- evolução ----
export const PARTES=[['forma','Forma'],['tamanho','Tamanho'],['linha','Linha'],['inclinacao','Inclinação'],['espaco','Espaço'],['fluidez','Fluidez']];
export const barras=o=>PARTES.filter(([k])=>o[k]!==undefined).map(([k,n])=>`<div class="bar"><span>${n}</span><div><i style="width:${round(o[k])}%"></i></div><b>${round(o[k])}</b></div>`).join('');
export function evolucao(app){
  const p=DD.perfil(),R=[...DD.D].filter(([k])=>k.startsWith('retrato-')).map(x=>x[1]).sort((a,b)=>a.quando-b.quando),a=R[0],b=R.length>1?R.at(-1):null,V=Object.entries(p.dias).filter(([,d])=>d.n).sort((x,y)=>x[0]<y[0]?-1:1).slice(-30).map(([d,x])=>({d,v:round(x.soma/x.n),x}));
  const ult=V.slice(-5),pt={};for(const [k] of PARTES){let s=0,n=0;for(const u of ult){const q=u.x.partes?.[k];if(q){s+=q[0];n+=q[1]}}if(n)pt[k]=s/n}
  const g=DD.lapisGasto(p.mm),dif=b?b.nota-a.nota:0,h=b?(dif>0?`Sua letra subiu ${dif} pontos desde ${T.curto(a.dia)}`:dif<0?`Sua letra caiu ${-dif} pontos desde ${T.curto(a.dia)}`:`Sua letra está firme desde ${T.curto(a.dia)}`):a?'O ponto de partida está guardado':'Guarde a sua letra de hoje';
  const ret=(r,t)=>`<div><b>${t}, ${T.curto(r.dia)}</b> <span class="apoio">nota ${r.nota}</span><div class="retrato">${r.linhas.map(l=>svgTracos(l,'',{folga:.3})).join('')}</div></div>`;
  const e=pagina(app,`<div class="fila" style="justify-content:space-between"><h1>${h}</h1><button class="botao ouro" id="novor"><span>${a?'Escrever a frase de hoje':'Escrever a primeira frase'}</span></button></div>
  ${a?`<section class="painel moldura"><div class="duas">${ret(a,'Antes')}${b?ret(b,'Depois'):`<p class="apoio" style="align-self:center">Escreva a mesma frase daqui a uma semana. As duas aparecem lado a lado.</p>`}</div></section>`:''}
  ${V.length?`<section class="painel"><h3>Nota média por dia de treino</h3><div class="graf" id="graf"></div><details><summary>Ver em tabela</summary><table><tr><th>Dia</th><th>Nota</th><th>Letras e palavras</th><th>Metros</th></tr>${[...V].reverse().map(v=>`<tr><td>${T.curto(v.d)}</td><td>${v.v}</td><td>${v.x.n}</td><td>${n1(v.x.mm/1000)}</td></tr>`).join('')}</table></details></section>`:''}
  <div class="duas">${Object.keys(pt).length?`<section class="painel"><h3>O que mais segura a sua nota</h3>${barras(pt)}<p class="apoio" style="margin-top:8px">Média dos últimos ${ult.length>1?`${ult.length} dias`:'treinos'}.</p></section>`:''}
  <section class="painel"><h3>Estojo</h3><p class="apoio" style="margin-bottom:12px">${g.feitos?`${g.feitos} ${g.feitos>1?'lápis gastos':'lápis gasto'} e ${n1(p.mm/1000)} m escritos.`:`${n1(p.mm/1000)} m escritos.`} Faltam ${n1(g.falta)} m para acabar este${g.feitos<DD.PREMIOS.length?` e abrir a cor ${CORES[DD.PREMIOS[g.feitos]].nome.toLowerCase()}`:''}.</p><div class="estojo">${lapisSVG('HB',{c:round(52+138*g.resta)})}${DD.PREMIOS.map((c,i)=>`<span class="${i<g.feitos?'':'nao'}">${lapisSVG(c,{c:150})}</span>`).join('')}</div></section></div>`);
  $('#novor').addEventListener('click',()=>app.ir('retrato'));if(V.length)grafico($('#graf'),V);
}
function grafico(el,V){
  const des=()=>{
    const w=el.clientWidth,h=190,x0=34,x1=w-46,y=v=>14+(100-v)/100*(h-44),x=i=>V.length<2?(x0+x1)/2:x0+(x1-x0)*i/(V.length-1),u=V.length-1,cada=Math.ceil(V.length/max(2,w/90));
    el.innerHTML=`<svg role="img" aria-label="Nota média de ${V.length} dias, a última é ${V[u].v}">${[0,50,100].map(v=>`<path stroke="#4b3b5e" d="M${x0} ${y(v)}H${x1}"/><text x="${x0-8}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}
    <path fill="none" stroke="#e3b75b" stroke-width="2" stroke-linejoin="round" d="M${V.map((v,i)=>`${x(i)} ${y(v.v)}`).join('L')}"/>${V.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v.v)}" r="4.5" fill="#e3b75b" stroke="#231a30" stroke-width="2"/>`).join('')}
    ${V.map((v,i)=>(u-i)%cada?'':`<text x="${x(i)}" y="${h-8}" text-anchor="middle">${T.curto(v.d)}</text>`).join('')}<text x="${x(u)+10}" y="${y(V[u].v)+5}" style="font:700 17px Goldman;fill:#f4ecdd">${V[u].v}</text></svg><div class="dicaG" hidden></div>`;
    const d=el.lastChild;el.onpointermove=e=>{const r=el.getBoundingClientRect(),q=e.clientX-r.left;let k=0;V.forEach((_,i)=>{if(Math.abs(x(i)-q)<Math.abs(x(k)-q))k=i});d.hidden=false;d.textContent=`${T.curto(V[k].d)}: ${V[k].v}`;d.style.left=min(w-60,max(60,x(k)))+'px';d.style.top=y(V[k].v)+'px'};el.onpointerleave=()=>d.hidden=true;
  };
  des();new ResizeObserver(()=>{if(el.isConnected&&el.clientWidth!==el.w){el.w=el.clientWidth;des()}}).observe(el);
}

// ---- fim de sessão, de folha e de jogo ----
export function resumo(app,{titulo,sub,nota,unidade='',partes,mostra=[],botoes,extra=''}){
  const p=pagina(app,`<section class="painel moldura"><div class="fila" style="justify-content:space-between;gap:20px"><div><h1>${esc(titulo)}</h1><p class="apoio" style="margin-top:8px;font-size:17px">${esc(sub||'')}</p></div>${nota!==undefined?`<div style="text-align:right"><span class="num" style="font-size:54px">${nota}</span><div class="apoio">${unidade}</div></div>`:''}</div></section>
  ${extra}<div class="duas">${partes?`<section class="painel"><h3>Como ficou</h3>${partes}</section>`:''}${mostra.length?`<section class="painel"><h3>Suas melhores de hoje</h3><div class="letras">${mostra.map(l=>`<div class="lt" style="--v:${DD.nivelDe(l)*20}%">${svgTracos(l.amostra,'seu',{quadro:quadroLetra(l.ch)})}<small>${l.melhor}</small><i></i></div>`).join('')}</div></section>`:''}</div>
  <div class="fila">${botoes.map((b,i)=>`<button class="botao ${i?'':'ouro'}" data-b="${i}"><span>${esc(b.t)}</span></button>`).join('')}</div>`);
  liga(p,'[data-b]',q=>botoes[q.b].f());
}

// ---- ajustes ----
export function ajustes(app){
  const c=app.cfg,m=app.medida,ch=(k,t,s)=>`<li><div id="r-${k}">${t}<small>${s}</small></div><button class="chave" role="switch" aria-checked="${!!c[k]}" aria-labelledby="r-${k}" data-k="${k}"></button></li>`,
  fx=(k,t,s,a,b,p,u)=>`<li><label for="f-${k}">${t} <b id="v-${k}">${val(k,c[k],u)}</b><small>${s}</small></label><input type="range" id="f-${k}" data-u="${u}" min="${a}" max="${b}" step="${p}" value="${c[k]}"></li>`;
  const p=pagina(app,`<h1>Ajustes</h1><div class="duas"><section class="painel"><h3>Mão e caneta</h3><ul class="linhas">${ch('canhoto','Escrevo com a esquerda','Passa os lápis para o outro lado.')}${ch('soCaneta','Só a caneta risca','O dedo e a palma não marcam o papel.')}
  ${fx('previsao','Adiantar o traço','Mais alto: menos atraso. Baixe se a ponta tremer.',0,40,2,' ms')}${ch('direto','Desenho direto na tela','Mais rápido. Desligue se a folha piscar.')}
  <li><div>Peso da mão<small>${c.calibrado>=60?'Já ajustado ao seu jeito de apertar.':'Ajusta sozinho nos primeiros traços.'}</small></div><button class="botao" id="recal">Medir de novo</button></li>
  <li><div>Última medida da caneta<small>${m?`${m.hz} pontos por segundo, força de ${n1(m.f[0]*100)}% a ${n1(m.f[1]*100)}%, ${m.incl?`inclinação de ${m.incl}°`:'sem inclinação'}, desenho direto ${app.folha.motor.direto?'ligado':'desligado'}.`:'Risque algo com a caneta e volte aqui.'}</small></div></li></ul></section>
  <section class="painel"><h3>Papel e som</h3><ul class="linhas"><li><div>Papel<small>Caderno é liso, desenho é áspero.</small></div><div class="fila">${Object.entries(PAPEIS).map(([k,v])=>`<button class="filtro" data-p="${k}" aria-pressed="${c.papel===k}">${v.nome}</button>`).join('')}</div></li>
  ${ch('deita','Deitar para sombrear','Com a caneta bem inclinada, a lateral da mina risca.')}${fx('volume','Volume','Chiado do lápis e notas.',0,1,.05,'')}</ul></section>
  <section class="painel"><h3>Letra modelo</h3><ul class="linhas">${fx('meioLetra','Altura da letra sozinha','Letras pequenas, da base à linha do meio.',8,18,1,' mm')}${fx('meioPalavra','Altura nas palavras','Caderno comum tem uns 3 mm. Diminua aos poucos.',3,11,.5,' mm')}${fx('incl','Inclinação','Zero é a letra em pé, como nas escolas.',0,20,1,'°')}</ul></section>
  <section class="painel"><h3>Dados</h3><ul class="linhas"><li><div>Onde fica o progresso<small>${DD.estado.nuvem?'Na sua conta do Claude e neste aparelho.':DD.estado.local?'Só neste aparelho.':'Só até fechar a página: o navegador não deixou guardar.'}</small></div></li><li><div>Apagar tudo<small>Notas, amostras, recordes, lápis e folha livre.</small></div><button class="botao" id="apaga">Apagar</button></li></ul></section></div>
  <details class="painel" id="lic"><summary>Letras baseadas na fonte Playwrite Brasil, da TypeTogether. Ver licenças</summary><pre class="apoio" style="white-space:pre-wrap;font-family:inherit;margin:8px 0 0"></pre></details>`);
  $('#lic').addEventListener('toggle',async e=>{const q=e.target.querySelector('pre');if(!q.textContent)q.textContent=await fetch('licencas.txt').then(r=>r.ok?r.text():Promise.reject()).catch(()=>'Não consegui abrir as licenças agora.')});
  liga(p,'.chave',(q,e)=>{c[q.k]=!c[q.k];e.setAttribute('aria-checked',c[q.k]);DD.salvaPerfil();app.aplica(q.k)});
  p.querySelectorAll('input[type=range]').forEach(e=>{const k=e.id.slice(2);e.addEventListener('input',()=>{c[k]=+e.value;$('#v-'+k).textContent=val(k,c[k],e.dataset.u);app.aplica(k)});e.addEventListener('change',DD.salvaPerfil)});
  liga(p,'[data-p]',(q)=>{app.folha.papel(q.p);DD.salvaPerfil();p.querySelectorAll('[data-p]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===q.p))});
  $('#recal').addEventListener('click',e=>{c.calibrado=0;app.forcas=[];DD.salvaPerfil();e.target.textContent='Pronto, escreva algo';});
  $('#apaga').addEventListener('click',async e=>{const b=e.target;if(b.dataset.ok){b.disabled=true;b.textContent='Apagando…';await DD.apagaTudo();app.zerado();return}b.dataset.ok=1;b.textContent='Apagar mesmo';b.style.borderColor='var(--erro)';setTimeout(()=>{if(b.isConnected){delete b.dataset.ok;b.textContent='Apagar';b.style.borderColor=''}},5000)});
}
