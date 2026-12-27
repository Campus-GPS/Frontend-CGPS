import { useEffect, useState } from 'react'
import { getCampusWelcome } from '../services/authService'
import type { UserView } from '../services/authService'
import AccuracyNote from '../components/AccuracyNote'
import DisplayName from '../components/DisplayName'
import InstallPrompt, { InstallBanner } from '../components/InstallPrompt'
import LegalLinks from '../components/LegalLinks'
import QueuePanel from '../components/QueuePanel'
import SiteHeader from '../components/SiteHeader'
import StopCard from '../components/StopCard'
import { useForecasts } from '../hooks/useForecasts'
import { usePublicAccuracy } from '../hooks/usePublicAccuracy'
import type { QueueController } from '../hooks/useQueue'
import { ALL_BUS_STOPS, BUS_STOP_LABELS } from '../types/busStops'
import type { BusStop } from '../types/busStops'
import '../styles/home.css'
import '../styles/predictions.css'

interface HomePageProps {
  onNavigate: (path: string) => void
  user: UserView | null
  queue: QueueController
  onSignOut: () => void
  onUserChange: (user: UserView) => void
}

export default function HomePage({
  onNavigate,
  user: currentUser,
  queue,
  onSignOut,
  onUserChange,
}: HomePageProps) {
  const [welcomeText, setWelcomeText] = useState('Welcome to Campus GPS!')
  const [activeLocation, setActiveLocation] = useState<BusStop | 'all'>('all')
  const [routesMenuOpen, setRoutesMenuOpen] = useState(false)
  const [selectedStop, setSelectedStop] = useState<BusStop>(ALL_BUS_STOPS[0])
  const forecasts = useForecasts(currentUser?.id)
  const accuracy = usePublicAccuracy()

  // The backend greets people by name, so ask again when it changes
  const displayName = currentUser?.displayName
  useEffect(() => {
    let active = true
    void getCampusWelcome().then((text) => {
      if (active) setWelcomeText(text)
    })
    return () => {
      active = false
    }
  }, [displayName])

  const visibleStops = ALL_BUS_STOPS.filter(
    (stop) => activeLocation === 'all' || stop === activeLocation,
  )
  const waitingAt = queue.view.kind === 'waiting' ? queue.view.record.location : null
  // Once in a queue, the user's own wait matters more than the predictions
  const queueFirst = queue.view.kind === 'waiting' || queue.view.kind === 'closed'

  function pickStop(stop: BusStop) {
    setSelectedStop(stop)
    document.getElementById('my-queue')?.scrollIntoView({ behavior: 'smooth' })
  }

  function selectLocationFromHeader(loc: BusStop | 'all') {
    setActiveLocation(loc)
    setRoutesMenuOpen(false)
    document.getElementById('live-queues')?.scrollIntoView({ behavior: 'smooth' })
  }

  const queuePanel = currentUser && (
    <QueuePanel
      queue={queue}
      forecasts={forecasts}
      selectedStop={selectedStop}
      onSelectStop={setSelectedStop}
    />
  )

  return (
    <div className="page">
      <SiteHeader
        user={currentUser}
        onHome={() => onNavigate('/home')}
        nav={
          <>
            <button
              type="button"
              className="nav-link"
              onClick={() => selectLocationFromHeader('all')}
            >
              Live queues
            </button>

            <div className="nav-dropdown">
              <button
                type="button"
                className="nav-link"
                onClick={() => setRoutesMenuOpen((prev) => !prev)}
                aria-expanded={routesMenuOpen}
              >
                Bus stops ▾
              </button>
              {routesMenuOpen && (
                <div className="nav-dropdown-menu">
                  <button
                    type="button"
                    className={`nav-dropdown-item ${activeLocation === 'all' ? 'active' : ''}`}
                    onClick={() => selectLocationFromHeader('all')}
                  >
                    All campus stops
                  </button>
                  {ALL_BUS_STOPS.map((stop) => (
                    <button
                      type="button"
                      key={stop}
                      className={`nav-dropdown-item ${activeLocation === stop ? 'active' : ''}`}
                      onClick={() => selectLocationFromHeader(stop)}
                    >
                      {BUS_STOP_LABELS[stop]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        }
        actions={
          <>
            {currentUser?.role === 'ADMIN' && (
              <button type="button" className="btn" onClick={() => onNavigate('/admin')}>
                Admin
              </button>
            )}
            {currentUser ? (
              <button type="button" className="btn" onClick={onSignOut}>
                Sign out
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('/login')}
              >
                Sign in
              </button>
            )}
          </>
        }
      />

      <InstallBanner />

      <main className="page-main">
        <div className="page-intro">
          <h1>{welcomeText}</h1>
          <p>See how busy each bus stop is and how long the wait should be, before you head there.</p>
          {currentUser && <DisplayName user={currentUser} onChange={onUserChange} />}
        </div>

        {queueFirst && queuePanel}

        {/* SECTION HEADER & LOCATION FILTERS */}
        <div id="live-queues" className="section-header">
          <h2 className="section-title">
            Predicted waits now
          </h2>

          <div className="filter-chips">
            <button
              className={`btn filter-chip ${activeLocation === 'all' ? 'active' : ''}`}
              onClick={() => setActiveLocation('all')}
            >
              All campus stops
            </button>
            {ALL_BUS_STOPS.map((stop) => (
              <button
                key={stop}
                className={`btn filter-chip ${activeLocation === stop ? 'active' : ''}`}
                onClick={() => setActiveLocation(stop)}
              >
                {BUS_STOP_LABELS[stop]}
              </button>
            ))}
          </div>
        </div>

        {/* STOP CARDS */}
        <div className="queues-grid">
          {visibleStops.map((stop) => (
            <StopCard
              key={stop}
              stop={stop}
              forecasts={forecasts}
              accuracy={accuracy?.stops?.find(({ location }) => location === stop)}
              joined={waitingAt === stop}
              onPick={
                currentUser && queue.view.kind === 'form' ? () => pickStop(stop) : undefined
              }
            />
          ))}
        </div>

        {accuracy && <AccuracyNote accuracy={accuracy} />}

        {!queueFirst && queuePanel}

        {!currentUser && (
          <section className="panel queue-waiting">
            <div>
              <h2 className="section-title">Waiting at a stop? Add your queue</h2>
              <p className="hint">
                Anyone can see the predicted waits. Sign in to share your wait and how busy the
                stop is, so the predictions get better for everyone.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('/login')}
            >
              Sign in
            </button>
          </section>
        )}

      </main>

      <footer className="page-footer">
        <span>Campus GPS: live bus stop queues and wait times</span>
        <LegalLinks onNavigate={onNavigate} />
      </footer>
      <InstallPrompt />
    </div>
  )
}
