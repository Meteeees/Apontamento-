/* Service worker do Forja: deixa o app funcionando offline.
   Só apaga caches que começam com "fj-" (os outros apps do site têm os seus).
   Troque VERSAO a cada publicação: é isso que faz o app instalado baixar os arquivos novos. */
const VERSAO = 'fj-2026-12-22b';
importScripts('js/mensagens.js?v=' + VERSAO); // as frases e a escolha de qual mostrar (FORJA_MSG)
const CACHE_IA = 'fj-ia-1.4.0'; // arquivos da IA (~30 MB): guardados na primeira vez que o corretor é usado
const ARQUIVOS = [
  './', 'index.html', 'css/areas.css', 'css/voz.css', 'manifest.webmanifest', 'fontes/archivo-latin.woff2',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'icones/apple-touch-icon.png',
  'js/app.js', 'js/ui.js', 'js/db.js', 'js/estado.js', 'js/calc.js', 'js/exercicios.js', 'js/alimentos.js',
  'js/telas-treino.js', 'js/telas-dieta.js', 'js/telas-ia.js', 'js/ia.js',
  'js/rotina-estado.js', 'js/rotina-calc.js', 'js/telas-rotina.js', 'js/telas-habitos.js', 'js/telas-semana.js', 'js/telas-foco.js', 'js/telas-evolucao.js', 'js/agenda.js',
  'js/mensagens.js', 'js/fusao.js', 'js/servico.js', 'js/sincronia.js', 'js/telas-sincronia.js', 'js/avisos.js', 'js/telas-mensagens.js', 'icones/aviso-96.png',
  'js/voz.js', 'js/voz-acoes.js', 'js/telas-voz.js', 'js/foco.js',
  'js/fin-estado.js', 'js/fin-calc.js', 'js/fin-lancar.js', 'js/telas-financas.js', 'js/telas-fin-plano.js', 'js/graficos.js', 'js/dados.js', 'js/limpeza.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('fj-') && k !== VERSAO && k !== CACHE_IA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const url = new URL(r.url);
  if (url.pathname.startsWith(new URL('ia/', self.registration.scope).pathname)) {
    e.respondWith(caches.open(CACHE_IA).then(async c => {
      const salvo = await c.match(r, { ignoreSearch: true });
      if (salvo) return salvo;
      const resp = await fetch(r);
      if (resp.ok) await c.put(r, resp.clone());
      return resp;
    }));
    return;
  }
  const chave = r.mode === 'navigate' ? './' : r;
  e.respondWith(caches.open(VERSAO).then(async c => {
    // cada versão sai inteira do seu cache: assim o app nunca abre com arquivos de duas versões misturados
    const salvo = await c.match(chave, { ignoreSearch: true });
    if (salvo) return salvo;
    const resp = await fetch(r);
    if (resp.ok && resp.type === 'basic') e.waitUntil(c.put(chave, resp.clone()));
    return resp;
  }));
});

// ---------------- mensagens e lembretes com o app fechado ----------------
/** Abre o banco do app sem criar nada: se ele ainda não existe, desiste. */
function banco() {
  return new Promise((ok, falha) => {
    const r = indexedDB.open('forja');
    r.onupgradeneeded = () => r.transaction.abort();
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
    r.onerror = () => falha(r.error);
  });
}
const pedido = r => new Promise((ok, falha) => { r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
async function comKv(fn) {
  const db = await banco();
  try { const t = db.transaction('kv', 'readwrite'), fim = new Promise((ok, falha) => { t.oncomplete = ok; t.onerror = t.onabort = () => falha(t.error); }); await fn(t.objectStore('kv')); await fim; } finally { db.close(); }
}

/** Escolhe e mostra o aviso deste minuto. O empurrão do servidor vem vazio: o texto nasce aqui, com os dados do aparelho. */
async function tocar(solto) {
  const a = new Date(), hoje = `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, '0')}-${String(a.getDate()).padStart(2, '0')}`, e = { hoje, min: a.getHours() * 60 + a.getMinutes(), solto };
  try {
    const db = await banco();
    try {
      const t = db.transaction(['kv', 'r_dias']), kv = t.objectStore('kv');
      const [cfg, agenda, ctx, foco, vistas, ultima, dia] = await Promise.all([...['r_cfg', 'r_msg', 'r_msgc', 'r_foco', 'r_msgv', 'r_msgu'].map(k => pedido(kv.get(k))), pedido(t.objectStore('r_dias').get(hoje))]);
      Object.assign(e, { cfg, agenda, ctx, foco, vistas, ultima, dia });
    } finally { db.close(); }
  } catch (x) { /* sem os dados, sai uma frase geral */ }
  // o aviso solto não vem em cima de outro nem quando as mensagens estão desligadas
  if (solto && (!e.cfg?.msg?.on || Date.now() - (e.ultima?.em || 0) < 3 * 36e5)) return;
  const n = FORJA_MSG.notificacao(e);
  if (!n) return;
  await self.registration.showNotification(n.titulo, FORJA_MSG.opcoes(n));
  const em = Date.now();
  await comKv(async kv => {
    kv.put([...(e.vistas || []).filter(x => x !== n.id), n.id].slice(-400), 'r_msgv');
    kv.put({ id: n.id, g: n.g || '', tipo: n.tipo, titulo: n.titulo, corpo: n.corpo, bloco: n.bloco || null, cat: n.cat || null, tq: n.tq, em }, 'r_msgu');
  }).catch(() => {});
}
self.addEventListener('push', e => e.waitUntil(tocar(false)));
self.addEventListener('periodicsync', e => { if (e.tag === 'forja-msg') e.waitUntil(tocar(true)); });

// a internet voltou com o app fechado: manda o que o js/sincronia.js deixou pronto (já cifrado)
self.addEventListener('sync', e => { if (e.tag === 'forja-sinc') e.waitUntil(mandarSaida()); });
async function mandarSaida() {
  let s = null;
  await comKv(async kv => { s = await pedido(kv.get('s_saida')); });
  if (!s) return;
  const r = await fetch(s.url, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: s.corpo });
  if (r.status === 429 || r.status >= 500) throw new Error(r.status); // o navegador tenta de novo mais tarde
  await comKv(async kv => { if ((await pedido(kv.get('s_saida')))?.corpo === s.corpo) kv.delete('s_saida'); });
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {}, a = e.action, r = a === 'sim' ? 1 : a === 'nao' ? 0 : null;
  const guarda = r == null ? null : comKv(async kv => { kv.put([...(await pedido(kv.get('r_msgn')) || []), { t: Date.now(), r, m: d.id || '' }], 'r_msgn'); }).catch(() => {});
  if (a === 'sim') { e.waitUntil(guarda); return; } // respondeu sem abrir o app: menos tela, mais caminho
  const url = a === 'nao' ? './#/rotina/msg?r=0' : a === 'foco' ? `./#/rotina/foco?ja=1${d.bloco ? `&b=${encodeURIComponent(d.bloco)}` : ''}` : a === 'treino' ? './#/hoje' : d.url; // avisos dizem qual tela abrir; o do descanso só volta ao app
  e.waitUntil(Promise.all([guarda, self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (!c) return self.clients.openWindow(url || './#/treino/ativo');
    if (url) c.postMessage({ ir: url.slice(url.indexOf('#')) });
    return c.focus();
  })]));
});
