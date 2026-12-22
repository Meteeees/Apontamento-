/* Estado do app em memória (carregado do IndexedDB na abertura) e as gravações. */
import * as DB from './db.js';
import { aparelho } from './sincronia.js';
import { registrarCustom, indice, iso, tendencia } from './calc.js';

export const PERFIL_PADRAO = {
  nome: '', sexo: 'm', nasc: 1995, altura: 175, peso: 75, atividade: 'mod', objetivoPeso: 'manter', metaPeso: null,
  objetivo: 'hipertrofia', nivel: 'intermediario', programa: 'abc', diasSemana: 4, duracao: 60,
  equip: ['barra', 'halter', 'maquina', 'polia', 'corpo'], barra: 20, anilhas: [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1],
  mKcal: 0, mProt: 0, mAgua: 0, usarMedido: false,
  voz: true, respiracao: false, precisao: 'lite', notif: false, telaLigada: true
};

export const S = {
  perfil: null, treinos: [], dias: {}, rotinas: [], alimentos: [], analises: [], exCustom: [],
  ativo: null, fav: new Set()
};

let _idx = null, _tend = null;
/** Histórico por exercício (recalculado quando os treinos mudam). */
export const idx = () => (_idx ||= indice(S.treinos));
export const tend = () => (_tend ||= tendencia(S.dias));
const mudouTreinos = () => { _idx = null; };

/** Lê tudo do banco e devolve a função que troca a memória de uma vez só (sem ninguém ver metade). */
export async function lerTreino() {
  const [perfil, treinos, dias, rotinas, alimentos, analises, exCustom, ativo, fav] = await Promise.all([
    DB.kvLer('perfil'), DB.todos('treinos'), DB.todos('dias'), DB.todos('rotinas'), DB.todos('alimentos'),
    DB.todos('analises'), DB.todos('exercicios'), DB.kvLer('ativo'), DB.kvLer('favoritos')
  ]);
  return () => {
    S.perfil = perfil ? { ...PERFIL_PADRAO, ...perfil } : null;
    S.treinos = (treinos || []).sort((a, b) => a.inicio - b.inicio);
    S.dias = Object.fromEntries((dias || []).map(d => [d.id, d]));
    S.rotinas = (rotinas || []).sort((a, b) => (b.usado || b.criado || 0) - (a.usado || a.criado || 0));
    S.alimentos = alimentos || [];
    S.analises = (analises || []).sort((a, b) => b.data - a.data);
    S.exCustom = exCustom || [];
    registrarCustom(S.exCustom);
    // o treino aberto na tela continua o mesmo objeto; com gravação pendente, vale o que está na tela
    if (!tAtivo && JSON.stringify(S.ativo) !== JSON.stringify(ativo || null)) S.ativo = ativo || null;
    S.fav = new Set(fav || []);
    _idx = null; _tend = null;
  };
}
export const carregar = async () => (await lerTreino())();

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export async function salvarPerfil(p) { S.perfil = { ...PERFIL_PADRAO, ...S.perfil, ...p }; await DB.kvSalvar('perfil', S.perfil); }

export async function salvarTreino(t) {
  const i = S.treinos.findIndex(x => x.id === t.id);
  if (i >= 0) S.treinos[i] = t; else S.treinos.push(t);
  S.treinos.sort((a, b) => a.inicio - b.inicio);
  mudouTreinos();
  await DB.salvar('treinos', t);
}
export async function apagarTreino(id) {
  S.treinos = S.treinos.filter(t => t.id !== id);
  mudouTreinos();
  await DB.apagar('treinos', id);
}

let tAtivo = null;
export const gravandoAtivo = () => !!tAtivo;
/** Grava o treino em andamento (com um pequeno atraso para não gravar a cada tecla). */
export function salvarAtivo(ja) {
  clearTimeout(tAtivo); tAtivo = null;
  if (S.ativo) S.ativo.ap = aparelho();
  const go = () => { tAtivo = null; return (S.ativo ? DB.kvSalvar('ativo', S.ativo) : DB.kvApagar('ativo')).catch(() => {}); };
  if (ja) return go();
  tAtivo = setTimeout(go, 350);
}

export const diaDe = (id = iso()) => S.dias[id] || { id, agua: 0, itens: [] };
export async function salvarDia(d) {
  S.dias[d.id] = d;
  _tend = null;
  await DB.salvar('dias', d);
}

export async function salvarRotina(r) {
  const i = S.rotinas.findIndex(x => x.id === r.id);
  if (i >= 0) S.rotinas[i] = r; else S.rotinas.unshift(r);
  await DB.salvar('rotinas', r);
}
export async function apagarRotina(id) { S.rotinas = S.rotinas.filter(r => r.id !== id); await DB.apagar('rotinas', id); }

export async function salvarAlimento(a) {
  const i = S.alimentos.findIndex(x => x.id === a.id);
  if (i >= 0) S.alimentos[i] = a; else S.alimentos.push(a);
  await DB.salvar('alimentos', a);
}
export async function apagarAlimento(id) { S.alimentos = S.alimentos.filter(a => a.id !== id); await DB.apagar('alimentos', id); }

export async function salvarAnalise(a) { S.analises = [a, ...S.analises.filter(x => x.id !== a.id)]; await DB.salvar('analises', a); }
export async function apagarAnalise(id) { S.analises = S.analises.filter(a => a.id !== id); await DB.apagar('analises', id); }

export async function salvarExercicio(e) {
  const i = S.exCustom.findIndex(x => x.id === e.id);
  if (i >= 0) S.exCustom[i] = e; else S.exCustom.push(e);
  registrarCustom([e]);
  await DB.salvar('exercicios', e);
}

export async function alternarFav(id) {
  if (S.fav.has(id)) S.fav.delete(id); else S.fav.add(id);
  await DB.kvSalvar('favoritos', [...S.fav]);
  return S.fav.has(id);
}
