import { useInstallOptions, useInstallPrompt } from '../hooks/useInstallPrompt'
import type { InstallMode } from '../hooks/useInstallPrompt'
import AppLogo from './AppLogo'

/** A small card at the bottom of the home page that offers the app. It never blocks anything and is easy to close. */
export default function InstallPrompt() {
  const { mode, install, dismiss } = useInstallPrompt()
  if (!mode) return null

  return (
    <aside className="install-prompt" aria-label="Install the app">
      <AppLogo size={44} className="install-icon" />
      <div className="install-text">
        <strong>Get the Campus GPS app</strong>
        <InstallSteps mode={mode} />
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

/** A banner across the top of the home page that is always there, for people who closed the pop-up. */
export function InstallBanner() {
  const { mode, install } = useInstallOptions()
  if (!mode) return null

  return (
    <section className="install-banner" aria-labelledby="install-banner-title">
      <div className="install-banner-inner">
        <AppLogo size={40} className="install-icon" />
        <div className="install-text">
          <strong id="install-banner-title">
            {mode === 'installed' ? 'Campus GPS is installed' : 'Install the Campus GPS app to use it offline'}
          </strong>
          {mode === 'installed' ? (
            <p>Open it from your home screen or app list next time.</p>
          ) : (
            <InstallSteps mode={mode} />
          )}
        </div>
        {mode === 'button' && (
          <button type="button" className="btn btn-primary" onClick={() => void install()}>
            Install app
          </button>
        )}
      </div>
    </section>
  )
}

function InstallSteps({ mode }: { mode: Exclude<InstallMode, 'installed'> }) {
  const offline = 'It opens straight from your home screen and keeps your queue even without internet.'

  if (mode === 'ios') {
    return (
      <p>
        Tap <ShareIcon /> <strong>Share</strong>, then <strong>Add to Home Screen</strong>. {offline}
      </p>
    )
  }
  if (mode === 'manual') {
    return (
      <p>
        Open your browser menu <strong>⋮</strong>, then choose <strong>Install app</strong> or{' '}
        <strong>Add to Home screen</strong>. {offline}
      </p>
    )
  }
  return <p>Install it on your phone for quick access. {offline}</p>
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
