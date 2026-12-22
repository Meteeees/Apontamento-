/*
 * Voz: faz no app o que a frase pediu, com as mesmas gravações das telas, e devolve cartões prontos para mostrar e falar. Sem tela.
 * Só age sobre uma frase falada ou escrita pela pessoa: nenhum endereço (link) executa comando.
 *
 * Um cartão: { tipo: 'feito' | 'info' | 'pergunta' | 'duvida' | 'fim', ic, cor, t (título), s (detalhe), l: [[esquerda, direita]], aviso,
 *   fala (quando é diferente do título), fichas: [{ nome, v, op: [[id, nome, cor]] }], desfaz, ir, irN }
 */
import { S, diaDe, salvarDia, tend, uid } from './estado.js';
import * as C from './calc.js';
import { iso, somaDias, deIso, numDia, fmtN } from './calc.js';
import { ALIMENTOS, REFS, refPadrao } from './alimentos.js';
import { R, MODOS, matDe, diaR, copiaDia, salvarDiaR, salvarSessao, apagarSessao, salvarTarefa, apagarTarefa, salvarFoco } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { F, catDe, contaDe, metaDe, ehCartao, salvarLanc, apagarLanc, garantirConta } from './fin-estado.js';
import * as M from './fin-calc.js';
import { pagarFixa, repetirLanc, avisoLimite } from './fin-lancar.js';
import { focoAgora, tempoFoco, comecarFoco, pausarFoco, blocoDeEstudo } from './foco.js';
import { agora } from './sincronia.js';
import { entender, plano } from './voz.js';

const { hm, durTxt } = K;
const r$ = v => M.reais(v, { forcar: true }); // quem pergunta em voz alta quer ver a resposta, mesmo com o olho fechado
const junta = (...x) => x.filter(Boolean).join(' · ');
const lista = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`;
const vezes = (n, um, mais) => `${n} ${n === 1 ? um : mais}`;
const dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const quando = d => { const h = iso(); return d === h ? 'hoje' : d === somaDias(h, -1) ? 'ontem' : d === somaDias(h, 1) ? 'amanhã' : `${K.DIAS_NOME[K.dow(d)]}, ${dm(d)}`; };
const mesmo = (a, b) => plano(a) === plano(b);
const duvida = (t, s = '', x = {}) => ({ tipo: 'duvida', ic: 'info', t, s, ...x });
const info = (ic, t, s = '', x = {}) => ({ tipo: 'info', ic, t, s, ...x });

// ---------------- conversa ----------------
/** Último lançamento feito por voz: "era 45", "muda para mercado". { cmd, id, desfaz, fixa } */
let ultimo = null;
/** Pergunta que o app fez e ainda espera resposta: { falta, cmd } ou { falta: 'acertos', id, q }. */
let espera = null;
let feitos = [];
/** Chamado ao abrir a voz: nada do que foi dito antes conta como resposta. */
export function recomecar() { ultimo = espera = null; feitos = []; }
const pergunta = (falta, cmd, t, s = '', x = {}) => { espera = { falta, cmd, ...x.e }; return { tipo: 'pergunta', ic: 'mic', t, s, ...x }; };

/** Contas fixas que uma frase pode pagar, da mais urgente para a já paga. */
function fixas() {
  const ym = M.ymHoje(), logo = somaDias(iso(), 12), mes = M.contasDoMes(ym).filter(i => i.fx && i.t !== 'g'), outro = M.contasDoMes(M.somaMes(ym, 1)).filter(i => i.fx && i.t !== 'g' && i.st !== 'paga' && !i.semDia && i.data <= logo);
  return [...M.atrasadas().filter(i => i.fx), ...mes.filter(i => i.st !== 'paga'), ...outro, ...mes.filter(i => i.st === 'paga')];
}
/** O que existe no app agora, para o voz.js achar os nomes que a frase usa. */
export function contexto() {
  const hj = iso();
  return {
    hoje: hj, ultimo: ultimo && ultimo.cmd, espera, foco: R.foco, adivinha: M.adivinharCat,
    cats: F.cats.filter(c => !c.arq), contas: F.contas.filter(c => !c.arq), metas: F.metas.filter(m => !m.arq), materias: R.materias,
    fixas: fixas().map(i => ({ chave: i.chave, n: i.d, v: i.v, t: i.t, cat: i.cat })),
    habitos: R.habitos.filter(h => !h.arq).map(h => ({ id: h.id, n: h.nome, tipo: h.tipo, auto: h.auto })),
    blocos: K.blocosDoDia(hj).map(b => ({ id: b.id, n: b.t })), tarefas: R.tarefas.filter(t => !t.feita).map(t => ({ id: t.id, n: t.t })),
    alimentos: [...S.alimentos.map(a => ({ ...a, meu: 1 })), ...ALIMENTOS]
  };
}

// um pedido de cada vez: duas frases (ou uma frase e um toque) seguidas não se misturam
let fila = Promise.resolve();
const naVez = fn => (...a) => { const r = fila.then(() => fn(...a)); fila = r.catch(() => {}); return r; };

/** Faz o que a frase pede. Devolve { cartoes, pergunta (o app perguntou algo), fim (a pessoa se despediu) }. */
export const fazer = naVez(async frase => {
  const cmds = entender(frase, contexto()), tinha = espera, cartoes = [];
  espera = null;
  for (const x of cmds) {
    let c;
    try { c = await ACOES[x.a](x, tinha); } catch (e) { console.warn(e); c = duvida('Não consegui gravar agora.', e.message || ''); }
    if (!c) continue;
    if (c.desfaz) feitos.push(c);
    cartoes.push(c);
  }
  if (cartoes.length) dispatchEvent(new Event('fj-menus'));
  return { cartoes, pergunta: !!espera, fim: cartoes.some(c => c.tipo === 'fim') };
});
/** Desfaz um cartão (o botão dele ou "desfaz"). */
async function voltar(c) {
  if (!c?.desfaz || c.desfeito) return false;
  await c.desfaz(); c.desfeito = true;
  feitos = feitos.filter(x => x !== c);
  if (ultimo?.cartao === c) ultimo = null;
  dispatchEvent(new Event('fj-menus'));
  return true;
}
export const desfazer = naVez(voltar);
/** Toque em uma ficha do cartão: troca a categoria ou a conta, ou responde a pergunta. Devolve o cartão atualizado. */
export const escolheu = naVez(async (c, nome, v) => {
  const x = c.fichas?.find(f => f.nome === nome);
  if (!x || c.desfeito) return c;
  if (x.responde) { espera = null; const n = await ACOES[x.responde.a]({ ...x.responde, [nome]: v }); if (n?.desfaz) feitos.push(n); dispatchEvent(new Event('fj-menus')); return n; }
  const n = await mexer(c.u, { [nome]: v });
  dispatchEvent(new Event('fj-menus'));
  return n;
});

/** "R$ 35,50" → "35 reais e 50 centavos": as vozes do celular leem melhor assim. */
export const falado = t => String(t || '').replace(/−?R\$\s?([\d.]+),(\d\d)/g, (_, a, b) => { const r = +a.replace(/\./g, ''), c = +b; return [r || !c ? vezes(r, 'real', 'reais') : '', c ? vezes(c, 'centavo', 'centavos') : ''].filter(Boolean).join(' e '); }).replace(/ · /g, ', ').replace(/(\d+) min\b/g, '$1 minutos').replace(/\bpág\./g, 'páginas');
/** O que dizer em voz alta. Com os valores escondidos (olho fechado), os números ficam só na tela. */
export function falaDe(cartoes) {
  const txt = cartoes.map(c => [c.fala ?? c.t, F.cfg.oculto && /R\$/.test(c.aviso) ? '' : c.aviso].filter(Boolean).map(t => /[.!?]$/.test(t) ? t : t + '.').join(' ')).join(' ');
  return F.cfg.oculto && /R\$/.test(txt) && cartoes.some(c => c.tipo === 'info') ? 'Está na tela.' : falado(txt);
}

// ---------------- dinheiro ----------------
function fichasLanc(x) {
  const uso = {}; for (const l of F.lancs) if (l.cat) uso[l.cat] = (uso[l.cat] || 0) + 1;
  const par = { comer: 'mercado', mercado: 'comer' }[x.cat], nota = c => c.id === x.cat ? 1e9 : c.id === par ? 1e8 : uso[c.id] || 0;
  const cats = F.cats.filter(c => c.t === x.t && !c.arq).sort((a, b) => nota(b) - nota(a)).map(c => [c.id, c.n, c.cor]);
  const contas = F.contas.filter(c => !c.arq && (x.t === 'd' || c.tipo !== 'cartao')).map(c => [c.id, c.n]);
  return [{ nome: 'cat', v: x.cat, op: cats }, ...(contas.length > 1 ? [{ nome: 'conta', v: x.conta, op: contas }] : [])];
}
/** O cartão de um lançamento que acabou de ser gravado. u: { cmd, id, desfaz, fixa }. */
function cartaoLanc(u) {
  const x = u.cmd, c = catDe(x.cat), nome = x.d || c?.n || '', parte = x.parc ? r$(Math.floor(x.v / x.parc)) : '';
  const t = u.fixa ? `${x.t === 'r' ? 'Recebido' : 'Pago'}: ${x.d}, ${r$(x.v)}` : x.t === 'r' ? `${r$(x.v)} de ${c?.n || 'receita'}` : `${r$(x.v)} em ${c?.n || 'Outros'}`;
  const k = { tipo: 'feito', ic: c?.ic || 'cedula', cor: c?.cor, t, s: junta(!u.fixa && !mesmo(nome, c?.n) && nome, quando(x.data), contaDe(x.conta)?.n, x.parc ? `${x.parc}x de ${parte}` : x.todoMes ? 'todo mês' : ''), u,
    fala: x.parc ? `${t}, em ${x.parc} vezes` : t, aviso: avisoLimite({ t: x.t, cat: x.cat, data: x.data }, { forcar: true }), fichas: u.fixa ? null : fichasLanc(x), desfaz: () => u.desfaz() };
  u.cartao = k; ultimo = u;
  return k;
}
async function lancar(x) {
  if (!x.v) return pergunta('v', x, 'De quanto?', x.d || (x.t === 'r' ? 'Receita' : 'Gasto'));
  if (x.t === 'x') {
    const padrao = (await garantirConta()).id, de = padrao !== x.para ? padrao : M.contasSaldo().find(c => c.id !== x.para)?.id;
    if (!de) return duvida('Você só tem uma conta.', 'Para transferir, crie outra em Finanças.', { ir: '#/financas/ajustes', irN: 'Abrir ajustes' });
    const l = await salvarLanc({ t: 'x', v: x.v, data: x.data, d: '', cat: null, conta: de, para: x.para, ok: true });
    return { tipo: 'feito', ic: 'transferir', t: `${r$(x.v)} para ${contaDe(x.para).n}`, s: junta(`saiu de ${contaDe(de).n}`, quando(x.data)), desfaz: () => apagarLanc(l.id) };
  }
  const cmd = { ...x, cat: catDe(x.cat) ? x.cat : x.t === 'r' ? 'outrasr' : 'outros', conta: contaDe(x.conta) && !(x.t === 'r' && ehCartao(x.conta)) ? x.conta : (await garantirConta()).id, ...(x.parc && { parc: Math.min(72, x.parc) }) };
  const l = { t: cmd.t, v: cmd.v, data: cmd.data, d: cmd.d, cat: cmd.cat, conta: cmd.conta, para: null, ok: cmd.data <= iso() || ehCartao(cmd.conta) };
  const rep = cmd.parc || cmd.todoMes ? await repetirLanc(l, { parcelas: cmd.parc || 1, todoMes: !!cmd.todoMes }) : null;
  if (!rep) await salvarLanc(l);
  const c = cartaoLanc({ cmd, id: rep ? null : l.id, desfaz: rep ? rep.desfaz : () => apagarLanc(l.id) });
  if (x.semConta) c.aviso = junta(`Você não tem ${x.semConta} cadastrado, então saiu de ${contaDe(cmd.conta).n}.`, c.aviso);
  if (!x.d && !catDe(x.cat) && x.t === 'd') { espera = { falta: 'd', cmd }; c.fala = `${r$(x.v)} em Outros. Foi com o quê?`; c.s = junta('Com o que foi? Toque ou fale', c.s); }
  return c;
}
/** Muda o lançamento de um cartão: valor, dia, nome, categoria ou conta. */
async function mexer(u, m) {
  const cmd = { ...u.cmd, ...m }, l = u.id && F.lancs.find(y => y.id === u.id), velho = u.cartao;
  if (u.id && !l) return duvida('Esse lançamento já foi apagado.');
  if (l) { await salvarLanc({ ...l, v: cmd.v, data: cmd.data, d: cmd.d, cat: cmd.cat, conta: cmd.conta, ok: u.fixa || cmd.data <= iso() || ehCartao(cmd.conta) }); u.cmd = cmd; cartaoLanc(u); }
  else { await u.desfaz(); await lancar(cmd); u = ultimo; }
  // o cartão que está na tela continua sendo o mesmo: só o que ele diz muda
  if (velho && velho !== u.cartao) { const n = u.cartao; for (const k of Object.keys(velho)) delete velho[k]; u.cartao = Object.assign(velho, n); }
  if (!feitos.includes(u.cartao)) feitos.push(u.cartao);
  return u.cartao;
}
async function corrigir(x) {
  if (!ultimo) return duvida('Não achei o que corrigir.', 'Diga o gasto de novo, com o valor certo.');
  const { a, ...m } = x, c = await mexer(ultimo, m);
  return c.tipo === 'duvida' ? c : { ...info('check', 'Corrigido', c.t), mudou: c, fala: `Corrigido: ${c.fala || c.t}` };
}
async function pagar(x) {
  const i = fixas().find(y => y.chave === x.chave);
  if (!i) return duvida('Não achei essa conta fixa.', 'Veja a lista em Planejar.', { ir: '#/financas/planejar', irN: 'Abrir Planejar' });
  if (i.st === 'paga') return info('ok', `Já ${i.t === 'r' ? 'recebido' : 'pago'}: ${i.d}`, junta(r$(i.v), quando(i.data)));
  const cmd = { t: i.t, v: x.v || i.v, data: x.data || iso(), d: i.d, cat: i.cat, conta: contaDe(x.conta) ? x.conta : i.conta || (await garantirConta()).id }, l = await pagarFixa(i, { v: cmd.v, data: cmd.data, conta: cmd.conta });
  return cartaoLanc({ cmd, id: l.id, fixa: true, desfaz: () => apagarLanc(l.id) });
}
async function fatura(x) {
  const cs = F.contas.filter(c => c.tipo === 'cartao' && !c.arq), dever = cs.filter(c => { const f = M.fatura(c, M.faturaDaVez(c)); return f.falta && f.st !== 'aberta'; });
  if (!cs.length) return duvida('Você não tem cartão cadastrado.', '', { ir: '#/financas/ajustes', irN: 'Cadastrar cartão' });
  const c = contaDe(x.conta) || (cs.length === 1 ? cs[0] : dever.length === 1 ? dever[0] : null);
  if (!c) return pergunta('cartao', x, 'De qual cartão?', '', { fichas: [{ nome: 'conta', responde: x, op: cs.map(k => [k.id, k.n]) }] });
  const ym = M.faturaDaVez(c), f = M.fatura(c, ym);
  if (!f.falta) return info('cartao', `Nada a pagar no ${c.n}`);
  if (f.st === 'aberta') return info('cartao', `A fatura do ${c.n} ainda está aberta`, junta(`${r$(f.falta)} até agora`, `fecha dia ${dm(f.fecha)}`), { ir: `#/financas/conta/${c.id}`, irN: 'Ver a fatura' });
  const de = await garantirConta(), l = await salvarLanc({ t: 'x', v: f.falta, data: x.data || iso(), d: `Fatura ${c.n}`, conta: de.id, para: c.id, ok: true, fat: ym });
  return { tipo: 'feito', ic: 'cartao', cor: c.cor, t: `Fatura do ${c.n} paga: ${r$(f.falta)}`, s: `saiu de ${de.n}`, desfaz: () => apagarLanc(l.id) };
}
async function guardar(x) {
  const ms = F.metas.filter(m => !m.arq), m = metaDe(x.meta) || (ms.length === 1 ? ms[0] : null);
  if (!ms.length) return duvida('Você ainda não tem uma meta.', 'Crie uma em Planejar para guardar dinheiro nela.', { ir: '#/financas/planejar', irN: 'Abrir Planejar' });
  if (!x.v) return pergunta('v', x, 'De quanto?', m ? m.n : 'Guardar em uma meta');
  if (!m) return pergunta('meta', x, 'Para qual meta?', r$(x.v), { fichas: [{ nome: 'meta', responde: x, op: ms.map(k => [k.id, k.n, k.cor]) }] });
  const conta = contaDe(x.conta) && !ehCartao(x.conta) ? x.conta : (await garantirConta()).id, l = await salvarLanc({ t: x.t, v: x.v, data: x.data, d: '', cat: null, conta, para: m.id, ok: true }), i = M.infoMeta(m);
  return { tipo: 'feito', ic: m.ic || 'cofre', cor: m.cor, t: `${r$(x.v)} ${x.t === 'u' ? 'tirados de' : 'guardados em'} ${m.n}`, s: m.alvo ? `${r$(i.saldo)} de ${r$(m.alvo)}` : `tem ${r$(i.saldo)}`, aviso: x.t === 'g' && i.falta === 0 ? 'Meta completa!' : i.saldo < 0 ? 'A meta ficou no vermelho: confira se o que você guardou está lançado.' : '', desfaz: () => apagarLanc(l.id) };
}

// ---------------- rotina ----------------
/** Grava o dia e diz se ele acabou de ganhar o X. */
async function gravarDia(d) {
  const antes = K.avaliarDia(d.id).estado;
  await salvarDiaR(d);
  if (K.avaliarDia(d.id).estado !== 'x' || antes === 'x') return '';
  const n = K.correnteDias().n;
  return d.id === iso() ? `Dia cumprido: X no calendário.${n > 1 ? ` ${n} dias na corrente.` : ''}` : 'X marcado nesse dia.';
}
const valTxt = (h, s) => `${fmtN(Math.max(0, s.v), 1)} de ${fmtN(s.meta, 1)} ${h.un || (h.tipo === 'tempo' ? 'min' : '')}`.trim();
async function habito(x) {
  const h = R.habitos.find(y => y.id === x.id), data = x.data || iso();
  if (h.auto === 'revisao') return info('trocar', 'A revisão da semana é feita na tela', '', { ir: '#/rotina/evolucao?rev=1', irN: 'Fazer a revisão' });
  if (h.auto === 'estudo' && !x.nega && !x.pula && !x.des) return estudei({ a: 'estudei', min: x.v || null, tipo: 'questoes', mat: null, data });
  if (h.auto === 'agua' && x.v > 0) return agua({ ml: x.v < 20 ? x.v * 250 : x.v, data });
  const d = copiaDia(data), h0 = d.h[h.id], p0 = d.p[h.id], s0 = K.statusHab(h, data), num = h.tipo === 'num' || h.tipo === 'tempo';
  const serve = x.v > 0 && num && (!x.un || (h.tipo === 'tempo' ? /^min/.test(x.un) : plano(h.un || '').slice(0, 3) === x.un.slice(0, 3))); // "20 minutos" não soma em um hábito de páginas
  if (!x.nega && !x.pula && !x.des && !serve && s0.feito) return info(h.ic, `${h.nome} já está feito ${quando(data)}`, h.auto && !(h0 > 0) ? 'O app contou sozinho.' : '', { cor: h.cor });
  if (x.pula) d.p[h.id] = 1;
  else { delete d.p[h.id]; d.h[h.id] = x.nega ? -1 : x.des ? 0 : serve ? Math.max(0, h0 || 0) + x.v : num ? s0.meta : 1; }
  const aviso = await gravarDia(d), s = K.statusHab(h, data), c = K.correnteHab(h);
  const desfaz = async () => { const e = copiaDia(data); if (h0 === undefined) delete e.h[h.id]; else e.h[h.id] = h0; if (p0) e.p[h.id] = p0; else delete e.p[h.id]; await salvarDiaR(e); };
  const t = x.pula ? `${h.nome}: pulado ${quando(data)}` : x.nega ? (h.tipo === 'evitar' ? `${h.nome}: caiu ${quando(data)}` : `${h.nome}: não feito ${quando(data)}`) : x.des ? `${h.nome} desmarcado` : s.feito || !num ? `${h.nome} feito` : `${h.nome}: ${valTxt(h, s)}`;
  return { tipo: 'feito', ic: h.ic, cor: h.cor, t, s: junta(!x.nega && !x.pula && num && s.feito && valTxt(h, s), !x.nega && !x.pula && !x.des && data !== iso() && quando(data), s.feito && c.n > 1 && `corrente: ${c.n} ${c.un[1]}`, x.pula && 'não conta como falha', x.nega && c.n > 0 && 'amanhã não dá para falhar de novo'), aviso, desfaz };
}
async function bloco(x) {
  const data = x.data || iso(), b = K.blocosDoDia(data).find(y => y.id === x.id);
  if (!b) return duvida('Esse bloco não é de hoje.');
  if (b.hab && R.habitos.find(h => h.id === b.hab)?.auto !== 'estudo') return habito({ id: b.hab, data, des: x.des });
  if (K.blocoFeito(b, data) === !x.des) return info(K.iconeBloco(b), `${b.t} já está ${x.des ? 'em aberto' : 'feito'}`, '', { cor: K.corBloco(b) });
  const d = copiaDia(data); if (x.des) delete d.b[b.id]; else d.b[b.id] = 1;
  const aviso = await gravarDia(d);
  return { tipo: 'feito', ic: K.iconeBloco(b), cor: K.corBloco(b), t: x.des ? `${b.t} desmarcado` : `${b.t} feito`, s: junta(b.ini != null && `${hm(b.ini)} às ${hm(b.ini + b.dur)}`), aviso, desfaz: async () => { const e = copiaDia(data); if (x.des) e.b[b.id] = 1; else delete e.b[b.id]; await salvarDiaR(e); } };
}
async function tarefa(x) {
  const t = { t: x.t, data: x.data || null, nota: '', feita: null };
  await salvarTarefa(t);
  return { tipo: 'feito', ic: 'lista', t: `Anotado: ${x.t}`, s: x.data ? quando(x.data) : 'pendência sem data', desfaz: () => apagarTarefa(t.id) };
}
async function feita(x) {
  const t = R.tarefas.find(y => y.id === x.id);
  await salvarTarefa({ ...t, feita: Date.now() });
  return { tipo: 'feito', ic: 'check', t: `Feito: ${t.t}`, s: 'pendência concluída', desfaz: () => salvarTarefa({ ...t, feita: null }) };
}
async function modo(x) {
  const m = MODOS.find(y => y.id === x.modo), d = copiaDia(x.data), m0 = d.modo;
  if (m.id === (R.cfg.modoSemana?.[K.dow(x.data)] || 'normal')) delete d.modo; else d.modo = m.id;
  const aviso = await gravarDia(d);
  return { tipo: 'feito', ic: m.ic, t: `Dia de hoje: ${m.n}`, s: m.d, aviso, desfaz: async () => { const e = copiaDia(x.data); if (m0) e.modo = m0; else delete e.modo; await salvarDiaR(e); } };
}

// ---------------- foco e estudo ----------------
const mudouFoco = () => dispatchEvent(new Event('fj-foco')); // o telas-foco.js liga ou desliga o relógio que avisa
const TIPO_N = { questoes: 'questões', teoria: 'teoria', revisao: 'revisão', simulado: 'simulado', redacao: 'redação' };
async function foco(x) {
  const f = focoAgora(R.foco), nome = f && (matDe(f.mat)?.n || 'Estudo'), ver = { ir: '#/rotina/foco', irN: 'Ver o cronômetro' };
  if (x.faz === 'comecar') {
    if (f) return info('foco', `Já tem um foco ${f.pausado ? 'pausado' : 'correndo'}`, junta(nome, durTxt(tempoFoco(f) / 6e4)), ver);
    const b = blocoDeEstudo(), usa = b && (!x.mat || K.materiaDoBloco(b) === x.mat) ? b : null, mat = x.mat || (usa ? K.materiaDoBloco(usa) : null), alvo = x.min ? Math.min(600, x.min) : usa?.dur || 0;
    await comecarFoco({ mat, tipo: x.tipo || usa?.tipo || 'questoes', bloco: usa?.id, alvo, modo: x.pomo ? 'pomo' : x.min ? 'livre' : R.cfg.modoFoco, lembra: false });
    mudouFoco();
    return { tipo: 'feito', ic: 'foco', cor: matDe(mat)?.cor, t: `Foco começou${mat ? `: ${matDe(mat).n}` : ''}`, s: R.foco.modo === 'pomo' ? `pomodoro ${R.cfg.foco}/${R.cfg.pausa}` : alvo ? `meta de ${durTxt(alvo)}` : 'sem tempo marcado', ...ver, desfaz: async () => { await salvarFoco(null); mudouFoco(); } };
  }
  if (!f) return info('foco', 'Não tem foco correndo', 'Diga "começa o foco" para iniciar.');
  if (x.faz !== 'terminar') {
    const quer = x.faz === 'pausar';
    if (f.pausado === quer) return info('foco', quer ? 'O foco já está pausado' : 'O foco já está correndo', junta(nome, durTxt(tempoFoco(f) / 6e4)), ver);
    await pausarFoco(); mudouFoco();
    return { tipo: 'feito', ic: quer ? 'pausa' : 'play', t: quer ? 'Foco pausado' : 'Foco de volta', s: junta(nome, durTxt(tempoFoco(R.foco) / 6e4)), ...ver, desfaz: async () => { if (R.foco) await pausarFoco(); mudouFoco(); } };
  }
  const min = Math.round(tempoFoco(f) / 6e4), antes = structuredClone(f), volta = async () => { if (!R.foco) await salvarFoco(antes); mudouFoco(); };
  if (min < 1) { await salvarFoco(null); mudouFoco(); return { tipo: 'feito', ic: 'foco', t: 'Foco encerrado', s: 'Menos de um minuto: nada foi registrado.', desfaz: volta }; }
  const c = await sessao({ id: f.id, data: iso(new Date(f.desde)), ini: f.desde, min: Math.min(1440, min), mat: f.mat, tipo: f.tipo, bloco: f.bloco, q: x.q, c: x.c }), tira = c.desfaz;
  await salvarFoco(null); mudouFoco();
  return { ...c, desfaz: async () => { await tira(); await volta(); } };
}
/** Grava uma sessão de estudo e marca o bloco dela, como a folha de registro. */
async function sessao({ id = null, data, ini = null, min, mat, tipo, bloco: b0, q, c }) {
  const bl = b0 && K.blocosDoDia(data).find(b => b.id === b0), marca = bl && min >= bl.dur * 0.6 && !K.blocoFeito(bl, data), antes = K.avaliarDia(data).estado, t0 = ini ?? deIso(data).setHours(12, 0, 0, 0);
  const s = { ...(id && { id }), data, ini: t0, fim: t0 + min * 6e4, min, mat: mat || null, tipo, q: c == null ? 0 : q || 0, c: c == null ? 0 : c, bloco: bl?.id || null, nota: '' };
  await salvarSessao(s);
  if (marca) { const d = copiaDia(data); d.b[bl.id] = 1; await salvarDiaR(d); }
  const n = K.correnteDias().n, e = K.estudoDia(data), k = {
    tipo: 'feito', ic: matDe(mat)?.ic || 'capelo', cor: matDe(mat)?.cor || '#9887ef', t: `${durTxt(min)} de ${matDe(mat)?.n || 'estudo'}`,
    s: junta(c != null && q ? `${c} de ${q} certas (${Math.round(c / q * 100)}%)` : TIPO_N[tipo], marca && `bloco "${bl.t}" feito`, data !== iso() ? quando(data) : e.plano > 0 && `${durTxt(e.min)} de ${durTxt(e.plano)} hoje`),
    aviso: antes !== 'x' && K.avaliarDia(data).estado === 'x' ? `Dia cumprido: X no calendário.${n > 1 ? ` ${n} dias na corrente.` : ''}` : '',
    desfaz: async () => { await apagarSessao(s.id); if (marca) { const d = copiaDia(data); delete d.b[bl.id]; await salvarDiaR(d); } }
  };
  if (c == null && (q || tipo === 'questoes' || tipo === 'simulado')) { espera = { falta: 'acertos', id: s.id, q: q || 0, cartao: k }; k.pede = q ? `De ${q} questões, quantas você acertou?` : 'Fez questões? Diga quantas e quantas acertou.'; k.fala = `${k.t} registrados. ${k.pede}`; }
  return k;
}
async function estudei(x) {
  if (!x.min) return pergunta('min', x, 'Quanto tempo você estudou?', x.mat ? matDe(x.mat).n : '');
  const min = Math.min(1440, Math.round(x.min)), passou = x.data !== iso(), agr = K.agoraMin();
  const bs = K.blocosDoDia(x.data).filter(b => b.cat === 'estudo' && !K.blocoFeito(b, x.data) && (passou || b.ini == null || b.ini <= agr)), b = x.mat ? bs.findLast(y => K.materiaDoBloco(y) === x.mat) || bs.findLast(y => !K.materiaDoBloco(y)) : bs.at(-1);
  return sessao({ data: x.data, min, mat: x.mat, tipo: x.tipo || 'questoes', bloco: b?.id, q: x.q, c: x.c });
}
async function acertos(x, tinha) {
  const s = R.sessoes.find(y => y.id === x.id);
  if (!s) return duvida('Não achei essa sessão.');
  if (tinha?.cartao) tinha.cartao.pede = ''; // já respondeu
  if (x.c == null) { espera = { falta: 'acertos', id: s.id, q: x.q, cartao: tinha?.cartao }; return { tipo: 'pergunta', ic: 'mic', t: `E das ${x.q}, quantas você acertou?`, s: '' }; }
  await salvarSessao({ ...s, q: x.q, c: x.c });
  return { ...info('check', x.q ? `${x.c} de ${x.q} certas` : 'Sem questões', x.q ? `${Math.round(x.c / x.q * 100)}% de acerto` : '', { tipo: 'feito' }), fala: x.q ? `Anotado: ${x.c} de ${x.q}, ${Math.round(x.c / x.q * 100)} por cento` : 'Certo', desfaz: () => salvarSessao({ ...s }) };
}

// ---------------- corpo ----------------
const metasDieta = () => { const med = C.gastoMedido(S.dias); return C.metas(S.perfil || {}, tend().at(-1)?.t, med.ok ? med.gasto : null); };
const litros = ml => `${fmtN(ml / 1000, 2)} L`;
async function agua(x) {
  const d = diaDe(x.data), v0 = d.agua || 0, m = metasDieta().agua;
  await salvarDia({ ...d, agua: v0 + x.ml });
  return { tipo: 'feito', ic: 'agua', cor: '#3fa9f5', t: `Mais ${x.ml} ml de água`, s: junta(`${litros(v0 + x.ml)} de ${litros(m)}`, x.data !== iso() && quando(x.data)), aviso: v0 < m && v0 + x.ml >= m ? 'Meta de água batida!' : '', desfaz: () => { const e = diaDe(x.data); return salvarDia({ ...e, agua: Math.max(0, (e.agua || 0) - x.ml) }); } };
}
async function peso(x) {
  const d = diaDe(x.data), p0 = d.peso;
  await salvarDia({ ...d, peso: x.kg });
  const t = tend().at(-1)?.t;
  return { tipo: 'feito', ic: 'balanca', t: `Peso: ${fmtN(x.kg, 2)} kg`, s: junta(quando(x.data), t && `tendência: ${fmtN(t, 1)} kg`), desfaz: () => { const { peso: _, ...e } = diaDe(x.data); return salvarDia(p0 ? { ...e, peso: p0 } : e); } };
}
async function sono(x) {
  if (x.d != null && x.ac == null && K.agoraMin() >= 1080 && x.d >= 1080) { // "deitei às 21h30", dito à noite: o sono desta noite só fecha amanhã
    const b = K.blocosDoDia(iso()).find(y => y.cat === 'sono' && y.ini > 720), h = b?.hab && R.habitos.find(y => y.id === b.hab && !y.auto);
    return h && x.d <= b.ini + 15 ? habito({ id: h.id, data: iso() }) : info('lua', 'Boa noite', 'De manhã, diga a que horas dormiu e acordou.');
  }
  const s0 = diaR(x.data).sono, ant = Object.values(R.dias).filter(d => d.sono && d.id < x.data).sort((a, b) => a.id < b.id ? 1 : -1)[0]?.sono;
  const cama = K.blocosDoDia(somaDias(x.data, -1)).find(b => b.cat === 'sono' && b.ini > 720), acorda = K.blocosDoDia(x.data).find(b => b.cat === 'sono' && b.ini != null && b.ini < 720);
  const a = x.ac ?? s0?.a ?? (x.min && K.agoraMin() < 720 ? Math.min(K.agoraMin(), acorda?.ini ?? 1440) : acorda?.ini ?? ant?.a ?? 390), dorme = x.d ?? (x.min ? (a - x.min + 1440) % 1440 : s0?.d ?? cama?.ini ?? ant?.d ?? 1350), h = ((a - dorme + 1440) % 1440) / 60;
  const d = copiaDia(x.data); d.sono = { d: dorme, a };
  // hábitos ligados aos blocos de dormir e de acordar: quem cumpriu o horário dito não precisa marcar de novo
  const marcas = [], marca = (b, dia, foi) => { const h = b?.hab && foi && R.habitos.find(y => y.id === b.hab && y.tipo === 'sim' && !y.auto && !y.arq); if (h && !diaR(dia).h?.[h.id]) marcas.push([dia, h]); };
  marca(acorda, x.data, x.ac != null && a <= acorda?.ini + 15);
  marca(cama, somaDias(x.data, -1), x.d != null && dorme > 720 && dorme <= cama?.ini + 15);
  for (const [dia, h] of marcas) if (dia === x.data) d.h[h.id] = 1; else { const o = copiaDia(dia); o.h[h.id] = 1; await salvarDiaR(o); }
  const aviso = await gravarDia(d);
  return { tipo: 'feito', ic: 'lua', cor: '#9887ef', t: `Sono: ${durTxt(h * 60)}`, s: junta(`${hm(dorme)} às ${hm(a)}`, h >= R.cfg.sonoMeta ? 'dentro da meta' : `abaixo da meta de ${fmtN(R.cfg.sonoMeta, 1)}h`), aviso: [marcas.length && `Marquei também: ${lista(marcas.map(m => m[1].nome))}.`, aviso].filter(Boolean).join(' '),
    desfaz: async () => { const e = copiaDia(x.data); if (s0) e.sono = s0; else delete e.sono; for (const [dia, h] of marcas) if (dia === x.data) delete e.h[h.id]; else { const o = copiaDia(dia); delete o.h[h.id]; await salvarDiaR(o); } await salvarDiaR(e); } };
}
async function comida(x) {
  if (!x.itens.length) return duvida(`Não achei: ${lista(x.nao)}`, 'Esse alimento não está na lista. Dá para cadastrar na Dieta.', { ir: '#/dieta', irN: 'Abrir a dieta' });
  const todos = [...S.alimentos, ...ALIMENTOS], ref = x.ref || refPadrao(), itens = x.itens.map(i => { const a = todos.find(y => y.id === i.aid); return { id: 'v-' + uid(), ref, n: a.n, aid: a.id, q: i.q, u: i.u, ...C.calcItem(a, i.q, i.u) }; }), d = diaDe(x.data);
  await salvarDia({ ...d, itens: [...d.itens, ...itens] });
  const t = C.totais({ itens }), dia = C.totais(diaDe(x.data)), ids = new Set(itens.map(i => i.id));
  return { tipo: 'feito', ic: 'garfo', t: `${Math.round(t.k)} kcal no ${REFS.find(r => r[0] === ref)[1].toLowerCase()}`.replace('no ceia', 'na ceia'), l: itens.map(i => [`${fmtN(i.q, 1)} ${i.u} · ${i.n}`, `${Math.round(i.k)} kcal`]), s: junta(`${Math.round(t.p)} g de proteína`, S.perfil && `${Math.round(dia.k)} de ${metasDieta().kcal} kcal no dia`),
    aviso: x.nao.length ? `Não achei: ${x.nao.join(', ')}.` : '', fala: `${lista(itens.map(i => i.n))}: ${Math.round(t.k)} calorias e ${Math.round(t.p)} gramas de proteína`, ir: '#/dieta', irN: 'Ver a dieta', desfaz: () => { const e = diaDe(x.data); return salvarDia({ ...e, itens: e.itens.filter(i => !ids.has(i.id)) }); } };
}

// ---------------- perguntas ----------------
const PERGUNTAS = {
  gasto({ t, per, cat, d }) {
    let its = M.itensEntre(per.de, per.ate).filter(i => i.t === t && i.ok && i.data <= iso());
    const c = catDe(cat), w = plano(d || '').split(' ').filter(x => x.length > 2), nome = w.length && !(c && mesmo(c.n, d)) ? its.filter(i => w.every(x => plano(i.d || '').includes(x))) : [];
    if (nome.length) its = nome; else if (c) its = its.filter(i => i.cat === cat); else if (d) return info('extrato', `Não achei gasto com "${d}" ${per.n}`, '', { ir: '#/financas/extrato', irN: 'Abrir o extrato' });
    const v = its.reduce((a, i) => a + i.v, 0), que = nome.length ? ` com ${d}` : c ? ` em ${c.n}` : '', g = {};
    if (!que) for (const i of its) g[i.cat] = (g[i.cat] || 0) + i.v;
    const l = que ? its.slice(0, 5).map(i => [junta(i.d || catDe(i.cat)?.n, quando(i.data)), r$(i.v)]) : Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, x]) => [catDe(id)?.n || 'Sem categoria', r$(x)]);
    if (!v) return info('extrato', t === 'r' ? `Nada recebido ${per.n}` : `Nenhum gasto${que} ${per.n}`);
    return info('extrato', `${r$(v)}${que}`, junta(t === 'r' ? `recebido ${per.n}` : `gasto ${per.n}`, vezes(its.length, 'lançamento', 'lançamentos')), { l, fala: `Você ${t === 'r' ? 'recebeu' : 'gastou'} ${r$(v)}${que} ${per.n}`, aviso: c && !nome.length && per.n === 'neste mês' ? avisoLimite({ t, cat, data: iso() }, { forcar: true }) : '' });
  },
  sobra() {
    const r = M.resumoMes(M.ymHoje());
    if (!r.entra) return info('resumo', 'Falta cadastrar o que você recebe', 'Com a receita do mês, digo quanto dá para gastar.', { ir: '#/financas', irN: 'Abrir Finanças' });
    const l = [['Entra', r$(r.entra)], ['Sai', r$(r.sai)], ...(r.guarda > 0 ? [['Guardado', r$(r.guarda)]] : [])];
    return r.sobra >= 0 ? info('resumo', `Sobram ${r$(r.sobra)} neste mês`, r.porDia ? `${r$(r.porDia)} por dia até o fim do mês` : '', { l, fala: `Sobram ${r$(r.sobra)} neste mês${r.porDia ? `, ${r$(r.porDia)} por dia` : ''}` }) : info('resumo', `Faltam ${r$(-r.sobra)} neste mês`, 'Os gastos previstos passam do que entra.', { l });
  },
  saldo() {
    const cs = M.contasSaldo().filter(c => !c.semSaldo);
    if (!cs.length) return info('banco', 'Você ainda não informou o saldo da conta', 'Toque na conta, em Finanças, para informar.', { ir: '#/financas', irN: 'Abrir Finanças' });
    return info('banco', `Você tem ${r$(cs.reduce((a, c) => a + M.saldoConta(c.id), 0))}`, cs.length > 1 ? 'somando as contas' : cs[0].n, { l: cs.length > 1 ? cs.map(c => [c.n, r$(M.saldoConta(c.id))]) : null });
  },
  contas() {
    const ym = M.ymHoje(), its = [...M.atrasadas(), ...M.contasDoMes(ym)].filter(i => i.t === 'd' && i.st !== 'paga').map(i => [i.d, i.v, i.semDia ? '' : i.data, i.st === 'atrasada']);
    for (const f of M.faturasAPagar(`${ym}-31`)) its.push([`Fatura ${f.cartao.n}`, f.falta, f.vence, f.vence < iso()]);
    if (!its.length) return info('ok', 'Nada para pagar neste mês', 'Todas as contas estão em dia.');
    its.sort((a, b) => (a[2] || '9').localeCompare(b[2] || '9'));
    const v = its.reduce((a, i) => a + i[1], 0), at = its.filter(i => i[3]).length, p = its.find(i => !i[3] && i[2]);
    return info('calendario', `${vezes(its.length, 'conta', 'contas')} a pagar: ${r$(v)}`, junta(at && vezes(at, 'atrasada', 'atrasadas')), { l: its.slice(0, 8).map(i => [junta(i[0], i[2] && (i[3] ? `venceu ${dm(i[2])}` : dm(i[2]))), r$(i[1])]), fala: `${vezes(its.length, 'conta', 'contas')} a pagar, ${r$(v)} no total.${at ? ` ${vezes(at, 'está atrasada', 'estão atrasadas')}.` : ''}${p ? ` A próxima é ${p[0]}, ${p[2] === iso() ? 'hoje' : `dia ${+p[2].slice(8)}`}.` : ''}` });
  },
  paga({ chave }) {
    const i = fixas().find(y => y.chave === chave), r = i.t === 'r';
    return i.st === 'paga' ? info('ok', `Já ${r ? 'recebido' : 'pago'}: ${i.d}`, junta(r$(i.v), quando(i.data))) : info('alerta', `Ainda não ${r ? 'recebido' : 'pago'}: ${i.d}`, junta(r$(i.v), !i.semDia && (i.st === 'atrasada' ? `venceu ${dm(i.data)}` : i.st === 'hoje' ? 'vence hoje' : `vence ${dm(i.data)}`)));
  },
  fatura() {
    const cs = F.contas.filter(c => c.tipo === 'cartao' && !c.arq).map(c => ({ c, f: M.fatura(c, M.faturaDaVez(c)) }));
    if (!cs.length) return duvida('Você não tem cartão cadastrado.');
    const [{ c, f }] = cs;
    return info('cartao', cs.length === 1 ? `Fatura do ${c.n}: ${r$(f.falta)}` : `Faturas: ${r$(cs.reduce((a, x) => a + x.f.falta, 0))}`, cs.length === 1 ? (f.st === 'aberta' ? `fecha ${dm(f.fecha)} · vence ${dm(f.vence)}` : f.st === 'atrasada' ? `venceu ${dm(f.vence)}` : `vence ${dm(f.vence)}`) : '', { l: cs.length > 1 ? cs.map(x => [junta(x.c.n, `vence ${dm(x.f.vence)}`), r$(x.f.falta)]) : null });
  },
  guardado({ meta }) {
    const ms = F.metas.filter(m => !m.arq), m = metaDe(meta) || (ms.length === 1 ? ms[0] : null);
    if (!ms.length) return info('cofre', 'Você ainda não tem uma meta', '', { ir: '#/financas/planejar', irN: 'Criar uma meta' });
    if (!m) return info('cofre', `${r$(M.totalGuardado())} guardados`, vezes(ms.length, 'meta', 'metas'), { l: ms.map(x => [x.n, `${r$(M.infoMeta(x).saldo)}${x.alvo ? ` de ${r$(x.alvo)}` : ''}`]) });
    const i = M.infoMeta(m);
    return info(m.ic || 'cofre', `${m.n}: ${r$(i.saldo)}`, m.alvo ? junta(`de ${r$(m.alvo)}`, i.falta ? `faltam ${r$(i.falta)}` : 'completa') : '', { cor: m.cor, fala: `${m.n}: ${r$(i.saldo)}${m.alvo ? (i.falta ? `. Faltam ${r$(i.falta)}` : '. Meta completa') : ''}` });
  },
  agora() {
    const hj = iso(), min = K.agoraMin(), bs = K.blocosDoDia(hj), f = focoAgora(R.foco), a = bs.filter(b => K.fase(b, hj) === 'agora'), at = a.find(b => !K.passivo(b) && !K.blocoFeito(b, hj)) || a.find(K.passivo), px = bs.find(b => b.ini != null && b.ini > min && !K.blocoFeito(b, hj));
    const dep = px ? `Depois: ${px.t} às ${hm(px.ini)}` : '';
    if (f) return info('foco', `Foco ${f.pausado ? 'pausado' : 'correndo'}: ${durTxt(tempoFoco(f) / 6e4)}`, junta(matDe(f.mat)?.n || 'Estudo', dep), { ir: '#/rotina/foco', irN: 'Ver o cronômetro' });
    if (at) return info(K.iconeBloco(at), `Agora: ${at.t}`, junta(`até ${hm(at.ini + at.dur)}`, dep), { cor: K.corBloco(at), fala: `São ${hm(min)}. Agora é ${at.t}, até ${hm(at.ini + at.dur)}. ${dep}` });
    return px ? info(K.iconeBloco(px), `A seguir: ${px.t}`, `às ${hm(px.ini)}, em ${durTxt(px.ini - min)}`, { cor: K.corBloco(px), fala: `São ${hm(min)}. A seguir, ${px.t} às ${hm(px.ini)}` }) : info('tempo', 'Nada marcado para agora', `São ${hm(min)}.`);
  },
  dia({ data }) {
    const bs = K.blocosDoDia(data), ts = K.tarefasDoDia(data).filter(t => !t.feita), l = [...bs.map(b => [b.t, b.ini == null ? 'qualquer hora' : hm(b.ini)]), ...ts.map(t => [t.t, 'pendência'])], q = quando(data);
    if (!l.length) return info('calendario', `Nada marcado para ${q}`);
    const conta = bs.filter(b => !K.passivo(b));
    return info('calendario', `${maiu(q)}: ${vezes(bs.length, 'bloco', 'blocos')}${ts.length ? ` e ${vezes(ts.length, 'pendência', 'pendências')}` : ''}`, '', { l: l.slice(0, 14), fala: conta.length ? `${maiu(q)}: ${lista(conta.slice(0, 6).map(b => b.ini == null ? b.t : `${b.t} às ${hm(b.ini)}`))}` : undefined, ir: '#/rotina', irN: 'Abrir a Rotina' });
  },
  falta() {
    const hj = iso(), hs = K.habitosDoDia(hj).filter(x => x.s.ag && !x.s.feito && !x.s.falhou), usados = new Set(hs.map(x => x.h.id)), bs = K.blocosDoDia(hj).filter(b => !K.passivo(b) && !K.blocoFeito(b, hj) && !usados.has(b.hab)), ts = K.tarefasDoDia(hj).filter(t => !t.feita);
    const l = [...hs.map(x => [x.h.nome, x.h.tipo === 'num' || x.h.tipo === 'tempo' ? valTxt(x.h, x.s) : x.h.ess ? 'essencial' : '']), ...bs.map(b => [b.t, b.ini == null ? '' : hm(b.ini)]), ...ts.map(t => [t.t, 'pendência'])];
    if (!l.length) return info('ok', 'Não falta nada hoje', K.avaliarDia(hj).estado === 'x' ? 'O dia já tem o X.' : '');
    return info('habitos', `${l.length === 1 ? 'Falta 1' : `Faltam ${l.length}`} hoje`, '', { l: l.slice(0, 12), fala: `${l.length === 1 ? 'Falta' : 'Faltam'} ${lista(l.slice(0, 5).map(x => x[0]))}${l.length > 5 ? ` e mais ${l.length - 5}` : ''}`, ir: '#/rotina', irN: 'Abrir a Rotina' });
  },
  estudo({ per, mat }) {
    const m = matDe(mat), ss = R.sessoes.filter(s => s.data >= per.de && s.data <= per.ate && (!mat || s.mat === mat)), hoje1 = per.de === iso() && per.ate === iso() && !mat, e = hoje1 ? K.estudoDia(iso()) : null;
    const min = e ? e.min : ss.reduce((a, s) => a + s.min, 0), q = ss.reduce((a, s) => a + (s.q || 0), 0), c = ss.reduce((a, s) => a + (s.c || 0), 0), de = m ? ` de ${m.n}` : '';
    if (!min) return info('capelo', `Nada de estudo${de} ${per.n}`, e?.plano ? `O plano de hoje é ${durTxt(e.plano)}.` : '');
    return info('capelo', `${durTxt(min)}${de} ${per.n}`, junta(e?.plano && `de ${durTxt(e.plano)} do plano`, q && `${c} de ${q} questões certas (${Math.round(c / q * 100)}%)`), { cor: m?.cor, fala: `Você estudou ${durTxt(min)}${de} ${per.n}${q ? `, com ${Math.round(c / q * 100)} por cento de acerto` : ''}` });
  },
  prova() {
    const p = R.cfg.prova, d = p?.data ? numDia(p.data) - numDia(iso()) : null;
    if (!p) return info('bandeira', 'Nenhuma prova cadastrada', '', { ir: '#/rotina/foco', irN: 'Cadastrar' });
    return d > 0 ? info('bandeira', `${d === 1 ? 'Falta 1 dia' : `Faltam ${d} dias`} para a prova`, junta(p.nome, deIso(p.data).toLocaleDateString('pt-BR'))) : d === 0 ? info('bandeira', 'A prova é hoje', p.nome) : info('bandeira', d == null ? 'A data da prova ainda não saiu' : 'A prova já passou', junta(p.nome, d == null && p.previsao && `previsão: ${p.previsao}`));
  },
  corrente() { const c = K.correnteDias(); return info('fogo', c.n ? `${vezes(c.n, 'dia', 'dias')} na corrente` : 'A corrente está zerada', junta(c.melhor > c.n && `recorde: ${vezes(c.melhor, 'dia', 'dias')}`, c.risco && 'hoje não dá para falhar')); },
  treino({ per }) {
    const hj = iso(), h = R.habitos.find(x => x.auto === 'treino' && !x.arq), foi = d => K.treinosDe(d).length > 0 || (!!h && K.valorHab(h, d) > 0), dias = [], um = per.de === per.ate;
    for (let d = per.ate < hj ? per.ate : hj; d >= per.de; d = somaDias(d, -1)) if (foi(d)) dias.push(d);
    let u = hj, i = 0; while (i++ < 400 && !foi(u)) u = somaDias(u, -1);
    const n = dias.length, t = um ? (n ? `Treino feito ${per.n}` : per.de === hj ? 'Ainda não treinou hoje' : `Nada de treino ${per.n}`) : n ? `${vezes(n, 'dia', 'dias')} de treino ${per.n}` : `Nenhum treino ${per.n}`;
    return info('treino', t, foi(u) && !(um && n) ? `último: ${quando(u)}` : '', { l: dias.slice(0, 7).map(d => [K.treinosDe(d).map(x => x.nome).filter(Boolean).join(', ') || h?.nome || 'Treino', quando(d)]), fala: um || !n ? undefined : `Você treinou ${vezes(n, 'dia', 'dias')} ${per.n}`, ...(S.perfil ? { ir: '#/progresso', irN: 'Ver o progresso' } : { ir: '#/rotina/habitos', irN: 'Ver os hábitos' }) });
  },
  agua() { const v = diaDe().agua || 0, m = metasDieta().agua; return info('agua', `${litros(v)} de água hoje`, v >= m ? 'Meta batida.' : `faltam ${litros(m - v)} para a meta`, { cor: '#3fa9f5' }); },
  dieta() { const t = C.totais(diaDe()), m = metasDieta(); return info('garfo', `${Math.round(t.k)} kcal hoje`, S.perfil ? junta(`meta: ${m.kcal} kcal`, `${Math.round(t.p)} de ${m.prot} g de proteína`) : `${Math.round(t.p)} g de proteína`, { ir: '#/dieta', irN: 'Ver a dieta', fala: `${Math.round(t.k)} calorias e ${Math.round(t.p)} gramas de proteína hoje` }); },
  peso() { const d = Object.values(S.dias).filter(x => x.peso > 0).sort((a, b) => a.id < b.id ? 1 : -1)[0]; return d ? info('balanca', `${fmtN(d.peso, 2)} kg`, junta(quando(d.id), `tendência: ${fmtN(tend().at(-1).t, 1)} kg`)) : info('balanca', 'Nenhum peso registrado', 'Diga "meu peso é" e o número.'); },
  tarefas() { const l = R.tarefas.filter(t => !t.feita).sort((a, b) => (a.data || '9').localeCompare(b.data || '9')); return l.length ? info('lista', vezes(l.length, 'pendência', 'pendências'), '', { l: l.slice(0, 12).map(t => [t.t, t.data ? quando(t.data) : '']), fala: `${vezes(l.length, 'pendência', 'pendências')}: ${lista(l.slice(0, 5).map(t => t.t))}` }) : info('ok', 'Nenhuma pendência'); }
};
const maiu = s => s[0].toUpperCase() + s.slice(1);

// ---------------- o que cada comando faz ----------------
const ACOES = {
  lanc: lancar, corrigir, pagar, fatura, guardar, habito, bloco, tarefa, feita, modo, foco, estudei, acertos, agua, peso, sono, comida,
  pergunta: x => PERGUNTAS[x.q](x),
  treinar: () => info('treino', 'Bora treinar', '', { ir: S.ativo ? '#/treino/ativo' : '#/hoje', irN: S.ativo ? 'Continuar o treino' : 'Abrir o treino', vai: true }),
  abrir: x => info('seta', `Abrir ${x.n}`, x.criar ? 'Para criar um novo, use o botão dessa tela.' : x.apagar ? 'Toque no lançamento para apagar.' : '', { ir: x.ir, irN: `Abrir ${x.n}`, vai: !x.criar && !x.apagar, fala: '' }),
  async desfazer(x, tinha) {
    if (tinha && !tinha.id && tinha.falta !== 'd') return info('x', 'Tudo bem, nada foi gravado', '');
    const c = feitos.at(-1);
    if (!c) return duvida('Não tem nada para desfazer.');
    await voltar(c); // já está na vez
    return info('voltar', 'Desfeito', c.t, { mudou: c, fala: 'Desfeito' });
  },
  ajuda: () => info('mic', 'Diga do seu jeito', '', { exemplos: true, fala: 'Diga do seu jeito. Por exemplo: gastei 35 no almoço, paguei a internet, bebi 500 ml de água, ou quanto sobra neste mês.' }),
  tchau: (x, tinha) => tinha && !tinha.id && tinha.falta !== 'd' ? info('x', 'Tudo bem, nada foi gravado') : { tipo: 'fim', ic: 'check', t: 'Até já', fala: '' }, // "deixa pra lá" responde a pergunta; sem pergunta, é despedida
  '?': x => duvida('Não entendi', `“${x.txt}”`, x.corrigir ? { s: 'Para corrigir, diga o valor certo ou a categoria, logo depois de lançar.' } : { anotar: x.txt })
};
/** A frase faz sentido? Serve para escolher entre as versões que o reconhecimento de voz oferece. */
export const entende = frase => { const l = entender(frase, contexto()); return l.length > 0 && l.every(x => x.a !== '?'); };
/** Frases para dar ideia, com os nomes que a pessoa usa: [ícone, assunto, frases]. */
export function exemplos() {
  const hj = iso(), c = fixas().find(i => i.st !== 'paga' && i.t === 'd'), h = K.habitosDoDia(hj).find(x => !x.s.feito && !x.h.auto)?.h || R.habitos.find(x => !x.arq && !x.auto), m = R.materias[0];
  return [
    ['carteira', 'Finanças', ['Coloca um gasto de 35 reais em alimentação', c ? `Paguei ${/a$|^(?:internet|luz|faculdade)/i.test(c.d) ? 'a ' : /o$|^(?:aluguel|celular|tablet)/i.test(c.d) ? 'o ' : ''}${c.d}` : 'Recebi 200 reais de um bico', 'Quanto sobra neste mês?']],
    ['habitos', 'Rotina', [h ? `Marca ${h.nome}` : 'Bebi 500 ml de água', 'Me lembra de comprar pão amanhã', 'O que eu faço agora?']],
    ['foco', 'Estudo', [`Começa 50 minutos de foco${m ? ` em ${m.n}` : ''}`, `Estudei 1 hora${m ? ` de ${m.n}` : ''}`, 'Termina o foco']],
    ['treino', 'Corpo', ['Bebi 300 ml de água', 'Comi 2 ovos e uma banana', 'Dormi às 23h e acordei às 6h']]
  ];
}
/** "Anotar como pendência", para não perder o que não foi entendido. */
export const anotar = async txt => { const c = await tarefa({ t: maiu(txt).slice(0, 140) }); feitos.push(c); return c; };
