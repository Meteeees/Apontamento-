/* Service worker do Mirante: faz o app abrir sem internet e recebe fotos compartilhadas de outros apps.
   Só mexe em caches que começam com "mr-" (os outros apps do site têm os seus).
   Troque VERSAO a cada publicação: é isso que faz o app instalado baixar os arquivos novos. */
const VERSAO = 'mr-2027-01-01b';
const CACHE_IA = 'mr-ia-1.4.0'; // modelos (~52 MB): guardados na primeira vez que a câmera liga
const ARQUIVOS = [
  './', 'index.html', 'css/mirante.css', 'manifest.webmanifest', 'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png', 'icones/apple-touch-icon.png',
  'fontes/barlow-400.woff2', 'fontes/barlow-600.woff2', 'fontes/barlow-700.woff2', 'fontes/goldman-700.woff2',
  'js/app.js', 'js/banco.js', 'js/camera.js', 'js/captura.js', 'js/cena.js', 'js/empilhar.js', 'js/enquadre.js', 'js/filmes.js', 'js/fotografo.js', 'js/guia.js', 'js/ideias.js', 'js/laboratorio.js', 'js/leitura.js', 'js/limpar.js', 'js/mira.js', 'js/moldura.js', 'js/objetos.js', 'js/olho.js', 'js/olho-worker.js', 'js/pasta.js', 'js/pref.js', 'js/receitas.js', 'js/revelar.js', 'js/sensores.js', 'js/tela-ajustes.js', 'js/tela-cinquenta.js', 'js/tela-foto.js', 'js/tela-rolo.js', 'js/ui.js', 'js/visor.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mr-') && k !== VERSAO && k !== CACHE_IA).map(k => caches.delete(k)))).then(() => caches.open(CACHE_IA)).then(c => c.delete('ia/fundo.tflite')).then(() => self.clients.claim())); // fundo.tflite: modelo antigo, trocado por pessoa.tflite
});

self.addEventListener('fetch', e => {
  const r = e.request, base = self.registration.scope; if (!r.url.startsWith(base)) return;
  const caminho = new URL(r.url).pathname.slice(new URL(base).pathname.length);
  if (r.method === 'POST' && caminho === 'receber') { e.respondWith(receber(r)); return; }
  if (r.method !== 'GET') return;
  if (caminho.startsWith('ia/')) {
    e.respondWith(caches.open(CACHE_IA).then(async c => { const s = await c.match(r, { ignoreSearch: true }); if (s) return s; const n = await fetch(r); if (n.ok) e.waitUntil(c.put(r, n.clone()).catch(() => {})); return n; })); return;
  }
  const chave = r.mode === 'navigate' ? './' : r; // cada versão sai inteira do seu cache: nunca mistura arquivos de duas versões
  e.respondWith(caches.open(VERSAO).then(async c => { const s = await c.match(chave, { ignoreSearch: true }); if (s) return s; const n = await fetch(r); if (n.ok && n.type === 'basic') e.waitUntil(c.put(chave, n.clone())); return n; }));
});

/** Foto compartilhada da Galeria ou da câmera da Samsung: guarda no banco do app e abre. */
async function receber(r) {
  try {
    const l = (await r.formData()).getAll('fotos').filter(f => f && f.size);
    await new Promise((o, n) => {
      const q = indexedDB.open('mirante', 1); q.onupgradeneeded = () => { const d = q.result; d.createObjectStore('fotos', { keyPath: 'id' }); d.createObjectStore('originais'); d.createObjectStore('coisas'); };
      q.onerror = () => n(q.error); q.onsuccess = () => { const d = q.result, t = d.transaction('coisas', 'readwrite'); t.objectStore('coisas').put(l, 'recebidas'); t.oncomplete = () => { d.close(); o(); }; t.onerror = () => { d.close(); n(t.error); }; };
    });
    return Response.redirect('./?recebida=1', 303);
  } catch { return Response.redirect('./', 303); }
}
