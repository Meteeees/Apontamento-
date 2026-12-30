// node --test testes/avalia.test.mjs testes/conteudo.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import {avalia,completo} from '../avalia.js'; import {escreve} from './escritor.mjs';
import {compoe,limpaTexto} from '../modelo.js'; import {preve} from '../preve.js';
const C=(txt,meio=38,modo='copiar',incl=0)=>({txt,x:40,base:200,meio,modo,incl});
const nota=(c,o)=>avalia(c,escreve(c,o)),tem=(r,t)=>r.dicas.some(d=>d.tipo===t);
const PALAVRAS=['saudade','jabuti','felizes','Grafite','queijo','xícara','coração','pão de queijo','Um pequeno jabuti'];
test('quem copia igual ao modelo tira quase tudo',()=>{for(const w of PALAVRAS){const r=nota(C(w),{natural:0});assert.ok(r.nota>=96,`${w} ${r.nota} ${r.dicas[0]?.texto}`)}});
test('toda letra sozinha é reconhecida, copiando e traçando',()=>{
  for(const c of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ãéíõúç')for(const modo of['copiar','tracar']){const r=nota(C(c,84,modo),{natural:.6});assert.ok(r.nota>=88,`${c} ${modo} ${r.nota} ${r.dicas.map(d=>d.texto)}`);assert.equal(r.ordem,true,c)}});
test('quanto pior a escrita, menor a nota',()=>{for(const w of ['saudade','jabuti','Grafite']){let a=101;for(const natural of [0,3,5,7.5]){const m=[1,2,3,4].map(sem=>nota(C(w),{natural,sem}).nota).reduce((x,y)=>x+y)/4;assert.ok(m<a+.6,`${w} ${natural}: ${m} depois de ${a}`);a=m}assert.ok(a<74,`${w} ${a}`)}});
test('reconhece cada defeito',()=>{
  assert.ok(tem(nota(C('saudade'),{incl:18}),'inclina'));assert.ok(!tem(nota(C('saudade',38,'copiar',15),{incl:15}),'inclina'));
  assert.ok(tem(nota(C('saudade'),{escala:.65}),'baixo'));assert.ok(tem(nota(C('saudade'),{sobe:.3}),'voa'));assert.ok(tem(nota(C('saudade'),{sobe:-.3}),'fura'));
  assert.ok(tem(nota(C('saudade'),{largura:.55}),'junto'));assert.ok(tem(nota(C('saudade'),{largura:1.8}),'longe'));
  assert.ok(tem(nota(C('a',80),{abre:.6}),'abre'));assert.ok(tem(nota(C('o',80),{abre:.6}),'abre'));assert.ok(tem(nota(C('leite'),{letra:0,espreme:.12}),'laco'));
  assert.ok(tem(nota(C('jiboia'),{semPingo:true}),'falta'));assert.ok(tem(nota(C('dúvida'),{semPingo:true}),'falta'));assert.ok(tem(nota(C('tatu'),{semPingo:true}),'falta'));
  assert.ok(tem(nota(C('saudade'),{pula:3}),'letra'));assert.equal(nota(C('o',80),{inverte:true}).ordem,'sentido');
});
test('outra palavra não passa',()=>{for(const [a,b] of [['saudade','montanha'],['jabuti','coelho'],['felizes','martelo']])assert.ok(nota(C(a),{texto:b}).nota<55,`${a} ${b} ${nota(C(a),{texto:b}).nota}`)});
test('mão que empaca perde fluidez',()=>{const a=nota(C('saudade'),{}).partes.fluidez,b=nota(C('saudade'),{para:12}).partes.fluidez;assert.ok(b<a-15,`${a} ${b}`)});
test('sabe quando a palavra acabou',()=>{for(const w of PALAVRAS){const c=C(w),T=escreve(c,{});assert.equal(completo(c,T),2,w);assert.equal(completo(c,T.slice(0,1).map(t=>({...t,pts:t.pts.slice(0,t.pts.length*.3|0)}))),0,w)}});
test('sem traço, sem nota',()=>{assert.equal(avalia(C('a'),[]),null);assert.ok(avalia(C('a',80),[{id:'HB',pts:[[50,190,.5,1,1,0,.4],[50.5,190,.5,1,1,8,.4]]}]).nota<20)});
test('texto livre vira só o que o modelo sabe escrever',()=>{assert.equal(limpaTexto(' Olá,  “mundo” — 2ª vez… '),'Olá, "mundo" - 2 vez...');for(const c of limpaTexto('Ünico ñ ok'))assert.ok(compoe(c))});
test('previsão erra bem menos que o atraso',()=>{let e=0,l=0;for(const s of escreve(C('saudade'),{ritmo:1.6})){const P=s.pts.map(p=>[p[0],p[1],p[5]]);for(let i=14;i<P.length-6;i+=2){const q=preve(P.slice(i-13,i+1),24).at(-1)||P[i],z=P[i+6];e+=Math.hypot(q[0]-z[0],q[1]-z[1]);l+=Math.hypot(P[i][0]-z[0],P[i][1]-z[1])}}assert.ok(e<l*.35,`${e} ${l}`)});
