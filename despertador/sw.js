/* Service worker do Despertador de Flexões: deixa o app funcionando offline.
   Só apaga caches que começam com "dp-" (os outros apps do site têm os seus).
   A IA vem de ../forja/ia/: se o Forja já a guardou, usa a cópia dele; senão guarda em dp-ia. */
const VERSAO = 'dp-2026-12-17a';
const CACHE_IA = 'dp-ia-1.4.0';
const ARQUIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'js/app.js', 'js/som.js', 'js/pose.js',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'icones/apple-touch-icon.png'
];
const IA = new URL('../forja/ia/', self.registration.scope).pathname;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('dp-') && k !== VERSAO && k !== CACHE_IA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (url.origin === location.origin && url.pathname.startsWith(IA)) {
    e.respondWith((async () => {
      const salvo = await caches.match(r, { ignoreSearch: true }); // qualquer cache do site, inclusive o do Forja
      if (salvo) return salvo;
      const resp = await fetch(r);
      if (resp.ok) await (await caches.open(CACHE_IA)).put(r, resp.clone());
      return resp;
    })());
    return;
  }
  if (!r.url.startsWith(self.registration.scope)) return;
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
    return c ? c.focus() : self.clients.openWindow('./');
  }));
});
