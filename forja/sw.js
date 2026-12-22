/* Service worker do Forja: deixa o app funcionando offline.
   Só apaga caches que começam com "fj-" (os outros apps do site têm os seus).
   Troque VERSAO a cada publicação: é isso que faz o app instalado baixar os arquivos novos. */
const VERSAO = 'fj-2026-12-22';
const CACHE_IA = 'fj-ia-1.4.0'; // arquivos da IA (~30 MB): guardados na primeira vez que o corretor é usado
const ARQUIVOS = [
  './', 'index.html', 'css/areas.css', 'manifest.webmanifest', 'fontes/archivo-latin.woff2',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'icones/apple-touch-icon.png',
  'js/app.js', 'js/ui.js', 'js/db.js', 'js/estado.js', 'js/calc.js', 'js/exercicios.js', 'js/alimentos.js',
  'js/telas-treino.js', 'js/telas-dieta.js', 'js/telas-ia.js', 'js/ia.js',
  'js/rotina-estado.js', 'js/rotina-calc.js', 'js/telas-rotina.js', 'js/telas-habitos.js', 'js/telas-semana.js', 'js/telas-foco.js', 'js/telas-evolucao.js', 'js/agenda.js',
  'js/fin-estado.js', 'js/fin-calc.js', 'js/telas-financas.js', 'js/telas-fin-plano.js', 'js/graficos.js', 'js/dados.js', 'js/limpeza.js'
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

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url; // avisos da Rotina dizem qual tela abrir; o do descanso só volta ao app
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (!c) return self.clients.openWindow(url || './#/treino/ativo');
    if (url) c.postMessage({ ir: url.slice(url.indexOf('#')) });
    return c.focus();
  }));
});
