// O conteúdo só pode ter letra que o modelo sabe desenhar.
import test from 'node:test';import assert from 'node:assert/strict';
import {compoe,limpaTexto} from '../modelo.js';import * as T from '../conteudo.js';
const TUDO=[...T.PALAVRAS,...T.FRASES,T.RETRATO];
test('palavras e frases saem inteiras',()=>{for(const t of TUDO)assert.equal(limpaTexto(t),t)});
test('todo caractere tem traço',()=>{for(const c of new Set([...TUDO.join(''),...T.ORDEM,...T.MAIUSCULAS]))if(c!==' ')assert.ok(compoe(c).tracos.length,c)});
test('a corda bamba usa palavras de um traço só',()=>{assert.equal(T.CORDAS.length,8);for(const w of T.CORDAS.flat())assert.equal(compoe(w).tracos.length,1,w)});
test('famílias cobrem o alfabeto sem repetir',()=>assert.equal([...T.FAMILIAS.map(f=>f.de).join('')].sort().join(''),'abcdefghijklmnopqrstuvwxyz'));
test('sempre há três palavras curtas para treinar',()=>{for(const c of T.ORDEM){const P=T.palavrasCom([c],{n:3,max:9});assert.equal(new Set(P).size,3,c);assert.ok(P.every(p=>p.length<=9),c)}});
test('a frase do retrato tem quase todas as letras',()=>{const s=new Set(T.semAcento(T.RETRATO).toLowerCase());assert.deepEqual(T.ORDEM.filter(c=>!s.has(c)).sort(),['k','w','y'])});
