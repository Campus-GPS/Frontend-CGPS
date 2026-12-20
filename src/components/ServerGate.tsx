import type { ReactNode } from 'react'
import { useServerReady } from '../hooks/useServerReady'
import AppLogo from './AppLogo'
import '../styles/gate.css'

/**
 * Shows a loading screen until the server answers. Later checks only cover the app and never unmount it,
 * because the user may be in a queue that is being tracked.
 */
export default function ServerGate({ children }: { children: ReactNode }) {
  const { opened, screen, skip } = useServerReady()

  return (
    <>
      {opened && <div inert={screen !== 'hidden'}>{children}</div>}
      {(!opened || screen !== 'hidden') && (
        <div className="server-gate">
          {screen !== 'hidden' && (
            <div className="gate-content" role="status">
              <div className="gate-logo">
                <AppLogo size={72} />
                Campus GPS
              </div>
              <div className="gate-bar" aria-hidden="true" />
              <p>
                {screen === 'slow'
                  ? 'This is taking longer than usual. Still trying...'
                  : 'Getting Campus GPS ready...'}
              </p>
              {screen === 'slow' && (
                <button type="button" className="btn" onClick={skip}>
                  Continue anyway
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}
