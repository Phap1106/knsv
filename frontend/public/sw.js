// PactVault Smart Web Push Service Worker (W3C VAPID)
self.addEventListener('push', function (event) {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch (e) {
    payload = { title: 'Thông báo từ PactVault', body: event.data.text() };
  }

  const cat = payload.category || '';
  const iconPath =
    cat === 'PAYMENT_UNLOCKED' ||
    cat === 'PREVIEW_ACCEPTED' ||
    cat === 'CONTRACT_APPROVED'
      ? '/icon_bot/laugh-emoji-svgrepo-com.svg'
      : cat === 'REVISION_REQUESTED'
      ? '/icon_bot/sad-emoji-svgrepo-com.svg'
      : '/icon_bot/smiling-emoji-svgrepo-com.svg';

  const title = payload.title || 'Thông báo mới từ PactVault';
  const options = {
    body: payload.body || 'Có cập nhật tiến độ mới trong dự án của bạn.',
    icon: iconPath,
    badge: '/icon.svg',
    tag: payload.roomCode ? 'pactvault-room-' + payload.roomCode : 'pactvault-bot',
    renotify: true,
    data: {
      url: payload.url || '/',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (windowClients) {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    }),
  );
});
