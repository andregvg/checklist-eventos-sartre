// Guarda só as telas do app. Os dados da equipe (api/) nunca ficam gravados no celular.
const CACHE = 'checklist-eventos-sartre-online';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== 'GET' || origin !== location.origin || pathname.includes('/api/')) return;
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

self.addEventListener('push', e => {
  const { titulo, corpo } = e.data.json();
  e.waitUntil(self.registration.showNotification(titulo, { body: corpo, icon: 'icones/icone-192.png' }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(abrirApp());
});

async function abrirApp() {
  const [janela] = await self.clients.matchAll({ type: 'window' });
  if (!janela) return self.clients.openWindow('./#/avisos');
  await janela.focus();
  return janela.navigate('./#/avisos');
}
