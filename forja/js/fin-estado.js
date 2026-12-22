/* Finanças: dados em memória (vêm do IndexedDB) e as gravações. Todo valor é inteiro, em centavos. */
import * as DB from './db.js';
import { iso } from './calc.js';
import { uid } from './estado.js';

export const CFG_FIN = { oculto: false, contaPadrao: null, limTotal: 0, usarMedia: true };

/** Categorias de fábrica. g = grupo da regra 50/30/20: ess (essencial), livre (estilo de vida), fut (futuro). */
export const CATS_PADRAO = [
  { id: 'mercado', t: 'd', n: 'Mercado', ic: 'carrinho', cor: '#0aac23', g: 'ess' },
  { id: 'comer', t: 'd', n: 'Comer fora', ic: 'garfo', cor: '#e76624', g: 'livre' },
  { id: 'transporte', t: 'd', n: 'Transporte', ic: 'onibus', cor: '#338ced', g: 'ess' },
  { id: 'casa', t: 'd', n: 'Casa', ic: 'casa', cor: '#00a888', g: 'ess' },
  { id: 'contas', t: 'd', n: 'Internet, luz e água', ic: 'wifi', cor: '#9887ef', g: 'ess' },
  { id: 'saude', t: 'd', n: 'Saúde', ic: 'coracao', cor: '#eb6263', g: 'ess' },
  { id: 'esporte', t: 'd', n: 'Academia e esporte', ic: 'treino', cor: '#e76624', g: 'livre' },
  { id: 'estudos', t: 'd', n: 'Estudos', ic: 'capelo', cor: '#338ced', g: 'ess' },
  { id: 'lazer', t: 'd', n: 'Lazer', ic: 'jogo', cor: '#e24d8b', g: 'livre' },
  { id: 'compras', t: 'd', n: 'Compras', ic: 'sacola', cor: '#d28e05', g: 'livre' },
  { id: 'assinaturas', t: 'd', n: 'Assinaturas', ic: 'trocar', cor: '#e24d8b', g: 'livre' },
  { id: 'parcelas', t: 'd', n: 'Parcelas e dívidas', ic: 'cartao', cor: '#eb6263', g: 'ess' },
  { id: 'presentes', t: 'd', n: 'Presentes', ic: 'presente', cor: '#9887ef', g: 'livre' },
  { id: 'pets', t: 'd', n: 'Pets', ic: 'pata', cor: '#d28e05', g: 'ess' },
  { id: 'outros', t: 'd', n: 'Outros', ic: 'pontos', cor: '#737b8a', g: 'livre' },
  { id: 'salario', t: 'r', n: 'Salário', ic: 'cedula', cor: '#0aac23' },
  { id: 'horaextra', t: 'r', n: 'Hora extra', ic: 'tempo', cor: '#00a888' },
  { id: 'bicos', t: 'r', n: 'Bicos e freelas', ic: 'mala', cor: '#338ced' },
  { id: 'rendimentos', t: 'r', n: 'Rendimentos', ic: 'planejar', cor: '#9887ef' },
  { id: 'reembolso', t: 'r', n: 'Reembolso', ic: 'transferir', cor: '#d28e05' },
  { id: 'outrasr', t: 'r', n: 'Outras receitas', ic: 'mais', cor: '#737b8a' }
];

export const TIPOS_CONTA = {
  corrente: { n: 'Conta', ic: 'banco' }, dinheiro: { n: 'Dinheiro', ic: 'cedula' }, poupanca: { n: 'Poupança', ic: 'cofre' },
  vale: { n: 'Vale', ic: 'garfo' }, cartao: { n: 'Cartão de crédito', ic: 'cartao' }
};

export const F = { cfg: { ...CFG_FIN }, contas: [], lancs: [], fixos: [], metas: [], cats: [], cenarios: [] };

let memo = new Map();
export const lembrarF = (k, fn) => { if (!memo.has(k)) memo.set(k, fn()); return memo.get(k); };
export const esquecerF = () => { memo = new Map(); };

const copiaCats = () => CATS_PADRAO.map(c => ({ ...c }));

/** Lê tudo do banco e devolve a função que troca a memória de uma vez só. */
export async function lerFinancas() {
  const [cfg, contas, lancs, fixos, metas, cats, cenarios] = await Promise.all([
    DB.kvLer('f_cfg'), DB.todos('f_contas'), DB.todos('f_lancs'), DB.todos('f_fixos'), DB.todos('f_metas'), DB.todos('f_cats'), DB.kvLer('f_cenarios')
  ]);
  return () => {
    F.cfg = { ...CFG_FIN, ...(cfg || {}) };
    F.contas = (contas || []).sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
    F.lancs = lancs || [];
    F.fixos = fixos || [];
    F.metas = (metas || []).sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
    F.cats = cats?.length ? cats.sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99)) : copiaCats();
    F.cenarios = cenarios || [];
    esquecerF();
  };
}
export const carregarFinancas = async () => (await lerFinancas())();

export const temFinancas = () => F.lancs.length + F.fixos.length + F.metas.length + F.contas.length > 0;

export async function salvarCfgF(p) { F.cfg = { ...F.cfg, ...p }; esquecerF(); await DB.kvSalvar('f_cfg', F.cfg); }

const poe = (lista, o) => { const i = lista.findIndex(x => x.id === o.id); if (i >= 0) lista[i] = o; else lista.push(o); };

export async function salvarLanc(l) { l.id ||= 'l-' + uid(); l.criado ||= Date.now(); poe(F.lancs, l); esquecerF(); await DB.salvar('f_lancs', l); return l; }
export async function apagarLanc(id) { F.lancs = F.lancs.filter(l => l.id !== id); esquecerF(); await DB.apagar('f_lancs', id); }

export async function salvarFixo(f) { f.id ||= 'x-' + uid(); poe(F.fixos, f); esquecerF(); await DB.salvar('f_fixos', f); return f; }
export async function apagarFixo(id) { F.fixos = F.fixos.filter(f => f.id !== id); esquecerF(); await DB.apagar('f_fixos', id); }

export async function salvarConta(c) {
  c.id ||= 'c-' + uid(); c.ordem ??= F.contas.length; poe(F.contas, c); esquecerF();
  await DB.salvar('f_contas', c);
  if (!F.cfg.contaPadrao && c.tipo !== 'cartao') await salvarCfgF({ contaPadrao: c.id });
  return c;
}
export async function apagarConta(id) {
  F.contas = F.contas.filter(c => c.id !== id); esquecerF();
  await DB.apagar('f_contas', id);
  if (F.cfg.contaPadrao === id) await salvarCfgF({ contaPadrao: F.contas.find(c => c.tipo !== 'cartao')?.id || null });
}
/** Quem começa a lançar sem criar conta ganha uma "Conta principal" (com o mesmo id em todos os aparelhos). */
export async function garantirConta() {
  const c = F.contas.find(x => x.id === F.cfg.contaPadrao) || F.contas.find(x => x.tipo !== 'cartao');
  return c || salvarConta({ id: 'c-principal', n: 'Conta principal', tipo: 'corrente', ini: 0, cor: '#338ced', semSaldo: true });
}

export async function salvarMeta(m) { m.id ||= 'm-' + uid(); m.ordem ??= F.metas.length; poe(F.metas, m); esquecerF(); await DB.salvar('f_metas', m); return m; }
export async function apagarMeta(id) { F.metas = F.metas.filter(m => m.id !== id); esquecerF(); await DB.apagar('f_metas', id); }

/** Na primeira mudança grava todas as categorias (as de fábrica deixam de vir do código). */
export async function salvarCat(c) {
  if (c) { c.id ||= 'k-' + uid(); poe(F.cats, c); }
  F.cats.forEach((x, i) => { x.ordem = i; });
  esquecerF();
  await DB.salvarVarios('f_cats', F.cats);
  return c;
}
export async function salvarCenarios(lista) { F.cenarios = lista; esquecerF(); await DB.kvSalvar('f_cenarios', lista); }

export const catDe = id => F.cats.find(c => c.id === id) || null;
export const contaDe = id => F.contas.find(c => c.id === id) || null;
export const metaDe = id => F.metas.find(m => m.id === id) || null;
export const ehCartao = id => contaDe(id)?.tipo === 'cartao';
export const hojeF = () => iso();
