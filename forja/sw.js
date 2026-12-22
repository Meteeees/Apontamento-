/* Service worker do Forja: deixa o app funcionando offline.
   Só apaga caches que começam com "fj-" (os outros apps do site têm os seus). */
const VERSAO = 'fj-2026-12-17b';
const CACHE_IA = 'fj-ia-1.4.0'; // arquivos da IA (~30 MB): guardados na primeira vez que o corretor é usado
const ARQUIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'fontes/archivo-latin.woff2',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'icones/apple-touch-icon.png',
  'js/app.js', 'js/ui.js', 'js/db.js', 'js/estado.js', 'js/calc.js', 'js/exercicios.js', 'js/alimentos.js',
  'js/telas-treino.js', 'js/telas-dieta.js', 'js/telas-ia.js', 'js/ia.js'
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
    const salvo = await c.match(chave, { ignoreSearch: true });
    const rede = fetch(r).then(resp => {
      if (resp.ok && resp.type === 'basic') c.put(chave, resp.clone());
      return resp;
    });
    if (salvo) { e.waitUntil(rede.catch(() => {})); return salvo; }
    return rede;
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    return c ? c.focus() : self.clients.openWindow('./#/treino/ativo');
  }));
});
