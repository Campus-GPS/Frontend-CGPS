/**
 * Catches the browser's "this site can be installed" event as early as possible. Chrome fires it once, often
 * before the home page is on screen, so it is kept here until the install pop-up asks for it.
 */

/** Chrome's event; not in TypeScript's DOM types yet. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault() // the pop-up offers it instead of the browser's own bar
  deferred = event as BeforeInstallPromptEvent
  notify()
})

window.addEventListener('appinstalled', () => {
  installed = true
  deferred = null
  notify()
})

export function getInstallEvent(): BeforeInstallPromptEvent | null {
  return deferred
}

export function wasInstalled(): boolean {
  return installed
}

/** The event can only be used once, so it is forgotten after the prompt. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred
  if (!event) return false
  deferred = null
  await event.prompt()
  const { outcome } = await event.userChoice
  notify()
  return outcome === 'accepted'
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
