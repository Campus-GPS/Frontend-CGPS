import { useEffect, useState } from 'react'
import AppLogo from '../components/AppLogo'
import { LegalLink } from '../components/LegalLinks'
import ThemeToggle from '../components/ThemeToggle'
import { getGoogleAuthUrl } from '../services/authService'
import '../styles/auth.css'

interface AuthPageProps {
  onNavigate: (path: string) => void
}

function GoogleIcon() {
  return (
    <svg className="google-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.87c2.26-2.09 3.675-5.17 3.675-9.15z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.05c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.25v3.15C3.25 21.36 7.35 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.24A7.18 7.18 0 0 1 4.9 12c0-.78.13-1.54.37-2.24V6.61H1.25A11.967 11.967 0 0 0 0 12c0 1.92.45 3.74 1.25 5.39l4.02-3.15z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.25 2.64 1.25 6.61l4.02 3.15c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  )
}

export default function AuthPage({ onNavigate }: AuthPageProps) {
  // The backend comes back here with ?error=... when Google sign-in did not work
  const [signInFailed] = useState(() =>
    new URLSearchParams(window.location.search).has('error'),
  )

  // ── Location permission state ──────────────────────────────
  const [locationStatus, setLocationStatus] = useState<'prompt' | 'granted' | 'denied'>('prompt')
  const [showLocationAlert, setShowLocationAlert] = useState(true)

  // Check location permission on every mount (every login/register visit)
  useEffect(() => {
    if (navigator.permissions) {
      navigator.permissions.query({ name: 'geolocation' }).then((result) => {
        if (result.state === 'granted') {
          setLocationStatus('granted')
          setShowLocationAlert(false)
        } else if (result.state === 'denied') {
          setLocationStatus('denied')
        } else {
          setLocationStatus('prompt')
        }
        result.onchange = () => {
          const granted = result.state === 'granted'
          setLocationStatus(granted ? 'granted' : result.state === 'denied' ? 'denied' : 'prompt')
          if (granted) setShowLocationAlert(false)
        }
      }).catch(() => {
        setLocationStatus('prompt')
      })
    }
  }, [])

  function requestLocation() {
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationStatus('granted')
        setShowLocationAlert(false)
      },
      () => {
        setLocationStatus('denied')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="auth-page">
      {showLocationAlert && locationStatus !== 'granted' && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-alert-title"
          onClick={() => setShowLocationAlert(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 id="location-alert-title">Allow location sharing</h2>
            <p className="modal-text">
              Sharing your location helps improve the accuracy of campus bus queue
              tracking and wait time estimates.
            </p>

            {locationStatus === 'denied' && (
              <p className="message message-error">
                Location access is currently blocked in your browser settings. You
                can enable it there or continue without sharing.
              </p>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn"
                onClick={() => setShowLocationAlert(false)}
              >
                {locationStatus === 'denied' ? 'Continue anyway' : 'Not now'}
              </button>
              {locationStatus !== 'denied' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={requestLocation}
                >
                  Allow location
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ThemeToggle />

      <main className="auth-card">
        <AppLogo size={64} className="auth-logo" />
        <h1>Campus GPS</h1>
        <p className="auth-card-text">
          See how long the wait is at each campus bus stop before you head there.
        </p>

        {signInFailed && (
          <p className="message message-error" role="alert">
            Google sign-in failed. Please try again.
          </p>
        )}

        <button
          type="button"
          className="btn"
          onClick={() => {
            window.location.href = getGoogleAuthUrl()
          }}
        >
          <GoogleIcon /> Continue with Google
        </button>
        <button type="button" className="btn" onClick={() => onNavigate('/home')}>
          Continue as guest
        </button>

        <p className="auth-legal">
          By continuing, you agree to our{' '}
          <LegalLink to="/terms" onNavigate={onNavigate}>
            Terms and Conditions
          </LegalLink>{' '}
          and{' '}
          <LegalLink to="/privacy" onNavigate={onNavigate}>
            Privacy Policy
          </LegalLink>
          .
        </p>
      </main>
    </div>
  )
}
