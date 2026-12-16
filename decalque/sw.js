/*
 * Deixa o Decalque abrir sem internet: guarda os arquivos do app no aparelho e,
 * com internet, busca a versão nova em segundo plano (vale na abertura seguinte).
 * Ao mudar qualquer arquivo do app, aumente VERSAO.
 * As imagens escolhidas não passam por aqui: ficam só no aparelho (IndexedDB).
 * Os caches deste app começam com "dq-"; os de outros apps do mesmo site não são tocados.
 */
const VERSAO = 'dq-2026-12-16a';
const ARQUIVOS = [
  './', 'manifest.webmanifest', 'fontes/rubik-latin.woff2', 'icones/icone.svg',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'icones/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('dq-') && k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;
  const pagina = req.mode === 'navigate';
  e.respondWith(caches.open(VERSAO).then(async cache => {
    const chave = pagina ? './' : req;
    const guardado = await cache.match(chave, { ignoreSearch: true });
    const rede = fetch(req).then(r => {
      if (r && r.ok && r.type === 'basic') cache.put(chave, r.clone());
      return r;
    });
    if (guardado) { e.waitUntil(rede.catch(() => {})); return guardado; }
    return rede.catch(() => pagina ? cache.match('./') : Response.error());
  }));
});
