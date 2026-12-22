/*
 * Avisos no celular: o lembrete de cada bloco, a cobrança quando ele não começa e as mensagens do caminho.
 * Chegam de três jeitos: com o app aberto (armarAvisos); sozinhos quando o Android deixa, duas vezes por dia no máximo
 * (periodicsync, no sw.js); e na hora certa com o app fechado (push), quando existe um SERVIDOR para acordar o celular.
 * O servidor só conhece o endereço de aviso do aparelho e os horários. O texto é escolhido aqui, no aparelho.
 */
import * as DB from './db.js';
import { S } from './estado.js';
import { F } from './fin-estado.js';
import { iso, somaDias, deIso } from './calc.js';
import { toast, temFolha } from './ui.js';
import { R, salvarCfg } from './rotina-estado.js';
import * as K from './rotina-calc.js';
import { SERVIDOR, falar } from './servico.js';
import './mensagens.js';

export const M = globalThis.FORJA_MSG;
const HORIZONTE = 56; // dias de horários combinados com antecedência

// ---------------- horários ----------------
/** Sorteio que dá sempre o mesmo resultado para a mesma palavra: a surpresa do dia não muda a cada abertura. */
export function sorteio(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return h / 4294967296; };
}

/** Hora de acordar e de dormir do dia, pelos blocos de sono. Sem eles, valem os horários dos ajustes. */
export function janela(data) {
  const sono = d => K.blocosDoDia(d).filter(b => b.cat === 'sono' && b.ini != null), c = R.cfg.msg, hj = sono(data);
  let de = null, ate = null;
  for (const b of hj) if (b.ini < 720) de = Math.max(de ?? 0, b.dur > 60 ? b.ini + b.dur : b.ini); // soneca longa de manhã é a noite que passou da meia-noite
  if (de == null) for (const b of sono(somaDias(data, -1))) if (b.ini + b.dur > 1440) de = Math.max(de ?? 0, b.ini + b.dur - 1440);
  for (const b of hj) if (b.ini >= 1080) ate = Math.min(ate ?? 1440, b.ini);
  const prim = K.blocosDoDia(data).find(b => b.ini != null && b.cat !== 'sono');
  return [de ?? Math.min(c.de, prim ? prim.ini : 1440), ate ?? c.ate];
}

/**
 * Toques do dia: { m: minuto, k: 'b' lembrete do bloco | 'c' cobrança | 'm' mensagem, q: grupo pedido, b: bloco }.
 * As surpresas caem fora dos blocos de estudo e treino, para não tirar ninguém do foco.
 */
export function toquesDoDia(data) {
  const c = R.cfg.msg, [de, ate] = janela(data), com = K.blocosDoDia(data).filter(b => b.ini != null), bs = com.filter(b => !K.passivo(b)), pesados = com.filter(b => b.cat === 'estudo' || b.cat === 'treino'), out = [];
  if (R.cfg.avisos) for (const b of bs) if (!(b.cat === 'sono' && b.ini < 720)) out.push({ m: Math.max(0, b.ini - R.cfg.antes), k: 'b', b });
  if (!c.on) return out.sort((x, y) => x.m - y.m);
  if (c.cobra) for (const b of pesados) if (b.dur >= 20) out.push({ m: b.ini + 10, k: 'c', b });
  if (c.acordar) out.push({ m: de + 5, k: 'm', q: 'manha' });
  if (c.dormir) out.push({ m: ate - 20, k: 'm', q: 'dormir' });
  for (const h of c.horas) if (h >= de && h <= ate) out.push({ m: h, k: 'm' });
  // surpresas: o tempo fora do estudo e do treino vira uma régua só, dividida em partes iguais, com um sorteio dentro de cada parte
  const rnd = sorteio(`${data}|${c.n}`), livres = [], z = ate - 50;
  let de1 = de + 50;
  for (const b of pesados) { if (b.ini - 5 > de1) livres.push([de1, Math.min(b.ini - 5, z)]); de1 = Math.max(de1, b.ini + b.dur + 2); }
  if (z > de1) livres.push([de1, z]);
  const regua = livres.reduce((a, [p, q]) => a + Math.max(0, q - p), 0);
  for (let i = 0; i < c.n && regua > 60; i++) {
    let r = regua * (i + .15 + rnd() * .7) / c.n, m = null;
    for (const [p, q] of livres) { if (r < q - p) { m = Math.round((p + r) / 5) * 5; break; } r -= Math.max(0, q - p); }
    if (m != null && !out.some(t => Math.abs(t.m - m) < 12)) out.push({ m, k: 'm' });
  }
  return out.filter(t => t.m >= 0 && t.m < 1440).sort((x, y) => x.m - y.m);
}

// ---------------- o que o service worker precisa saber ----------------
const e2 = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`;
/** Como está a pessoa no plano agora. */
export function situacao() {
  const hj = iso(), est = K.avaliarDia(hj).estado, c = K.correnteDias();
  let sem = 0;
  for (let d = somaDias(hj, -1), n = 0; R.cfg.inicio && d >= R.cfg.inicio && n < 90; d = somaDias(d, -1), n++) {
    const e = K.avaliarDia(d).estado;
    if (e === 'falha') sem++; else if (e === 'x' || !sem) break;
  }
  const falta = K.habitosDoDia(hj).filter(x => x.h.ess && x.s.ag && !x.s.feito).map(x => x.h.nome).slice(0, 3);
  return { dia: hj, x: est === 'x', ok: est !== 'aberto' && est !== 'falha', sem, corrente: c.n, falta: falta.length ? e2(falta) : null, prova: R.cfg.prova?.nome ? { nome: R.cfg.prova.nome, data: R.cfg.prova.data || null } : null, fin: F.fixos.length + F.lancs.length > 0, treino: S.ativo || K.treinosDe(hj).length ? hj : null };
}
const diaDaAgenda = d => ({
  j: janela(d), t: toquesDoDia(d).map(t => [t.m, t.k, t.q || '', t.b?.id || '', t.b?.t || '', t.b?.ini ?? 0, t.b?.cat || '']),
  e: K.blocosDoDia(d).filter(b => b.ini != null && (b.cat === 'estudo' || b.cat === 'treino')).map(b => ({ ini: b.ini, dur: b.dur, t: b.t, cat: b.cat, id: b.id }))
});
export function agenda(n = HORIZONTE) { const hj = iso(), dias = {}; for (let i = 0; i < n; i++) { const d = somaDias(hj, i); dias[d] = diaDaAgenda(d); } return { dias }; }

let guardando = null;
/**
 * Deixa no banco o que o service worker usa com o app fechado, e combina os horários com o servidor quando mudam.
 * combina: false no Opa Forja, que só guarda; o endereço de aviso é do Forja.
 */
export async function atualizarAvisos({ combina = true } = {}) {
  if (!R.cfg.msg.on && !R.cfg.avisos) return;
  try {
    const ag = agenda();
    await DB.kvSalvar('r_msgc', situacao());
    await DB.kvSalvar('r_msg', ag);
    if (R.cfg.msg.push && combina) await (guardando ||= combinar(ag).finally(() => { guardando = null; }));
  } catch (e) { /* fica para a próxima */ }
}

// ---------------- o que já apareceu e o que a pessoa respondeu ----------------
export const msg = { vistas: [], resp: [], ultima: null };
/** As respostas ficam em { hora: { r, m } }: cada uma é um item, e as de aparelhos diferentes se somam. */
const emMapa = l => Object.fromEntries(l.map(x => [x.t, { r: x.r, m: x.m }]));
export async function lerMensagens() {
  const [v, r, u] = await Promise.all([DB.kvLer('r_msgv'), DB.kvLer('r_msgr'), DB.kvLer('r_msgu')]);
  return () => { Object.assign(msg, { vistas: v || [], resp: Object.entries(r || {}).map(([t, x]) => ({ t: +t, ...x })).sort((a, b) => a.t - b.t), ultima: u || null }); };
}
export async function carregarMensagens() {
  const novas = await DB.kvTirar('r_msgn'); // respostas dadas na notificação, que o service worker deixou
  if (novas?.length) await DB.kvSalvar('r_msgr', { ...await DB.kvLer('r_msgr'), ...emMapa(novas) });
  (await lerMensagens())();
}
async function marcar(n) {
  msg.vistas = [...msg.vistas.filter(x => x !== n.id), n.id].slice(-400);
  msg.ultima = { id: n.id, g: n.g || '', tipo: n.tipo, titulo: n.titulo, corpo: n.corpo, bloco: n.bloco || null, cat: n.cat || null, em: Date.now() };
  await DB.kvSalvar('r_msgv', msg.vistas);
  await DB.kvSalvar('r_msgu', msg.ultima);
}
/** r: 1 no caminho, 0 se perdeu. */
export async function responder(r, id) {
  await carregarMensagens();
  msg.resp = [...msg.resp, { t: Date.now(), r, m: id || '' }];
  await DB.kvSalvar('r_msgr', emMapa(msg.resp));
}

const dados = toque => { const hj = iso(), d = deIso(hj); return { hoje: hj, min: K.agoraMin(), cfg: R.cfg, agenda: { dias: { [hj]: diaDaAgenda(hj), [iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1))]: diaDaAgenda(somaDias(hj, 1)) } }, ctx: situacao(), foco: R.foco, dia: R.dias[hj], vistas: msg.vistas, toque }; };
/** Uma frase para agora, sem aviso no celular (cartão do dia e tela cheia). */
export function fraseDeAgora({ rnd, vistas = msg.vistas } = {}) {
  const e = dados(), cfg = R.cfg.msg, firme = S.ativo || (e.foco?.seg && !e.foco.pausado && e.foco.fase !== 'pausa'); // com o contador ou o treino correndo, nada de cobrança
  return M.escolher(M.momento({ ...e, cfg }), { vistas, cfg, rnd, ...(firme && { grupos: { firme: 1 } }) });
}
/** A mesma frase durante a hora inteira, para o cartão não ficar trocando. */
export const fraseDaHora = () => fraseDeAgora({ rnd: sorteio(`${iso()}|${Math.floor(K.agoraMin() / 60)}`), vistas: [] });
export async function verOutra() { const f = fraseDeAgora(); await marcar({ ...f, tipo: 'm' }); return f; }

// ---------------- avisar ----------------
export const podeAvisar = () => 'Notification' in window && Notification.permission === 'granted';
/** Notificação do sistema (no Android só funciona pelo service worker). */
export async function avisar(titulo, corpo, url = './#/rotina', tag = 'forja') {
  if (!podeAvisar()) return false;
  try { const r = await navigator.serviceWorker.ready; await r.showNotification(titulo, { body: corpo, tag, icon: 'icones/icone-192.png', badge: 'icones/aviso-96.png', data: { url }, vibrate: [180, 80, 180] }); return true; } catch (e) { return false; }
}
async function mostrar(n) {
  if (!podeAvisar()) return false;
  try { const r = await navigator.serviceWorker.ready; await r.showNotification(n.titulo, M.opcoes(n)); return true; } catch (e) { return false; }
}
/** Manda uma mensagem agora mesmo (botão de teste). */
export async function mandarAgora() {
  const n = M.notificacao({ ...dados([K.agoraMin(), 'm']), foco: null });
  await marcar(n);
  return mostrar(n);
}

export async function pedirPermissao() {
  if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission().catch(() => {});
  if (podeAvisar()) return true;
  toast('As notificações estão bloqueadas para este app no celular.', 4000);
  return false;
}
/** Liga ou desliga os lembretes de bloco. */
export async function ligarAvisos(liga) {
  if (liga) liga = await pedirPermissao();
  await salvarCfg({ avisos: liga });
  atualizarAvisos();
  return liga;
}
export const salvarMsg = async p => { await salvarCfg({ msg: { ...R.cfg.msg, ...p } }); atualizarAvisos(); };
/** Liga ou desliga as mensagens. Sem permissão elas continuam aparecendo dentro do app. */
export async function ligarMensagens(liga) {
  if (liga) liga = await pedirPermissao();
  await salvarCfg({ msg: { ...R.cfg.msg, on: liga } });
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
  if (reg?.periodicSync) {
    try {
      if (!liga) await reg.periodicSync.unregister('forja-msg');
      else if ((await navigator.permissions.query({ name: 'periodic-background-sync' })).state === 'granted') await reg.periodicSync.register('forja-msg', { minInterval: 6 * 36e5 });
    } catch (e) { /* o Android só libera com o app instalado */ }
  }
  if (SERVIDOR) { if (liga || R.cfg.avisos) await ligarPush(); else await desligarPush(); }
  await atualizarAvisos();
  return liga;
}
/** Como as mensagens chegam neste aparelho: push, sync ou app (só com ele aberto). */
export async function comoChega() {
  if (!podeAvisar()) return 'nao';
  if (R.cfg.msg.push) return 'push';
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
  try { if ((await reg?.periodicSync?.getTags())?.includes('forja-msg')) return 'sync'; } catch (e) { /* sem suporte */ }
  return 'app';
}

// ---------------- servidor que acorda o celular ----------------
const emTexto = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const inscricao = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
const marcarPush = v => salvarCfg({ msg: { ...R.cfg.msg, push: v } });
async function ligarPush() {
  try {
    const r = await falar('/api/chave'); if (!r.ok) throw new Error(r.status);
    const chave = await r.text(), pm = (await navigator.serviceWorker.ready).pushManager;
    let s = await pm.getSubscription();
    if (s && emTexto(s.options.applicationServerKey) !== chave) { await s.unsubscribe(); s = null; } // inscrito com uma chave antiga
    s ||= await pm.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
    await DB.kvApagar('r_msgp');
    await marcarPush(true);
  } catch (e) { await marcarPush(false); }
}
async function desligarPush() {
  try { const s = await inscricao(); if (s) { await falar('/api/desligar', { e: s.endpoint }).catch(() => {}); await s.unsubscribe(); } } catch (e) { /* sem push */ }
  await marcarPush(false);
}
/** Manda para o servidor os minutos dos toques, sem dizer do que são. Só quando algo mudou (no mínimo, o dia). */
async function combinar(ag, denovo = true) {
  const s = await inscricao();
  if (!s) { if (denovo) { await ligarPush(); if (R.cfg.msg.push) await combinar(ag, false); } return; }
  const minuto = (d, m) => { const b = deIso(d); return Math.round(new Date(b.getFullYear(), b.getMonth(), b.getDate(), 0, m).getTime() / 6e4); }, t = [...new Set(Object.entries(ag.dias).flatMap(([d, x]) => x.t.map(y => minuto(d, y[0]))))], f = minuto(somaDias(iso(), HORIZONTE), 0);
  const marca = `${s.endpoint.slice(-24)}|${sorteio(t.join())()}|${f}`;
  if (await DB.kvLer('r_msgp') === marca) return;
  const r = await falar('/api/ligar', { e: s.endpoint, k: emTexto(s.options.applicationServerKey), t, f });
  if (r.ok) await DB.kvSalvar('r_msgp', marca);
  else if ((r.status === 409 || r.status === 410) && denovo) { await s.unsubscribe(); await ligarPush(); if (R.cfg.msg.push) await combinar(ag, false); }
  else if (r.status < 500) await marcarPush(false); // recusado: volta a valer o aviso com o app aberto
}

// ---------------- com o app aberto ----------------
export function armarAvisos() {
  setTimeout(atualizarAvisos, 1200);
  document.addEventListener('visibilitychange', () => { if (document.hidden) atualizarAvisos(); else carregarMensagens().catch(() => {}); });
  let foi = null;
  setInterval(async () => {
    if (!(R.cfg.avisos || R.cfg.msg.on)) return;
    // com push quem mostra é o service worker; aqui só entra o que ele não mostrou em sete minutos
    const hj = iso(), espera = R.cfg.msg.push ? 7 : 0, min = K.agoraMin() - espera;
    if (foi?.dia !== hj) { const x = await DB.kvLer('r_msgd'); foi = x?.dia === hj ? x : { dia: hj, l: [] }; }
    for (const t of toquesDoDia(hj)) {
      const k = `${t.m}${t.k}`;
      if (min < t.m || min > t.m + 9 || foi.l.includes(k)) continue;
      foi.l.push(k);
      DB.kvSalvar('r_msgd', foi).catch(() => {});
      if (t.k === 'b' && K.blocoFeito(t.b, hj)) continue;
      if (espera && Date.now() - ((await DB.kvLer('r_msgu'))?.em || 0) < (min - t.m + espera + 1) * 6e4) continue;
      const n = M.notificacao(dados([t.m, t.k, t.q || '', t.b?.id || '', t.b?.t || '', t.b?.ini ?? 0, t.b?.cat || '']));
      if (n.tipo === 'firme') continue; // já está fazendo: silêncio
      await marcar(n);
      if (document.hidden) mostrar(n); else if (!temFolha()) { toast(n.tipo === 'b' ? n.titulo : `${n.titulo} ${n.corpo}`, 6000); if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(120); }
    }
  }, 15000);
}
