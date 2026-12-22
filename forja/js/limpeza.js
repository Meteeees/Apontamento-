/*
 * Confere o que vem de fora (plano por link e arquivo de backup) antes de gravar: só entram os campos conhecidos,
 * no tipo certo. Assim um link feito por outra pessoa não consegue colocar código nem endereço estranho no app.
 */
import { ICONES } from './ui.js';

const id = v => typeof v === 'string' && /^[\w@.-]{1,80}$/.test(v) ? v : undefined;
const tx = (max = 200) => v => typeof v === 'string' ? v.slice(0, max) : undefined;
const nu = v => Number.isFinite(v) ? v : undefined;
const nuNulo = v => v === null ? null : nu(v);
const sn = v => typeof v === 'boolean' ? v : v === 1 ? true : v === 0 ? false : undefined;
const dt = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
const mes = v => typeof v === 'string' && /^\d{4}-\d{2}$/.test(v) ? v : undefined;
const cor = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
const ic = v => Object.hasOwn(ICONES, v) ? v : undefined;
const um = (...ops) => v => ops.includes(v) ? v : undefined;
const lista = f => v => Array.isArray(v) ? v.map(x => f(x)).filter(x => x !== undefined) : undefined;
const mapa = f => v => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => /^[\w@-]{1,80}$/.test(k)).map(([k, x]) => [k, f(x)]).filter(([, x]) => x !== undefined)) : undefined;
const obj = esquema => v => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = {};
  for (const k in esquema) { const r = v[k] === null ? null : esquema[k](v[k]); if (r !== undefined) o[k] = r; }
  return o;
};
/** Para dentro do app ou para outro app deste site: nada de endereço de fora nem "javascript:". */
const endereco = v => typeof v === 'string' && /^(#\/[\w/?=&.-]*|\.\.\/[\w-]+\/)$/.test(v) ? v : undefined;

const MODOS = um('normal', 'descanso', 'extra', 'pauleira', 'folga'), CATS = um('estudo', 'treino', 'trabalho', 'casa', 'saude', 'lazer', 'sono', 'outro'), TIPOS = um('questoes', 'teoria', 'revisao', 'simulado', 'redacao');
const dias = lista(v => Number.isInteger(v) && v >= 0 && v <= 6 ? v : undefined), zeroOu = f => v => v === 0 ? 0 : f(v);
const trocas = { t: tx(60), ic, cat: CATS, cor, ini: nuNulo, dur: nu, mat: id, hab: id, corte: sn, nota: tx(300) };
const freq = v => v?.tipo === 'dias' ? { tipo: 'dias', dias: dias(v.dias) || [] } : v?.tipo === 'periodo' && nu(v.n) > 0 && nu(v.p) > 0 ? { tipo: 'periodo', n: v.n, p: v.p, ...(dt(v.ref) ? { ref: v.ref } : {}) } : undefined;

const E = {
  r_habitos: { id, nome: tx(60), ic, cor, tipo: um('sim', 'num', 'tempo', 'evitar'), meta: nu, un: tx(10), passo: nu, min: nu, freq, modos: lista(MODOS), ess: sn, auto: um('treino', 'estudo', 'agua', 'peso', 'sono', 'revisao', 'questoes', 'redacao'), de: dt, ate: dt, arq: sn, ordem: nu, nota: tx(200) },
  r_blocos: { id, pai: id, ...trocas, tipo: TIPOS, de: dt, ate: dt, dias, modos: lista(MODOS), itens: lista(tx(80)), link: obj({ u: endereco, t: tx(40) }), exc: mapa(zeroOu(obj(trocas))) },
  r_dias: { id: dt, b: mapa(nu), h: mapa(nu), p: mapa(nu), i: mapa(lista(nu)), modo: MODOS, sono: obj({ d: nu, a: nu }), nota: tx(400) },
  r_sessoes: { id, data: dt, ini: nu, fim: nu, min: nu, mat: id, tipo: TIPOS, q: nu, c: nu, bloco: id, nota: tx(300) },
  r_tarefas: { id, t: tx(140), data: dt, feita: nu, criada: nu, nota: tx(200) },
  r_revisoes: { id: dt, bom: tx(400), travou: tx(400), ajuste: tx(400), em: nu },
  f_contas: { id, n: tx(40), tipo: um('corrente', 'dinheiro', 'poupanca', 'vale', 'cartao'), cor, ini: nu, semSaldo: sn, fecha: nu, vence: nu, limite: nu, ordem: nu, arq: sn },
  f_lancs: { id, t: um('d', 'r', 'x', 'g', 'u'), v: nu, data: dt, d: tx(80), cat: id, conta: id, para: id, ok: sn, fixo: id, ym: mes, fat: mes, parc: obj({ k: nu, n: nu, faltam: nu }), nota: tx(200), criado: nu },
  f_fixos: { id, t: um('d', 'r', 'g'), v: nu, d: tx(80), cat: id, conta: id, para: id, ic, dia: nu, du: nu, de: mes, ate: mes, n: nu, freq: um('mes', 'ano'), exc: mapa(zeroOu(obj({ v: nu }))), vs: lista(v => { const h = obj({ de: mes, v: nu })(v); return h?.de && h.v != null ? h : undefined; }) },
  f_metas: { id, n: tx(60), ic, cor, alvo: nu, prazo: mes, ini: nu, ordem: nu, arq: sn },
  f_cats: { id, t: um('d', 'r'), n: tx(40), ic, cor, g: um('ess', 'livre', 'fut'), lim: nu, ordem: nu, arq: sn }
};
const materia = obj({ id, n: tx(60), cor, ic, peso: nu });
const prova = obj({ nome: tx(80), data: dt, previsao: tx(80), nota: tx(500) });
const cenario = obj({ id, n: tx(60), t: um('d', 'r'), v: nu, de: mes, ate: mes, on: sn, nota: tx(300) });
const inteiro = (a, b) => v => Number.isInteger(v) && v >= a && v <= b ? v : undefined, minuto = inteiro(0, 1439);
const msg = obj({ on: sn, visto: sn, norte: tx(80), acordar: sn, dormir: sn, cobra: sn, n: inteiro(0, 12), horas: lista(minuto), de: minuto, ate: minuto, sem: lista(um('rumo', 'foco', 'tempo', 'regra', 'estudo', 'treino', 'dinheiro')), minhas: lista(v => { const m = obj({ id, t: tx(60), d: tx(140) })(v); return m?.id && m.t ? m : undefined; }), ocultas: lista(id) });
const cfgR = obj({ msg, inicio: dt, tolerancia: nu, sonoMeta: nu, modoSemana: mapa(MODOS), prova, foco: nu, pausa: nu, modoFoco: um('livre', 'pomo'), telaLigada: sn, som: sn, avisos: sn, antes: nu });
const KV = {
  r_cfg: cfgR, r_materias: lista(m => { const x = materia(m); return x?.id && x.n ? x : undefined; }), r_foco: () => undefined,
  // o que o service worker usa é refeito pelo app; das mensagens ficam só as respostas e as já vistas
  r_msg: () => undefined, r_msgc: () => undefined, r_msgd: () => undefined, r_msgn: () => undefined, r_msgp: () => undefined, r_msgu: () => undefined, r_msgv: lista(id), r_msgr: v => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([t]) => /^\d{13}$/.test(t)).map(([t, x]) => [t, obj({ r: um(0, 1), m: y => id(y) ?? '' })(x)]).filter(([, x]) => x?.r != null)),
  f_cfg: obj({ oculto: sn, contaPadrao: id, limTotal: nu, usarMedia: sn }), f_cenarios: lista(c => { const x = cenario(c); return x?.id && x.de && x.v ? x : undefined; })
};
/** O que cada item precisa ter para não quebrar as telas. */
const OBRIGA = { r_habitos: ['nome', 'freq', 'de'], r_blocos: ['t', 'cat', 'dur', 'de'], r_sessoes: ['data', 'ini', 'min'], r_tarefas: ['t'], f_contas: ['n', 'tipo'], f_lancs: ['t', 'v', 'data'], f_fixos: ['t', 'v', 'de'], f_metas: ['n'], f_cats: ['t', 'n'] };
const PADRAO = { r_habitos: { ic: 'habitos', cor: '#9887ef', tipo: 'sim' }, f_metas: { ic: 'cofre', cor: '#00a888' }, f_cats: { ic: 'pontos', cor: '#737b8a' }, f_contas: { cor: '#338ced' } };

/** Limpa os itens de uma loja das áreas Rotina e Finanças. */
export function limparLoja(loja, itens) {
  if (!E[loja]) return itens;
  const f = obj(E[loja]);
  return (Array.isArray(itens) ? itens : []).map(f).filter(o => o?.id && (OBRIGA[loja] || []).every(k => o[k] != null)).map(o => ({ ...PADRAO[loja], ...o }));
}
export const limparKv = kv => Object.fromEntries(Object.entries(kv || {}).map(([k, v]) => [k, KV[k] ? KV[k](v) : v]).filter(([, v]) => v !== undefined));
/** Limpa um backup inteiro (o treino segue como estava, porque só o próprio app gera esse arquivo). */
export const limparBackup = d => ({ ...d, lojas: Object.fromEntries(Object.entries(d.lojas || {}).map(([l, v]) => [l, l === 'kv' ? limparKv(v) : limparLoja(l, v)])) });

const remendo = obj({ em: um('rotina.blocos', 'rotina.habitos', 'financas.fixos', 'financas.metas', 'financas.cenarios'), id, p: v => v });
const LOJA_DE = { 'rotina.blocos': 'r_blocos', 'rotina.habitos': 'r_habitos', 'financas.fixos': 'f_fixos', 'financas.metas': 'f_metas' };
const pergunta = v => {
  const p = obj({ id, q: tx(140), d: tx(200), tipo: um('dia', 'sim', 'saldo', 'descanso'), alvo: lista(id), util: sn, sim: lista(remendo), nao: lista(remendo) })(v);
  return p?.id && p.q && p.tipo ? p : undefined;
};
/** Troca campos de um item do plano, passando de novo pela limpeza. */
export function remendar(plano, r) {
  const [a, b] = r.em.split('.'), l = plano[a][b], i = l.findIndex(x => x.id === r.id);
  if (i < 0) return;
  const novo = LOJA_DE[r.em] ? limparLoja(LOJA_DE[r.em], [{ ...l[i], ...r.p }])[0] : cenario({ ...l[i], ...r.p });
  if (novo) l[i] = novo;
}
export function limparPlano(d) {
  if (!d || d.app !== 'forja-plano') throw new Error('Isto não é um plano do Forja.');
  const r = d.rotina || {}, f = d.financas || {};
  return {
    nome: tx(100)(d.nome) || 'Plano', data: dt(d.data) || null,
    rotina: { cfg: cfgR(r.cfg) || {}, materias: KV.r_materias(r.materias) || [], habitos: limparLoja('r_habitos', r.habitos), blocos: limparLoja('r_blocos', r.blocos), tarefas: limparLoja('r_tarefas', r.tarefas) },
    financas: { contas: limparLoja('f_contas', f.contas), fixos: limparLoja('f_fixos', f.fixos), metas: limparLoja('f_metas', f.metas), cenarios: KV.f_cenarios(f.cenarios) || [] },
    perguntas: lista(pergunta)(d.perguntas) || []
  };
}
