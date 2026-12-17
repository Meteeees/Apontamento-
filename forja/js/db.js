/*
 * Armazenamento do Forja no IndexedDB do aparelho (banco "forja").
 * Não usa o localStorage: ele é dividido com os outros apps deste site.
 */
const NOME = 'forja';
const VERSAO = 1;
export const LOJAS = ['kv', 'treinos', 'dias', 'rotinas', 'alimentos', 'analises', 'exercicios'];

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
    r.onblocked = () => falha(new Error('Feche as outras abas do Forja e tente de novo.'));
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
export const apagar = (loja, id) => tx(loja, 'readwrite', s => s.delete(id));
export const kvLer = chave => tx('kv', 'readonly', s => s.get(chave));
export const kvSalvar = (chave, valor) => tx('kv', 'readwrite', s => s.put(valor, chave));
export const kvApagar = chave => tx('kv', 'readwrite', s => s.delete(chave));

/** Tudo do banco, para o backup. */
export async function exportar() {
  const out = { app: 'forja', versao: 1, exportadoEm: new Date().toISOString(), lojas: {} };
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

/** Substitui todos os dados pelos do backup. */
export async function importar(dados) {
  if (!dados || dados.app !== 'forja' || !dados.lojas) throw new Error('Este arquivo não é um backup do Forja.');
  const db = await abrir();
  await new Promise((ok, falha) => {
    const t = db.transaction(LOJAS, 'readwrite');
    for (const loja of LOJAS) {
      const s = t.objectStore(loja);
      s.clear();
      const v = dados.lojas[loja];
      if (!v) continue;
      if (loja === 'kv') for (const [k, val] of Object.entries(v)) s.put(val, k);
      else for (const obj of v) if (obj && obj.id != null) s.put(obj);
    }
    t.oncomplete = ok;
    t.onerror = t.onabort = () => falha(t.error);
  });
}

export async function apagarTudo() {
  const db = await abrir();
  await new Promise((ok, falha) => {
    const t = db.transaction(LOJAS, 'readwrite');
    for (const loja of LOJAS) t.objectStore(loja).clear();
    t.oncomplete = ok;
    t.onerror = t.onabort = () => falha(t.error);
  });
}
