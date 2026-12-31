/* Guarda as fotos no próprio celular (IndexedDB). O original fica inteiro, para dar para revelar de novo com outro filme. */
const NOME = 'mirante'; let bd = null;
function abrir() {
  return bd ||= new Promise((o, n) => {
    const r = indexedDB.open(NOME, 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('fotos', { keyPath: 'id' }); d.createObjectStore('originais'); d.createObjectStore('coisas'); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); bd = null; }; o(r.result); }; r.onerror = () => { bd = null; n(r.error); }; r.onblocked = () => n(new Error('banco ocupado'));
  });
}
const pede = r => new Promise((o, n) => { r.onsuccess = () => o(r.result); r.onerror = () => n(r.error); });
const fim = t => new Promise((o, n) => { t.oncomplete = () => o(); t.onerror = () => n(t.error); t.onabort = () => n(t.error || new Error('não coube')); });

/** Ficha leve (receita e miniatura) numa gaveta, arquivo pesado em outra: a lista do rolo abre rápido. */
export async function guardar(f, original) { const t = (await abrir()).transaction(['fotos', 'originais'], 'readwrite'); if (original) t.objectStore('originais').put(original, f.id); t.objectStore('fotos').put(f); await fim(t); return f; }
export async function listar() { return pede((await abrir()).transaction('fotos').objectStore('fotos').getAll()); }
export async function pegar(id) { return pede((await abrir()).transaction('fotos').objectStore('fotos').get(id)); }
export async function original(id) { return pede((await abrir()).transaction('originais').objectStore('originais').get(id)); }
export async function apagar(ids) { const t = (await abrir()).transaction(['fotos', 'originais'], 'readwrite'); for (const id of [].concat(ids)) { t.objectStore('fotos').delete(id); t.objectStore('originais').delete(id); } return fim(t); }
export async function coisa(k, v) { const d = await abrir(); if (v === undefined) return pede(d.transaction('coisas').objectStore('coisas').get(k)); const t = d.transaction('coisas', 'readwrite'); if (v === null) t.objectStore('coisas').delete(k); else t.objectStore('coisas').put(v, k); return fim(t); }
export async function espaco() { try { const e = await navigator.storage.estimate(); return { usado: e.usage || 0, total: e.quota || 0 }; } catch { return { usado: 0, total: 0 }; } }
export function firmar() { navigator.storage?.persist?.().catch(() => {}); }
