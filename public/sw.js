// Shows an alert when a friend suggests something. It keeps no copies of the app.
self.addEventListener('push', (e) => {
  e.waitUntil(self.registration.showNotification('A friend picked something for you', { body: 'Open WatchLater to see it.', tag: 'suggestion', icon: './icon-512.png' }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const app = open.find((c) => c.url.startsWith(self.registration.scope))
    return app ? app.focus() : self.clients.openWindow(self.registration.scope)
  })())
})
