// Shows an alert when a friend suggests something. It keeps no copies of the app.
const pages = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => all.filter((c) => c.url.startsWith(self.registration.scope)))

self.addEventListener('push', (e) => {
  let x = {}
  try { x = e.data?.json() ?? {} } catch { /* Shows the general words below. */ }
  const known = x.who && x.title
  const say = known ? [`${x.who} suggested ${x.title}`, 'Open it to see why.']
    : x.who ? [`${x.who} wants to be your friend`, 'Accept, and you can suggest things to each other.']
    : ['A friend picked something for you', 'Open WatchLater to see it.']
  e.waitUntil(Promise.all([
    self.registration.showNotification(say[0], {
      body: say[1],
      // The same thing twice shows once, but still makes itself heard.
      tag: x.id ?? `from ${x.who}`,
      renotify: true,
      icon: './icon-512.png',
      ...(/^\/[\w-]+\.jpg$/.test(x.scene ?? '') && { image: `https://image.tmdb.org/t/p/w780${x.scene}` }),
      data: known ? `#/title/${x.id}` : x.who ? '#/notifications' : '#/',
    }),
    // If the app is open somewhere, it shows the suggestion straight away.
    pages().then((all) => all.forEach((c) => c.postMessage({ news: true }))),
  ]))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const page = /^#\/(title\/(movie|tv)-\d+|notifications)?$/.test(e.notification.data ?? '') ? e.notification.data : '#/'
  e.waitUntil(pages().then(([app]) => {
    if (!app) return self.clients.openWindow(self.registration.scope + page)
    app.postMessage({ open: page })
    return app.focus()
  }))
})
