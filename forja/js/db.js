/*
 * Armazenamento do Forja no IndexedDB do aparelho (banco "forja").
 * Não usa o localStorage: ele é dividido com os outros apps deste site.
 */
const NOME = 'forja';
const VERSAO = 2; // 2: entraram as áreas Rotina (r_) e Finanças (f_); as lojas do treino não mudaram

/** Lojas de cada área. Atenção: "rotinas" são os treinos salvos do Forja; a área Rotina usa r_. */
export const AREAS_DB = {
  treino: ['treinos', 'dias', 'rotinas', 'alimentos', 'analises', 'exercicios'],
  rotina: ['r_habitos', 'r_blocos', 'r_dias', 'r_sessoes', 'r_tarefas', 'r_revisoes'],
  financas: ['f_contas', 'f_lancs', 'f_fixos', 'f_metas', 'f_cats']
};
export const LOJAS = ['kv', ...Object.values(AREAS_DB).flat()];
/** A loja "kv" é de todas as áreas: o começo da chave diz de quem ela é. */
const areaDaChave = k => k.startsWith('r_') ? 'rotina' : k.startsWith('f_') ? 'financas' : k.startsWith('app_') ? 'app' : 'treino';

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
export const salvar = (loja, obj) => tx(loja, 'readwrite', s => s.put(obj));
export const salvarVarios = (loja, objs) => tx(loja, 'readwrite', s => { for (const o of objs) s.put(o); });
export const apagar = (loja, id) => tx(loja, 'readwrite', s => s.delete(id));
export const kvLer = chave => tx('kv', 'readonly', s => s.get(chave));
export const kvSalvar = (chave, valor) => tx('kv', 'readwrite', s => s.put(valor, chave));
export const kvApagar = chave => tx('kv', 'readwrite', s => s.delete(chave));

/** Tudo do banco, para o backup. */
export async function exportar() {
  const out = { app: 'forja', versao: VERSAO, exportadoEm: new Date().toISOString(), lojas: {} };
  const db = await abrir();
  for (const loja of LOJAS) {
    out.lojas[loja] = await new Promise((ok, falha) => {
      const t = db.transaction(loja, 'readonly'), s = t.objectStore(loja);
      if (loja !== 'kv') { const r = s.getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); return; }
      const res = {}, cur = s.openCursor();
      cur.onsuccess = () => { const c = cur.result; if (c) { res[c.key] = c.value; c.continue(); } else ok(res); };
      cur.onerror = () => falha(cur.error);
    });
  }
  return out;
}

/** Áreas que existem em um arquivo de backup (os antigos só têm o treino). */
export const areasDoBackup = dados => Object.keys(AREAS_DB).filter(a => AREAS_DB[a].some(l => Array.isArray(dados?.lojas?.[l])));

/** Limpa as lojas e as chaves das áreas dentro da transação e chama "depois" quando terminar. */
function limparAreas(t, areas, depois) {
  for (const a of areas) for (const l of AREAS_DB[a]) t.objectStore(l).clear();
  const kv = t.objectStore('kv'), r = kv.getAllKeys();
  r.onsuccess = () => { for (const k of r.result) if (areas.includes(areaDaChave(k))) kv.delete(k); depois?.(); };
}

/** Troca os dados das áreas que vieram no backup. As áreas que não estão no arquivo ficam como estão. */
export async function importar(dados) {
  const areas = areasDoBackup(dados);
  if (!dados || dados.app !== 'forja' || !areas.length) throw new Error('Este arquivo não é um backup do Forja.');
  const db = await abrir();
  await new Promise((ok, falha) => {
    const t = db.transaction(LOJAS, 'readwrite');
    limparAreas(t, areas, () => {
      for (const [k, v] of Object.entries(dados.lojas.kv || {})) if (areas.includes(areaDaChave(k))) t.objectStore('kv').put(v, k);
      for (const a of areas) for (const l of AREAS_DB[a]) for (const obj of dados.lojas[l] || []) if (obj && obj.id != null) t.objectStore(l).put(obj);
    });
    t.oncomplete = ok;
    t.onerror = t.onabort = () => falha(t.error);
  });
  return areas;
}

/** Apaga os dados das áreas escolhidas (sem argumento, apaga tudo). */
export async function apagarAreas(areas = Object.keys(AREAS_DB)) {
  const db = await abrir();
  await new Promise((ok, falha) => {
    const t = db.transaction(LOJAS, 'readwrite');
    limparAreas(t, areas);
    t.oncomplete = ok;
    t.onerror = t.onabort = () => falha(t.error);
  });
}
