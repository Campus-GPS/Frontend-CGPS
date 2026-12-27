import { registerSW } from 'virtual:pwa-register'

// How often an open tab or installed app asks for a new version. iOS rarely checks by itself, so an installed
// app could keep showing an old build for weeks.
const CHECK_EVERY_MS = 60 * 60 * 1000

/**
 * Registers the service worker and reloads the page once a new version has taken over, so returning visitors
 * see the latest build instead of the copy their phone saved on an earlier visit.
 */
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const check = () => {
      if (navigator.onLine) void registration.update()
    }
    setInterval(check, CHECK_EVERY_MS)
    // Opening the app again from the home screen counts as a visit, so check then too
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check()
    })
  },
})
