/*
 * Armazenamento do Forja no IndexedDB do aparelho (banco "forja").
 * Não usa o localStorage: ele é dividido com os outros apps deste site.
 */
import { anotar, juntar, empacotar, horaDe, igual } from './fusao.js';

const NOME = 'forja';
export const VERSAO = 3; // 2: entraram as áreas Rotina (r_) e Finanças (f_); 3: entrou a s_meta, da sincronia. As lojas antigas não mudaram

/** Lojas de cada área. Atenção: "rotinas" são os treinos salvos do Forja; a área Rotina usa r_. */
export const AREAS_DB = {
  treino: ['treinos', 'dias', 'rotinas', 'alimentos', 'analises', 'exercicios'],
  rotina: ['r_habitos', 'r_blocos', 'r_dias', 'r_sessoes', 'r_tarefas', 'r_revisoes'],
  financas: ['f_contas', 'f_lancs', 'f_fixos', 'f_metas', 'f_cats']
};
export const LOJAS = ['kv', ...Object.values(AREAS_DB).flat()];
/** A loja "kv" é de todas as áreas: o começo da chave diz de quem ela é (app_ e s_ são do aparelho, não de uma área). */
const areaDaChave = k => k.startsWith('r_') ? 'rotina' : k.startsWith('f_') ? 'financas' : /^(app|s)_/.test(k) ? 'app' : 'treino';

let conexao = null;

function abrir() {
  if (conexao) return conexao;
  conexao = new Promise((ok, falha) => {
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const loja of LOJAS) {
        if (!db.objectStoreNames.contains(loja)) db.createObjectStore(loja, loja === 'kv' ? undefined : { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('s_meta')) db.createObjectStore('s_meta', { keyPath: 'k' }).createIndex('s', 's'); // fichas da sincronia (fusao.js)
    };
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => { db.close(); conexao = null; };
      ok(db);
    };
    r.onerror = () => { conexao = null; falha(r.error); };
    r.onblocked = () => { conexao = null; falha(new Error('Feche as outras abas do Forja e tente de novo.')); };
  });
  return conexao;
}

async function tx(loja, modo, fn) {
  const db = await abrir();
  return new Promise((ok, falha) => {
    const t = db.transaction(loja, modo);
    const req = fn(t.objectStore(loja));
    t.oncomplete = () => ok(req?.result);
    t.onerror = t.onabort = () => falha(t.error);
  });
}

export const todos = loja => tx(loja, 'readonly', s => s.getAll());
export const kvLer = chave => tx('kv', 'readonly', s => s.get(chave));

// ---------------- gravações ----------------
/** Chaves que não saem do aparelho: a área aberta, a própria sincronia e o que as notificações usam (menos as respostas). */
const DO_APARELHO = /^(app_|s_|r_msg(?!r$))/;
/** Dentro destas, só estes campos são de cada aparelho. */
const FORA = { r_cfg: ['/avisos', '/telaLigada', '/som', '/msg/on', '/msg/push', '/msg/visto'], perfil: ['/notif', '/telaLigada', '/precisao', '/voz', '/respiracao'], f_cfg: ['/oculto'] };
/** Contador e treino em andamento andam inteiros: metade de um com metade do outro não faz sentido. */
const INTEIROS = new Set(['r_foco', 'ativo']);
/** Como um registro sincroniza. null: não sincroniza. */
export const regra = (loja, id) => loja !== 'kv' ? {} : DO_APARELHO.test(id) ? null : { atomico: INTEIROS.has(id), fora: FORA[id] };

/** Ligada pela sincronia: { vaga, agora, aoGravar }. Sem ela, gravar é só gravar. */
let sinc = null;
export const vigiar = v => { sinc = v; };
/** Conta às outras janelas do app neste aparelho o que foi gravado (com a sincronia ligada, quem conta é ela). */
let aviso = null;
export const contarPara = fn => { aviso = fn; };
/** Quantas gravações já houve. Quem relê o banco confere se alguma entrou no meio. */
export let gravacoes = 0;
/** Registros que acabaram de mudar por causa de outro aparelho e que as telas ainda têm na versão antiga: chave → essa versão. */
const emTroca = new Map();
export const trocaFeita = () => emTroca.clear();

export async function transacao(lojas, modo, fn) {
  const db = await abrir();
  return new Promise((ok, falha) => {
    const t = db.transaction(lojas, modo), r = fn(t);
    t.oncomplete = () => ok(r);
    t.onerror = t.onabort = () => falha(t.error);
  });
}

/**
 * Grava uma lista de mudanças [{ loja, k, v }]; v undefined apaga. Com a sincronia ligada, a mesma transação anota o que mudou:
 * nunca fica uma coisa sem a outra. leve: mudança automática, que perde para qualquer toque feito depois da versão atual.
 */
async function gravar(ops, { leve = false } = {}) {
  if (!ops.length) return;
  gravacoes++;
  const anota = o => sinc && regra(o.loja, o.k), vaga = sinc?.vaga, hora = leve ? vaga : horaDe(sinc?.agora() ?? 0, vaga);
  const poe = (s, o, v) => { if (v === undefined) s.delete(o.k); else if (o.loja === 'kv') s.put(v, o.k); else s.put(v); };
  let mudou = false;
  await transacao([...new Set(ops.map(o => o.loja)), ...(ops.some(anota) ? ['s_meta'] : [])], 'readwrite', t => {
    for (const o of ops) {
      const s = t.objectStore(o.loja), op = anota(o);
      if (!op) { poe(s, o, o.v); continue; }
      const k = `${o.loja}|${o.k}`, meta = t.objectStore('s_meta'), ra = s.get(o.k), rm = meta.get(k);
      rm.onsuccess = () => {
        const r = anotar(k, ra.result, rm.result, o.v, hora, op, emTroca.has(k) ? emTroca.get(k) : ra.result);
        poe(s, o, r ? r.valor : o.v);
        if (r) { meta.put(r.ficha); mudou = true; }
      };
    }
  });
  if (mudou) sinc?.aoGravar?.();
  if (!sinc && aviso) { const l = ops.filter(o => regra(o.loja, o.k)).map(o => `${o.loja}|${o.k}`); if (l.length) aviso(l); }
}

export const salvar = (loja, obj) => gravar([{ loja, k: obj.id, v: obj }]);
export const salvarVarios = (loja, objs) => gravar(objs.map(v => ({ loja, k: v.id, v })));
export const apagar = (loja, id) => gravar([{ loja, k: id }]);
export const kvSalvar = (k, v, op) => gravar([{ loja: 'kv', k, v }], op);
export const kvApagar = k => gravar([{ loja: 'kv', k }]);
/** Tira uma chave só deste aparelho e devolve o que havia nela, sem deixar espaço para outra gravação no meio. */
export const kvTirar = async k => (await transacao('kv', 'readwrite', t => { const s = t.objectStore('kv'), r = s.get(k); r.onsuccess = () => s.delete(k); return r; })).result;

// ---------------- sincronia: o que sai e o que entra ----------------
const partes = k => { const i = k.indexOf('|'); return [k.slice(0, i), k.slice(i + 1)]; };
/** Anda pelas fichas (todas ou só as com mudança para enviar) com o registro de cada uma. fim: depois da última. */
function cadaFicha(t, so, fn, fim = () => {}) {
  const meta = t.objectStore('s_meta'), r = so ? meta.index('s').getAll() : meta.getAll();
  r.onsuccess = () => {
    let falta = r.result.length;
    if (!falta) fim();
    for (const m of r.result) { const [loja, id] = partes(m.k), q = t.objectStore(loja).get(id); q.onsuccess = () => { fn(m, q.result, regra(loja, id) || {}, meta); if (!--falta) fim(); }; }
  };
}
/** O que mudou aqui desde o último pacote fechado. */
export const pendencias = () => transacao([...LOJAS, 's_meta'], 'readonly', t => { const out = {}; cadaFicha(t, true, (m, v, op) => { out[m.k] = empacotar(m, v, op); }); return out; });
/**
 * Fecha pacotes com o que falta enviar: tira as marcas e põe o conteúdo na fila (s_fila), tudo na mesma transação.
 * tudo: a foto inteira deste aparelho, que substitui a fila. teto: letras por pacote.
 */
export const fecharPacote = (nome, tudo = false, teto = 9e5) => transacao([...LOJAS, 's_meta'], 'readwrite', t => {
  const novos = [], kv = t.objectStore('kv');
  let lote = [], tam = 0;
  const vira = () => { if (lote.length) novos.push({ nome: nome + novos.length, txt: `{${lote.join()}}` }); lote = []; tam = 0; };
  cadaFicha(t, !tudo, (m, v, op, meta) => {
    const p = `${JSON.stringify(m.k)}:${JSON.stringify(empacotar(m, v, op, tudo))}`;
    if (tam + p.length > teto) vira();
    lote.push(p); tam += p.length;
    if (m.q) { delete m.q; delete m.s; meta.put(m); }
  }, () => { vira(); if (tudo) kv.put(novos, 's_fila'); else { const r = kv.get('s_fila'); r.onsuccess = () => kv.put([...(r.result || []), ...novos], 's_fila'); } });
});
/** Quantos registros existem aqui para sincronizar. */
export const contar = async () => { const r = await transacao(LOJAS, 'readonly', t => LOJAS.map(l => t.objectStore(l).getAllKeys())); return LOJAS.reduce((a, l, i) => a + r[i].result.filter(k => regra(l, String(k))).length, 0); };
/** Primeira vez: dá ficha a tudo que já existe aqui. ms: 0, 1 ou 2, quem vence quando dois aparelhos já tinham coisas diferentes. */
export async function marcarTudo(ms) {
  for (const loja of LOJAS) await transacao([loja, 's_meta'], 'readwrite', t => {
    const s = t.objectStore(loja), meta = t.objectStore('s_meta'), r = s.getAllKeys();
    r.onsuccess = () => { for (const id of r.result) if (regra(loja, String(id))) { const k = `${loja}|${id}`, m = meta.getKey(k); m.onsuccess = () => { if (!m.result) meta.put({ k, b: horaDe(ms, sinc.vaga), q: 1, s: 1 }); }; } };
  });
}
/** Depois de entrar em uma sala: do que já existia aqui, só precisa sair o que os outros não têm. */
export const soONovo = ms => transacao('s_meta', 'readwrite', t => {
  const h = horaDe(ms, sinc.vaga), meta = t.objectStore('s_meta'), r = meta.index('s').getAll();
  r.onsuccess = () => { for (const m of r.result) {
    if (m.b === h && !m.p && !m.x) continue; // só existe aqui: vai inteiro
    const q = m.b === h ? 1 : Object.fromEntries(Object.entries(m.p || {}).filter(([, t1]) => t1 === h).map(([p]) => [p, 1]));
    delete m.q; delete m.s;
    if (q === 1 || Object.keys(q).length) { m.q = q; m.s = 1; }
    meta.put(m);
  } };
});
export const esquecerFichas = () => transacao(['s_meta', 'kv'], 'readwrite', t => { t.objectStore('s_meta').clear(); for (const k of ['s_sala', 's_visto', 's_fila', 's_saida']) t.objectStore('kv').delete(k); });

/** Junta pacotes de outros aparelhos, em lotes pequenos para a tela não engasgar. Devolve as chaves que mudaram aqui. */
export async function juntarPacotes(pacotes) {
  const por = new Map(), mudou = new Set(); // o mesmo registro pode vir em vários pacotes: junta todos em uma leitura só
  for (const p of pacotes) for (const [k, x] of Object.entries(p)) if (LOJAS.includes(partes(k)[0]) && regra(...partes(k))) { if (por.has(k)) por.get(k).push(x); else por.set(k, [x]); }
  const lista = [...por];
  for (let i = 0; i < lista.length; i += 80) {
    await transacao([...LOJAS, 's_meta'], 'readwrite', t => {
      const meta = t.objectStore('s_meta');
      for (const [k, xs] of lista.slice(i, i + 80)) {
        const [loja, id] = partes(k), s = t.objectStore(loja), ra = s.get(id), rm = meta.get(k);
        rm.onsuccess = () => {
          let v = ra.result, m = rm.result, novo = false;
          for (const x of xs) { const r = juntar(k, v, m, x, regra(loja, id)); if (r) { v = r.valor; m = r.ficha; novo = true; } }
          if (!novo) return;
          meta.put(m);
          if (v === undefined) s.delete(id); else if (loja === 'kv') s.put(v, id); else { v.id = id; s.put(v); }
          if (!igual(ra.result, v)) { if (!emTroca.has(k)) emTroca.set(k, ra.result); mudou.add(k); }
        };
      }
    });
    if (i + 80 < lista.length) await new Promise(ok => setTimeout(ok));
  }
  return [...mudou];
}

/** Tudo do banco, para o backup. */
export async function exportar() {
  const out = { app: 'forja', versao: VERSAO, exportadoEm: new Date().toISOString(), lojas: {} };
  const db = await abrir();
  for (const loja of LOJAS) {
    out.lojas[loja] = await new Promise((ok, falha) => {
      const t = db.transaction(loja, 'readonly'), s = t.objectStore(loja);
      if (loja !== 'kv') { const r = s.getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); return; }
      const res = {}, cur = s.openCursor();
      cur.onsuccess = () => { const c = cur.result; if (c) { if (!c.key.startsWith('s_')) res[c.key] = c.value; c.continue(); } else ok(res); }; // o segredo da sincronia não vai no backup
      cur.onerror = () => falha(cur.error);
    });
  }
  return out;
}

/** Áreas que existem em um arquivo de backup (os antigos só têm o treino). */
export const areasDoBackup = dados => Object.keys(AREAS_DB).filter(a => AREAS_DB[a].some(l => Array.isArray(dados?.lojas?.[l])));

/** Tudo que existe hoje nas áreas, como gravações que apagam. */
async function limpeza(areas) {
  const lojas = ['kv', ...areas.flatMap(a => AREAS_DB[a])], chaves = await transacao(lojas, 'readonly', t => lojas.map(l => t.objectStore(l).getAllKeys()));
  return lojas.flatMap((loja, i) => chaves[i].result.filter(k => loja !== 'kv' || areas.includes(areaDaChave(k))).map(k => ({ loja, k })));
}

/** Troca os dados das áreas que vieram no backup. As áreas que não estão no arquivo ficam como estão. */
export async function importar(dados) {
  const areas = areasDoBackup(dados);
  if (!dados || dados.app !== 'forja' || !areas.length) throw new Error('Este arquivo não é um backup do Forja.');
  const ops = new Map((await limpeza(areas)).map(o => [`${o.loja}|${o.k}`, o])), poe = (loja, k, v) => ops.set(`${loja}|${k}`, { loja, k, v });
  for (const [k, v] of Object.entries(dados.lojas.kv || {})) if (areas.includes(areaDaChave(k))) poe('kv', k, v);
  for (const a of areas) for (const l of AREAS_DB[a]) for (const obj of dados.lojas[l] || []) if (obj && obj.id != null) poe(l, obj.id, obj);
  await gravar([...ops.values()]);
  return areas;
}

/** Apaga os dados das áreas escolhidas (sem argumento, apaga tudo). */
export async function apagarAreas(areas = Object.keys(AREAS_DB)) { await gravar(await limpeza(areas)); }
