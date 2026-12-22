/* Service worker do Opa Forja: abre sem internet (ouvir precisa dela; escrever, não). Guarda a própria cópia dos módulos do Forja.
   Só apaga caches que começam com "opa-". Troque VERSAO junto com a do ../forja/sw.js, a cada publicação. */
const VERSAO = 'opa-2026-12-22b', F = '../forja/';
const ARQUIVOS = [
  './', 'index.html', 'opa.js', 'manifest.webmanifest', 'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png',
  F + 'css/voz.css', F + 'fontes/archivo-latin.woff2',
  ...['telas-voz', 'voz-acoes', 'voz', 'foco', 'fin-lancar', 'db', 'fusao', 'estado', 'calc', 'exercicios', 'alimentos', 'rotina-estado', 'rotina-calc', 'fin-estado', 'fin-calc', 'sincronia', 'servico', 'avisos', 'mensagens', 'ui'].map(m => `${F}js/${m}.js`)
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('opa-') && k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // cada versão sai inteira do seu cache: assim nunca abre com arquivos de duas versões misturados
  e.respondWith(caches.open(VERSAO).then(async c => await c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true }) || fetch(r)));
});
