/*
 * Deixa o app abrir sem internet. Guarda os arquivos do app no aparelho e,
 * quando há internet, busca a versão nova em segundo plano (vale na próxima abertura).
 * Ao mudar qualquer arquivo do app, aumente VERSAO.
 * As justificativas não passam por aqui: ficam no armazenamento do navegador.
 */
const VERSAO = 'jd-2026-12-14a';
const ARQUIVOS = [
  './', 'index.html', 'app.js', 'exportar.js', 'modelo-xlsx.js', 'funcionarios.js',
  'manifest.webmanifest', 'fontes/archivo-latin.woff2',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'icones/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('jd-') && k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(async cache => {
    const chave = req.mode === 'navigate' ? 'index.html' : req;
    const guardado = await cache.match(chave, { ignoreSearch: req.mode === 'navigate' });
    const rede = fetch(req).then(r => {
      if (r && r.ok && r.type === 'basic') cache.put(chave, r.clone());
      return r;
    });
    if (guardado) { e.waitUntil(rede.catch(() => {})); return guardado; }
    return rede.catch(() => cache.match('index.html'));
  }));
});
