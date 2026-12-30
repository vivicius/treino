// Abre sem internet: tenta a rede primeiro e, se não der, usa a última cópia. Dados do GitHub e do TickTick nunca passam por aqui.
const CAIXA = 'treino-3';
const ARQS = ['./', 'estilo.css', 'app.js', 'nucleo.js', 'ganho.js', 'semente.js', 'nuvem.js', 'guarda.js', 'ticktick.js', 'desenhos.js', 'telas/hoje.js', 'telas/exercicio.js', 'telas/comida.js', 'telas/historico.js', 'telas/descansos.js', 'telas/corpo.js', 'telas/dicas.js', 'telas/ajustes.js', 'fontes/archivo-narrow.woff2', 'fontes/caveat.woff2', 'icones/icone.svg', 'icones/icone-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CAIXA).then(c => c.addAll(ARQS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('treino-') && n !== CAIXA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CAIXA), chave = e.request.mode === 'navigate' ? './' : e.request;
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) c.put(chave, r.clone()); return r; } catch (erro) { const g = await c.match(chave, { ignoreSearch: true }); if (g) return g; throw erro; }
  })());
});
