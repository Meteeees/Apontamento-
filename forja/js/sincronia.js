/*
 * Sincronia entre os aparelhos da pessoa. Cada um guarda tudo e funciona sem internet; aqui só anda o que mudou.
 * O banco anota cada mudança (db.js, fusao.js). Este módulo junta as mudanças, cifra e deixa na vaga deste aparelho no serviço, e
 * busca o que os outros deixaram nas deles. A chave fica só nos aparelhos. O que chega entra na tela quando ninguém está no meio de um
 * toque, de um texto ou de uma folha aberta.
 *
 * Guardado no banco: s_sala { segredo, vaga, id, nome, n, selos, velhos, marca, desvio, banco }, s_visto { vaga: { i, n, s, nome, em } },
 * s_fila [{ nome, txt }] (pacotes fechados que ainda não subiram) e s_saida (pedido pronto, para o sw.js mandar quando a internet voltar).
 */
import * as DB from './db.js';
import { SERVIDOR, falar } from './servico.js';

export const sinc = { tem: !!SERVIDOR, ligada: false, em: 0, erro: '', andando: false, espera: false };
/** Para as telas dizerem onde os dados ficam. */
export const ondeFica = () => sinc.ligada ? 'Tudo fica nos seus aparelhos. O que a sincronia manda pela internet vai cifrado.' : 'Tudo fica guardado só neste aparelho.';
let c = null, visto = {}, segredos = null;
/** Nome curto e único deste aparelho (vazio sem sincronia). Quem mexeu por último no contador ou no treino é o dono dele. */
export const aparelho = () => c?.id || '';
export const meu = x => !x?.ap || !c || x.ap === c.id;
/** Hora certa: a do serviço, quando o relógio deste aparelho está torto. Assim o contador bate nos dois. */
export const agora = () => Date.now() + (c?.desvio || 0);
/** As telas dizem se dá para mexer nelas, redesenham o que mudou e se há algo correndo que pede pressa. */
let tela = { ocupada: () => false, mudou: async () => {}, pressa: () => false };
export const ligarTela = t => { tela = { ...tela, ...t }; };
const avisa = () => dispatchEvent(new Event('fj-sinc'));

// ---------------- cifra ----------------
const te = new TextEncoder(), td = new TextDecoder();
const b64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0));
const passar = (dados, fluxo) => new Response(new Blob([dados]).stream().pipeThrough(fluxo)).arrayBuffer();
async function abrirSegredo(segredo) {
  const base = await crypto.subtle.importKey('raw', deB64(segredo), 'HKDF', false, ['deriveBits', 'deriveKey']), de = info => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: te.encode(info) });
  return { sala: b64(await crypto.subtle.deriveBits(de('forja sala'), base, 256)), chave: await crypto.subtle.deriveKey(de('forja dados'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
/** Texto → comprimido → cifrado. "rotulo" amarra o pacote ao lugar dele: um não passa por outro. */
async function cifrar(chave, txt, rotulo) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(rotulo) }, chave, await passar(te.encode(txt), new CompressionStream('deflate-raw')));
  const u = new Uint8Array(12 + d.byteLength); u.set(iv); u.set(new Uint8Array(d), 12);
  return b64(u);
}
async function decifrar(chave, s, rotulo) {
  const u = deB64(s);
  return JSON.parse(td.decode(await passar(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: te.encode(rotulo) }, chave, u.subarray(12)), new DecompressionStream('deflate-raw'))));
}
const sorte = n => b64(crypto.getRandomValues(new Uint8Array(n)));
function impressao(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }

// ---------------- conversa com o serviço ----------------
async function pedir(p, op) {
  const t0 = Date.now(), r = await falar('/api/sala', { s: segredos.sala, v: c?.vaga ?? -1, i: c?.id || 'novo', ...p }, { signal: AbortSignal.timeout(p.poe?.selos || p.quer ? 60000 : 15000), ...op });
  if (!r.ok) throw Object.assign(new Error('O serviço respondeu ' + r.status), { status: r.status });
  const x = await r.json();
  // relógio torto mais que três segundos: guarda a diferença. Menos que isso é só o caminho da resposta
  if (c && x.agora) { const d = Math.round(x.agora - (t0 + Date.now()) / 2); if (Math.abs(d - (c.desvio || 0)) > 3000 && Date.now() - t0 < 4000) { c.desvio = Math.abs(d) > 3000 ? d : 0; await DB.kvSalvar('s_sala', c); } }
  return x;
}
/** Busca os pacotes fechados que faltam e abre o topo de cada aparelho. Quem não veio inteiro fica para a próxima rodada. */
async function abrirTopos(topos, firme) {
  const out = [];
  for (const [v, t] of Object.entries(topos || {})) try {
    if (ruins[v] === `${t.i}${t.n}`) continue;
    const ja = visto[v]?.i === t.i ? visto[v].s : [], falta = t.selos.filter(n => !ja.includes(n)), pacotes = [];
    let inteiro = true;
    while (falta.length && inteiro) {
      const r = await pedir({ quer: falta.map(n => [+v, n]) });
      if (!r.selos?.length) { inteiro = false; break; }
      for (const [, n, corpo] of r.selos) { falta.splice(falta.indexOf(n), 1); if (corpo == null) inteiro = false; else pacotes.push(await decifrar(segredos.chave, corpo, `${t.i}/${n}`)); }
      sinc.trazendo = falta.length; avisa();
    }
    if (!inteiro) continue; // o outro acabou de arrumar os pacotes dele: o próximo topo já vem certo
    const x = await decifrar(segredos.chave, t.corpo, `${t.i}/topo`);
    out.push({ v: +v, i: t.i, n: t.n, s: t.selos, em: t.em, nome: x.nome, saiu: !!x.saiu, pacotes: [...pacotes, x.d] });
  } catch (e) {
    if (firme || e.name !== 'OperationError') throw e;
    ruins[v] = `${t.i}${t.n}`; // pacote estragado: pula este e segue com os outros, até ele mandar um novo
  }
  sinc.trazendo = 0;
  return out;
}

// ---------------- rodada ----------------
let sujo = true, correndo = null, deNovo = null, tempo = null, tEnvio = null, prazo = 0, falhas = 0, lista = 0, procura = 0, dupla = 0, toque = Date.now(), espera = [], ocupadaPor = false;
const ruins = {};

/** Sincroniza agora. Chamadas juntas viram uma só; se algo mudar no meio, roda mais uma vez. */
export function sincronizar(op = {}) {
  if (!c) return Promise.resolve();
  if (correndo) { deNovo = { ...deNovo, ...op }; return correndo; }
  clearTimeout(tempo); clearTimeout(tEnvio); tEnvio = null; prazo = 0;
  return correndo = rodada(op).finally(() => { correndo = null; const o = deNovo; deNovo = null; if (!sinc.erro && !ocupadaPor && (o || sujo)) sincronizar(o || {}); else agendar(); });
}
async function rodada(op) {
  if (navigator.onLine === false) { sinc.erro = 'rede'; await guardarSaida(); avisa(); return; }
  sinc.andando = true; avisa();
  try {
    // uma aba por vez: as outras abas do Forja neste aparelho dividem o mesmo banco
    await navigator.locks.request('forja-sinc', { ifAvailable: true }, async trava => { ocupadaPor = !trava; if (trava) await trocar(op); });
    falhas = 0; sinc.erro = ''; if (!ocupadaPor) sinc.em = Date.now();
  } catch (e) {
    falhas++; sinc.erro = e.status === 507 ? 'cheio' : 'rede'; sujo = true;
    console.info('Sincronia: ' + (e.message || e)); await guardarSaida();
  }
  sinc.andando = false; avisa();
}
async function trocar({ todas = false, saindo = false } = {}) {
  c = await DB.kvLer('s_sala') || null; visto = await DB.kvLer('s_visto') || {};
  if (!c) { apagarLuz(); return; } // outra aba desligou
  if (c.banco !== DB.VERSAO) { visto = {}; c.banco = DB.VERSAO; await DB.kvSalvar('s_visto', visto); await DB.kvSalvar('s_sala', c); } // o app ganhou lojas novas: relê tudo para não perder o que ele não conhecia
  segredos ||= await abrirSegredo(c.segredo);
  // 1. o que vai
  const tem = sujo; sujo = false;
  let vai = false, fila = [], txt = '', selos, marca;
  if (tem) {
    fila = await DB.kvLer('s_fila') || []; txt = JSON.stringify(await DB.pendencias());
    const muito = c.selos.length + fila.length > 40; // pacotes demais: troca todos por uma foto inteira
    if (muito || txt.length > 6e4) {
      if (muito) { c.velhos = [...c.velhos, ...c.selos, ...fila.map(f => f.nome)]; c.selos = []; }
      await DB.fecharPacote(sorte(4) + '-', muito); fila = await DB.kvLer('s_fila') || []; txt = JSON.stringify(await DB.pendencias());
    }
    for (const f of fila) await pedir({ poe: { selos: [[f.nome, await cifrar(segredos.chave, f.txt, `${c.id}/${f.nome}`)]] }, ...(c.toma && { toma: 1 }) });
    selos = [...c.selos, ...fila.map(f => f.nome)]; marca = impressao(txt + selos + c.nome); vai = marca !== c.marca;
  }
  const viu = { ...visto }; for (const x of espera) viu[x.v] = x;
  if (Date.now() - lista > 6e4 || Date.now() < procura) todas = true; // de tempos em tempos olha se entrou um aparelho novo
  const p = { viu: Object.fromEntries(Object.entries(viu).map(([v, x]) => [v, [x.i, x.n]])), ...(todas && { lista: 1 }) };
  if (vai) { p.poe = { topo: { n: c.n + 1, selos, corpo: await cifrar(segredos.chave, JSON.stringify({ nome: c.nome, d: JSON.parse(txt) }), `${c.id}/topo`) }, tira: c.velhos }; if (c.toma) p.toma = 1; }
  const r = await pedir(p, saindo && (p.poe?.topo.corpo.length || 0) < 5e4 ? { keepalive: true } : {});
  if (todas) lista = Date.now();
  if (r.fim) { await desligar(); dispatchEvent(new Event('fj-sinc-fim')); return; }
  // 2. confere se foi
  if (r.ocupada && !c.toma) { await outraVaga(); sujo = true; return; }
  if (vai) {
    if (!r.foi) { c.n = Math.max(c.n, r.meu || 0); sujo = true; await DB.kvSalvar('s_sala', c); } // havia um envio mais novo: manda de novo por cima
    else {
      const perdeu = r.novo && c.n > 0; // o serviço não tinha mais o que este aparelho já mandou: sobe a foto inteira
      Object.assign(c, { n: c.n + 1, selos, marca, velhos: [], toma: 0 });
      await DB.kvSalvar('s_fila', []);
      if (perdeu) { c.velhos = selos; c.selos = []; await DB.fecharPacote(sorte(4) + '-', true); sujo = true; }
      await DB.kvSalvar('s_sala', c); await DB.kvApagar('s_saida');
    }
  }
  // 3. o que veio
  const novos = await abrirTopos(r.topos);
  if (novos.length) { if (novos.some(x => visto[x.v]?.n)) dupla = Date.now(); else procura = 0; espera = [...espera.filter(x => !novos.some(y => y.v === x.v)), ...novos]; }
  await aplicar();
}
/** Coloca no banco e na tela o que chegou, se a pessoa não estiver no meio de alguma coisa. */
let tAplica = null, vez = Promise.resolve();
const aplicar = () => { clearTimeout(tAplica); return vez = vez.then(porNaTela, porNaTela); }; // um de cada vez
async function porNaTela() {
  sinc.espera = false;
  if (!espera.length) return;
  if (tela.ocupada(espera.flatMap(x => x.pacotes.flatMap(p => Object.keys(p))))) { sinc.espera = true; clearTimeout(tAplica); tAplica = setTimeout(() => aplicar().catch(e => console.warn(e)), 600); return; }
  const l = espera; espera = [];
  const mudou = await DB.juntarPacotes(l.flatMap(x => x.pacotes));
  visto = await DB.kvLer('s_visto') || {};
  for (const { v, i, n, s, em, nome, saiu } of l) visto[v] = { i, n, s, em, nome, saiu };
  await DB.kvSalvar('s_visto', visto);
  if (mudou.length) { canal?.postMessage({ mudou }); await tela.mudou(mudou).catch(e => console.warn(e)); } else DB.trocaFeita();
  avisa();
}
/** Só quando outro aparelho tomou esta vaga (ficou meses parado): muda para uma livre e leva tudo. */
async function outraVaga() {
  const r = await pedir({ lista: 1, v: -1 }), livre = [...Array(12).keys()].find(v => !r.topos[v]);
  if (livre == null) throw Object.assign(new Error('sem vaga'), { status: 507 });
  Object.assign(c, { vaga: livre, n: 0, selos: [], velhos: [], marca: '' }); delete visto[livre];
  await DB.kvSalvar('s_visto', visto); await DB.kvSalvar('s_sala', c); vigiar(); await DB.fecharPacote(sorte(4) + '-', true);
}

// ---------------- quando ----------------
function agendar() {
  clearTimeout(tempo);
  if (!c || document.hidden) return;
  // de perto quando há dois aparelhos em uso ou um contador correndo; de longe com a tela parada (cada ida gasta um pouco do plano do serviço)
  const parado = Date.now() - toque, base = Date.now() - dupla < 12e4 ? 3000 : tela.pressa() ? 8000 : parado < 3e5 ? 10000 : parado < 12e5 ? 30000 : 12e4;
  tempo = setTimeout(sincronizar, ocupadaPor ? 1500 : falhas ? Math.min(12e4, 1000 * 2 ** falhas) : base);
}
/** Algo foi gravado aqui: manda logo, juntando toques seguidos. */
function gravou() {
  sujo = true; canal?.postMessage({ gravou: 1 });
  prazo ||= Date.now() + 3000;
  clearTimeout(tEnvio); if (!falhas) tEnvio = setTimeout(sincronizar, Math.max(0, Math.min(700, prazo - Date.now())));
}
const vigiar = () => DB.vigiar(c ? { vaga: c.vaga, agora, aoGravar: gravou } : null);
/** Deixa o pedido pronto e pede ao navegador para mandar quando houver internet, mesmo com o app fechado (sw.js). */
let marcaSaida = '';
async function guardarSaida() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration(new URL('../', import.meta.url).href); // sempre o do Forja, mesmo aberto pelo Opa Forja
    if (!c || !segredos || !reg?.sync || (await DB.kvLer('s_fila'))?.length) return;
    const txt = JSON.stringify(await DB.pendencias()), marca = impressao(txt + c.selos + c.nome);
    if (marca === c.marca || marca === marcaSaida || txt.length > 3e5) return;
    const corpo = await cifrar(segredos.chave, JSON.stringify({ nome: c.nome, d: JSON.parse(txt) }), `${c.id}/topo`);
    await DB.kvSalvar('s_saida', { url: SERVIDOR + '/api/sala', corpo: JSON.stringify({ s: segredos.sala, v: c.vaga, i: c.id, poe: { topo: { n: c.n + 1, selos: c.selos, corpo } } }) });
    marcaSaida = marca;
    await reg.sync.register('forja-sinc');
  } catch (e) { /* sem suporte: vai na próxima vez que o app abrir */ }
}

let canal = null, ouvindo = false;
/** Outra janela do Forja neste aparelho (outra aba ou o Opa Forja): as duas mostram sempre o mesmo, com ou sem sincronia. */
function ouvirJanelas() {
  if (canal || !('BroadcastChannel' in window)) return;
  canal = new BroadcastChannel('forja');
  canal.onmessage = e => { if (e.data?.mudou) espelhar(e.data.mudou); if (e.data?.gravou) { sujo = true; espelhar(['*']); } if (e.data?.ligou) iniciar(); };
  DB.contarPara(l => canal.postMessage({ mudou: l }));
}
function ouvir() {
  if (ouvindo) return;
  ouvindo = true;
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { toque = Date.now(); if (c && !falhas && toque - sinc.em > 6000) sincronizar(); }, { passive: true, capture: true }); // pegou o aparelho na mão: confere na hora
  document.addEventListener('visibilitychange', () => { if (!c) return; if (document.hidden) { clearTimeout(tempo); if (sujo) { guardarSaida(); sincronizar({ saindo: true }); } } else { falhas = 0; sincronizar({ todas: true }); } });
  addEventListener('online', () => { falhas = 0; sinc.erro = ''; sincronizar({ todas: true }); });
}
/** Outra aba mexeu no banco: relê quando esta estiver livre. */
let tEspelho = null, chavesEspelho = new Set();
function espelhar(chaves, ms = 400) { for (const k of chaves) chavesEspelho.add(k); clearTimeout(tEspelho); tEspelho = setTimeout(async () => { if (tela.ocupada([...chavesEspelho])) return espelhar([]); const l = [...chavesEspelho]; chavesEspelho.clear(); if (l.length) await tela.mudou(l, true); }, ms); }

/** Relê o banco inteiro assim que a tela estiver livre. */
export const reler = () => espelhar(['*'], 0);

/** Na abertura do app: liga a sincronia, se este aparelho já faz parte de uma. */
export async function iniciar() {
  ouvirJanelas();
  if (!sinc.tem) return;
  c = await DB.kvLer('s_sala') || null;
  if (!c) return;
  visto = await DB.kvLer('s_visto') || {}; segredos = null;
  sinc.ligada = true; vigiar(); ouvir(); avisa();
}
function apagarLuz() { c = null; visto = {}; segredos = null; espera = []; sinc.ligada = false; sinc.erro = ''; vigiar(); clearTimeout(tempo); avisa(); }
async function desligar() { await DB.esquecerFichas(); apagarLuz(); }

// ---------------- juntar aparelhos ----------------
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // sem as que se confundem (0 e O, 1, I e L)
export const limparCodigo = s => String(s || '').toUpperCase().replace(/[^2-9A-HJKMNP-Z]/g, '').slice(0, 8);
async function doCodigo(codigo) {
  const k = await crypto.subtle.importKey('raw', te.encode(codigo), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('forja juntar'), iterations: 250000 }, k, 512));
  return { i: b64(b.subarray(0, 32)), chave: await crypto.subtle.importKey('raw', b.subarray(32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
const par = async p => { const r = await falar('/api/par', p, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('O serviço respondeu ' + r.status); return r.json(); };
/** Código de oito letras, válido por quinze minutos, que leva o segredo para o outro aparelho. */
export async function gerarCodigo() {
  let codigo = ''; while (codigo.length < 8) { const x = crypto.getRandomValues(new Uint8Array(1))[0]; if (x < 248) codigo += LETRAS[x % 31]; }
  const k = await doCodigo(codigo), r = await par({ i: k.i, c: await cifrar(k.chave, JSON.stringify({ segredo: c.segredo, nome: c.nome }), 'juntar') });
  procura = Date.now() + r.vale * 6e4; // até o código vencer, toda rodada procura quem entrou
  return { codigo, tira: () => par({ i: k.i, tira: 1 }).catch(() => {}) };
}
export async function lerCodigo(codigo) {
  const k = await doCodigo(codigo), r = await par({ i: k.i });
  if (!r.c) return null;
  return { ...await decifrar(k.chave, r.c, 'juntar'), tira: () => par({ i: k.i, tira: 1 }).catch(() => {}) };
}

const novo = (segredo, vaga, nome) => ({ segredo, vaga, id: sorte(6).replace(/^-/, 'a'), nome, n: 0, selos: [], velhos: [], marca: '', desvio: 0, banco: DB.VERSAO });
/** Este é o primeiro aparelho. */
export async function comecar(nome) {
  c = novo(sorte(32), 0, nome); segredos = await abrirSegredo(c.segredo); visto = {}; sujo = true;
  vigiar();
  try {
    await DB.marcarTudo(1);
    await DB.fecharPacote(sorte(4) + '-', true);
    await DB.kvSalvar('s_sala', c);
    sinc.ligada = true; ouvir();
    await sincronizar({ todas: true });
    if (sinc.erro || !c) throw new Error(sinc.erro || 'rede');
  } catch (e) { await desligar(); throw e; }
  canal?.postMessage({ ligou: 1 });
}
/** Entra na sincronia de outro aparelho. trocar: apaga o que há aqui e fica só com o que está lá. Nada muda aqui antes de tudo chegar. */
export async function entrar(segredo, nome, { trocar = false } = {}) {
  segredos = await abrirSegredo(segredo); visto = {}; c = null; sujo = true;
  let r, vindos;
  for (let vez = 0; ; vez++) {
    r = await pedir({ lista: 1 });
    if (r.fim) throw new Error('fim');
    vindos = await abrirTopos(r.topos, true);
    if (vindos.length === Object.keys(r.topos).length) break;
    if (vez > 3) throw new Error('de novo'); // um dos aparelhos está arrumando os pacotes dele
    await new Promise(ok => setTimeout(ok, 1500));
  }
  if (!vindos.length) throw new Error('vazia');
  // vaga livre; sem nenhuma, a de quem saiu ou está parado há mais tempo (o que era dele já veio e sobe de novo por aqui)
  let vaga = [...Array(12).keys()].find(v => !r.topos[v]), toma = null;
  if (vaga == null) { toma = vindos.filter(x => x.saiu || r.agora - x.em > 60 * 864e5).sort((a, b) => b.saiu - a.saiu || a.em - b.em)[0]; if (!toma) throw new Error('cheio'); vaga = toma.v; }
  const pacotes = vindos.flatMap(x => x.pacotes), la = new Set(pacotes.flatMap(p => Object.keys(p))).size, copia = trocar && await DB.exportar();
  if (trocar) await DB.apagarAreas();
  c = novo(segredo, vaga, nome); vigiar();
  try {
    const ms = await DB.contar() > la ? 2 : 0; // no que for diferente, vale o aparelho que tem mais coisa
    await DB.marcarTudo(ms);
    await DB.juntarPacotes(pacotes);
    if (toma) { Object.assign(c, { toma: 1, velhos: toma.s }); await DB.fecharPacote(sorte(4) + '-', true); } else await DB.soONovo(ms);
    for (const { v, i, n, s, em, nome: nm, saiu } of vindos) if (v !== vaga) visto[v] = { i, n, s, em, nome: nm, saiu };
    await DB.kvSalvar('s_visto', visto); await DB.kvSalvar('s_sala', c);
  } catch (e) { await desligar(); if (copia) await DB.importar(copia); throw e; }
  sinc.ligada = true; ouvir(); canal?.postMessage({ ligou: 1 });
  await tela.mudou(['*']);
  await sincronizar({ todas: true });
}
export async function renomear(nome) { if (!c || nome === c.nome) return; c.nome = nome; await DB.kvSalvar('s_sala', c); sujo = true; await sincronizar(); }
export const nomeDaqui = () => c?.nome || '';
/** Os outros aparelhos, do mais recente para o mais antigo. */
export const outros = () => Object.entries({ ...visto, ...Object.fromEntries(espera.map(x => [x.v, x])) }).filter(([v, x]) => !x.saiu && +v !== c?.vaga).map(([v, x]) => ({ v: +v, nome: x.nome || 'Aparelho', em: x.em })).sort((a, b) => b.em - a.em);
/** Este aparelho sai; os dados continuam aqui e nos outros. */
export async function sair() {
  await sincronizar().catch(() => {});
  try { const fila = await DB.kvLer('s_fila') || []; if (!fila.length) await pedir({ poe: { topo: { n: c.n + 1, selos: c.selos, corpo: await cifrar(segredos.chave, JSON.stringify({ nome: c.nome, saiu: 1, d: await DB.pendencias() }), `${c.id}/topo`) } } }); } catch (e) { /* sai mesmo assim */ }
  await desligar();
}
/** Apaga tudo do serviço. Cada aparelho fica com os próprios dados e para de sincronizar. */
export async function encerrar() { segredos ||= await abrirSegredo(c.segredo); await pedir({ fim: 1 }); await desligar(); }
