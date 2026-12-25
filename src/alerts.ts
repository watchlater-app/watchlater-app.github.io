import { supabase } from './supabase'

/** iPhones and iPads only offer this once the app is on the Home Screen. */
export const canAlert = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const current = async () => (canAlert ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : undefined)

export const alertsAreOn = async () => !!(await current()) && Notification.permission === 'granted'

/** Tells our side where this device is, and the keys only it can open an alert with. */
const save = (device: PushSubscription) => {
  const { p256dh, auth } = device.toJSON().keys ?? {}
  return supabase.rpc('alerts_on', { device: device.endpoint, p256dh, auth })
}

/** Returns a problem to show, or nothing if alerts are on. */
export async function turnOnAlerts(): Promise<string | undefined> {
  // This must be the first thing after the press, or some browsers won't ask.
  if (await Notification.requestPermission() !== 'granted') return "Alerts are blocked for WatchLater. You can allow them in your browser's settings."
  const failed = "Alerts couldn't be turned on. Check your internet and try again."
  try {
    const { data, error } = await supabase.functions.invoke<{ key: string }>('alerts', { method: 'GET' })
    if (error || !data) return failed
    await navigator.serviceWorker.register('./sw.js')
    const { pushManager } = await navigator.serviceWorker.ready
    const device = await pushManager.getSubscription() ?? await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: data.key })
    const saved = await save(device)
    if (saved.error) await device.unsubscribe()
    else {
      // Shows at once that it works here, and what to look for.
      const here = await navigator.serviceWorker.ready
      await here.showNotification('Alerts are on', { body: "You'll see one like this when a friend suggests something or adds you.", tag: 'alerts are on', icon: './icon-512.png' }).catch(() => {})
      return
    }
  } catch {
    // Some browsers have the feature but refuse to use it.
  }
  return failed
}

/** Every visit, in case our side forgot this device. */
export async function keepAlerts() {
  const device = await current()
  if (device && Notification.permission === 'granted') await save(device)
}

/** Also used when someone logs out, so their alerts don't reach the next person on this device. */
export async function turnOffAlerts() {
  const device = await current().catch(() => undefined)
  if (!device) return
  await device.unsubscribe()
  await supabase.rpc('alerts_off', { device: device.endpoint })
}

/** Nobody waits for this. If it fails, the suggestion is still on their Home. */
export const alertFriend = (friend: string, title: string) => { supabase.functions.invoke('alerts', { body: { friend, title } }).catch(() => {}) }
export const alertRequest = (code: string) => { supabase.functions.invoke('alerts', { body: { request: code } }).catch(() => {}) }
