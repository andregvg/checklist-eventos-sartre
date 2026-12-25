// Busca sempre a versão mais nova; sem internet, usa a última cópia guardada.
const CACHE = 'checklist-eventos-sartre';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const mesmaOrigem = new URL(e.request.url).origin === location.origin;
  if (e.request.method !== 'GET' || !mesmaOrigem) return;
  e.respondWith(buscar(e.request));
});

async function buscar(pedido) {
  const cache = await caches.open(CACHE);
  try {
    const resposta = await fetch(pedido);
    if (resposta.ok) await cache.put(pedido, resposta.clone());
    return resposta;
  } catch {
    return await cache.match(pedido) ?? Response.error();
  }
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(abrirApp());
});

async function abrirApp() {
  const [janela] = await self.clients.matchAll({ type: 'window' });
  return janela ? janela.focus() : self.clients.openWindow('./#/avisos');
}
