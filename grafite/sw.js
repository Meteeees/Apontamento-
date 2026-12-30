// Guarda o app para abrir sem internet. Mude VERSAO a cada publicação.
const VERSAO='gf-1',ARQ=['index.html','estilo.css','app.js','avalia.js','boneco.js','conteudo.js','dados.js','folha.js','jogos.js','lapis.js','letras.js','mao.js','modelo.js','preve.js','som.js','telas.js','treino.js','manifest.webmanifest','icone.svg','icone-192.png','fontes/barlow-400.woff2','fontes/barlow-600.woff2','fontes/barlow-700.woff2','fontes/goldman-700.woff2','licencas.txt'];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSAO).then(c=>c.addAll(ARQ.map(a=>new Request(a,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(L=>Promise.all(L.filter(k=>k.startsWith('gf-')&&k!==VERSAO).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const pag=e.request.mode==='navigate';e.respondWith(caches.open(VERSAO).then(c=>c.match(pag?'index.html':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
