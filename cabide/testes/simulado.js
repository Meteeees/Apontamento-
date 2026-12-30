// Imita, só nos testes, o que o Claude oferece à página: banco, fotos, usuário e perguntas.
window.criarSimulado = (inicial = {}) => {
  const docs = new Map(Object.entries(inicial)), ouvintes = [], log = window.__log = { gravou: [], pediu: [], subiu: 0 };
  const snapDoc = (p, d) => ({ id: p.split('/').pop(), exists: !!d, data: () => d && Object.freeze(structuredClone(d)), metadata: { fromCache: false, hasPendingWrites: false } });
  const col = c => { const l = [...docs].filter(([p]) => p.startsWith(c + '/') && !p.slice(c.length + 1).includes('/')).map(([p, d]) => snapDoc(p, d)); return { docs: l, size: l.length, empty: !l.length, metadata: { fromCache: false } }; };
  const avisa = () => setTimeout(() => ouvintes.forEach(f => f()), 5);
  const db = {
    doc: p => { if (p.split('/').length % 2) throw new TypeError('doc ' + p); return { set: async d => { log.gravou.push(p); docs.set(p, JSON.parse(JSON.stringify(d))); avisa(); }, delete: async () => { log.gravou.push('-' + p); docs.delete(p); avisa(); }, onSnapshot: f => { const g = () => f(snapDoc(p, docs.get(p))); ouvintes.push(g); setTimeout(g, 20); } }; },
    collection: c => { if (c.split('/').length % 2 === 0) throw new TypeError('col ' + c); return { onSnapshot: f => { const g = () => f(col(c)); ouvintes.push(g); setTimeout(g, 20); } }; },
  };
  const blobs = window.__blobs = {};
  const sample = async () => ({ text: '', truncated: false });
  sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 5, maxInputBytes: 2e7, mediaTypes: ['image/jpeg'] }, webSearch: { maxSearches: 5 } });
  sample.json = async (texto, o) => { log.pediu.push({ texto, imagens: o?.images?.length || 0, bytes: o?.images?.[0]?.size, web: !!o?.webSearch }); const r = window.__respostas.shift(); if (r?.code) throw r; return r; };
  const cap = { db, sample, user: { id: async () => 'u_teste' }, assets: { upload: async b => { const id = 'foto' + (++log.subiu); blobs[id] = b; return { id, url: '/_blob/' + id }; }, delete: async id => { delete blobs[id]; } } };
  window.__docs = docs; window.claude = { use: async n => cap[n] || null };
};
