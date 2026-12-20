import { useInstallPrompt } from '../hooks/useInstallPrompt'

/** A small card at the bottom of the home page that offers the app. It never blocks anything and is easy to close. */
export default function InstallPrompt() {
  const { mode, install, dismiss } = useInstallPrompt()
  if (!mode) return null

  return (
    <aside className="install-prompt" aria-label="Install the app">
      <img className="install-icon" src="/pwa-192x192.png" alt="" width="44" height="44" />
      <div className="install-text">
        <strong>Get the Campus GPS app</strong>
        {mode === 'button' ? (
          <p>Install it on your phone for quick access. It keeps your queue even without internet.</p>
        ) : (
          <p>
            Tap <ShareIcon /> <strong>Share</strong>, then <strong>Add to Home Screen</strong>. It keeps your queue
            even without internet.
          </p>
        )}
        <div className="install-actions">
          {mode === 'button' && (
            <button type="button" className="btn btn-primary" onClick={install}>
              Install
            </button>
          )}
          <button type="button" className="btn" onClick={dismiss}>
            Not now
          </button>
        </div>
      </div>
      <button type="button" className="install-close" onClick={dismiss} aria-label="Close">
        ×
      </button>
    </aside>
  )
}

/** The iOS share symbol, so people know which button to look for. */
function ShareIcon() {
  return (
    <svg className="install-share" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
