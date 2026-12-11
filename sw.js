/* Service worker for deadline reminders: it only brings the app forward when a notification is clicked.
 * No caching and no push: the app has no server, so notifications are sent by an open tab (js/reminders.js). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const id = event.notification.data && event.notification.data.id;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = all.find(c => new URL(c.url).pathname.startsWith(new URL(self.registration.scope).pathname));
    if (app) { await app.focus(); app.postMessage({ type: 'open-deadline', id }); return; }
    await self.clients.openWindow(self.registration.scope + (id ? '?deadline=' + encodeURIComponent(id) : '') + '#calendar');
  })());
});
