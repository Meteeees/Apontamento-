/* Rotina: dados em memória (vêm do IndexedDB na abertura) e as gravações. */
import * as DB from './db.js';
import { iso } from './calc.js';
import { uid } from './estado.js';
import { aparelho } from './sincronia.js';

export const CFG_PADRAO = {
  inicio: null,          // primeiro dia de uso: antes dele nenhum dia conta como falha
  tolerancia: 1,         // falhas seguidas que a corrente aguenta ("o problema é falhar dois seguidos")
  sonoMeta: 7,           // horas
  modoSemana: {},        // modo padrão por dia da semana: { 3: 'descanso' }
  prova: null,           // { nome, data, nota }
  foco: 50, pausa: 10,   // minutos do pomodoro
  modoFoco: 'livre',     // livre | pomo
  telaLigada: false, som: true,
  avisos: false, antes: 5,
  // mensagens do caminho: on (notificações), norte (o que a pessoa quer), quando chegam, assuntos desligados, frases próprias e frases escondidas
  msg: { on: false, push: false, visto: false, norte: '', acordar: true, dormir: true, cobra: true, n: 4, horas: [], de: 420, ate: 1320, sem: [], minhas: [], ocultas: [] }
};

/** Tipos de dia. "falta" diz o que o dia pede; quem define o que aparece são os blocos e hábitos. */
export const MODOS = [
  { id: 'normal', n: 'Normal', ic: 'sol', d: 'O dia como está no plano.' },
  { id: 'descanso', n: 'Sem academia', ic: 'cama', d: 'Descanso do treino: tira a academia do dia.' },
  { id: 'extra', n: 'Hora extra', ic: 'mala', d: 'Dia com trabalho a mais e estudo menor.' },
  { id: 'pauleira', n: 'Pauleira', ic: 'raio', d: 'Dia corrido: vale o mínimo, só para não zerar.' },
  { id: 'folga', n: 'Folga', ic: 'cafe', d: 'Dia livre. Não quebra a corrente.' }
];

/** Cores para matérias, hábitos e blocos. A ordem separa vizinhas também para quem é daltônico. */
export const CORES = ['#338ced', '#0aac23', '#e24d8b', '#d28e05', '#00a888', '#e76624', '#9887ef', '#eb6263'];
export const NEUTRA = '#737b8a';

export const CATS = {
  estudo: { n: 'Estudo', ic: 'capelo', cor: '#9887ef' },
  treino: { n: 'Treino', ic: 'treino', cor: '#e76624' },
  trabalho: { n: 'Trabalho', ic: 'mala', cor: NEUTRA },
  casa: { n: 'Casa', ic: 'casa', cor: '#00a888' },
  saude: { n: 'Saúde', ic: 'coracao', cor: '#eb6263' },
  lazer: { n: 'Lazer', ic: 'jogo', cor: '#e24d8b' },
  sono: { n: 'Sono', ic: 'cama', cor: '#6b7aa8' },
  outro: { n: 'Outro', ic: 'bandeira', cor: '#d28e05' }
};

export const R = {
  cfg: { ...CFG_PADRAO }, habitos: [], blocos: [], dias: {}, sessoes: [], tarefas: [], revisoes: {}, materias: [], foco: null, focoFim: '' // focoFim: o último contador que já terminou
};

// ---------- memória de contas: limpa a cada mudança ----------
let memo = new Map();
export const lembrar = (chave, fn) => { if (!memo.has(chave)) memo.set(chave, fn()); return memo.get(chave); };
export const esquecer = () => { memo = new Map(); };

/** Lê tudo do banco e devolve a função que troca a memória de uma vez só. */
export async function lerRotina() {
  const [cfg, habitos, blocos, dias, sessoes, tarefas, revisoes, materias, foco] = await Promise.all([
    DB.kvLer('r_cfg'), DB.todos('r_habitos'), DB.todos('r_blocos'), DB.todos('r_dias'), DB.todos('r_sessoes'),
    DB.todos('r_tarefas'), DB.todos('r_revisoes'), DB.kvLer('r_materias'), DB.kvLer('r_foco')
  ]);
  return () => {
    R.cfg = { ...CFG_PADRAO, ...(cfg || {}), msg: { ...CFG_PADRAO.msg, ...(cfg?.msg || {}) } };
    R.habitos = (habitos || []).sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
    R.blocos = blocos || [];
    R.dias = Object.fromEntries((dias || []).map(d => [d.id, d]));
    R.sessoes = (sessoes || []).sort((a, b) => a.ini - b.ini);
    R.tarefas = tarefas || [];
    R.revisoes = Object.fromEntries((revisoes || []).map(r => [r.id, r]));
    R.materias = materias || [];
    R.foco = foco?.seg ? foco : null;
    R.focoFim = foco?.fim ?? foco?.apos ?? '';
    esquecer();
  };
}
export const carregarRotina = async () => (await lerRotina())();

export const temRotina = () => R.habitos.length + R.blocos.length > 0;

export async function salvarCfg(p) {
  R.cfg = { ...R.cfg, ...p };
  esquecer();
  await DB.kvSalvar('r_cfg', R.cfg);
}
/** Marca o primeiro dia de uso (ou recua, se o plano começar antes). */
async function garantirInicio(data = iso()) {
  if (!R.cfg.inicio || data < R.cfg.inicio) await salvarCfg({ inicio: data });
}

export const matDe = id => R.materias.find(m => m.id === id) || null;
export async function salvarMaterias(lista) { R.materias = lista; esquecer(); await DB.kvSalvar('r_materias', lista); }

function trocarOuPor(lista, obj) {
  const i = lista.findIndex(x => x.id === obj.id);
  if (i >= 0) lista[i] = obj; else lista.push(obj);
}

export async function salvarHabito(h) {
  h.id ||= 'h-' + uid();
  h.de ||= iso();
  trocarOuPor(R.habitos, h);
  R.habitos.sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
  esquecer();
  await garantirInicio(iso());
  await DB.salvar('r_habitos', h);
}
export async function salvarHabitos(lista) { for (const h of lista) trocarOuPor(R.habitos, h); R.habitos.sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99)); esquecer(); await DB.salvarVarios('r_habitos', lista); }
export async function apagarHabito(id) {
  R.habitos = R.habitos.filter(h => h.id !== id);
  for (const b of R.blocos) if (b.hab === id) { b.hab = null; await DB.salvar('r_blocos', b); }
  esquecer();
  await DB.apagar('r_habitos', id);
}

export async function salvarBloco(b) {
  b.id ||= 'b-' + uid();
  trocarOuPor(R.blocos, b);
  esquecer();
  await garantirInicio(iso());
  await DB.salvar('r_blocos', b);
  return b;
}
/** Quando um bloco vira dois (mudou daqui em diante), o ✓, os itens e as sessões seguem o novo. */
export async function passarMarcas(de, para, desde = '') {
  for (const d of Object.values(R.dias)) {
    if (d.id < desde || (d.b?.[de] == null && d.i?.[de] == null)) continue;
    const n = { ...d, b: { ...d.b }, i: { ...d.i } };
    for (const k of ['b', 'i']) if (n[k][de] != null) { n[k][para] = n[k][de]; delete n[k][de]; }
    await salvarDiaR(n);
  }
  for (const s of [...R.sessoes]) if (s.data >= desde && s.bloco === de) await salvarSessao({ ...s, bloco: para });
}
export async function apagarBloco(id) { R.blocos = R.blocos.filter(b => b.id !== id); esquecer(); await DB.apagar('r_blocos', id); }

/** Registro do dia: b = blocos feitos, h = valor de cada hábito, p = hábitos pulados, modo, sono e nota. */
export const diaR = data => R.dias[data] || { id: data, b: {}, h: {}, p: {} };
/** Cópia do dia para mexer e gravar com salvarDiaR. */
export const copiaDia = data => { const d = structuredClone(diaR(data)); d.b ||= {}; d.h ||= {}; d.p ||= {}; return d; };
export async function salvarDiaR(d) {
  R.dias[d.id] = d;
  esquecer();
  await garantirInicio(d.id <= iso() ? d.id : iso());
  await DB.salvar('r_dias', d);
}

export async function salvarSessao(s) {
  s.id ||= 's-' + uid();
  trocarOuPor(R.sessoes, s);
  R.sessoes.sort((a, b) => a.ini - b.ini);
  esquecer();
  await garantirInicio(s.data);
  await DB.salvar('r_sessoes', s);
}
export async function apagarSessao(id) { R.sessoes = R.sessoes.filter(s => s.id !== id); esquecer(); await DB.apagar('r_sessoes', id); }

export async function salvarTarefa(t) {
  t.id ||= 't-' + uid();
  t.criada ||= Date.now();
  trocarOuPor(R.tarefas, t);
  esquecer();
  await DB.salvar('r_tarefas', t);
}
export async function apagarTarefa(id) { R.tarefas = R.tarefas.filter(t => t.id !== id); esquecer(); await DB.apagar('r_tarefas', id); }

export async function salvarRevisao(r) { R.revisoes[r.id] = r; esquecer(); await DB.salvar('r_revisoes', r); }

/**
 * Cronômetro de foco em andamento: fica no banco para sobreviver se o app fechar. Terminado, sobra { fim: id }, para os outros
 * aparelhos saberem qual acabou. leve: troca de fase automática, que nunca passa por cima de um toque da pessoa.
 */
export async function salvarFoco(f, op) {
  if (!f && R.foco) R.focoFim = R.foco.id;
  R.foco = f && (op?.leve ? f : { ...f, ap: aparelho() });
  await DB.kvSalvar('r_foco', R.foco || { fim: R.focoFim }, op);
}
