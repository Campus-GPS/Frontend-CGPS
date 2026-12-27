import type { ReactNode } from 'react'
import type { UserView } from '../../types/auth'
import LegalLinks from '../LegalLinks'
import SiteHeader from '../SiteHeader'
import '../../styles/home.css'
import '../../styles/admin.css'
import '../../styles/predictions.css'

const PAGES = [
  { path: '/admin', name: 'Dashboard' },
  { path: '/admin/logs', name: 'Passenger logs' },
  { path: '/admin/settings', name: 'Settings' },
] as const

export interface AdminPageProps {
  onNavigate: (path: string) => void
  user: UserView | null
}

interface AdminLayoutProps extends AdminPageProps {
  current: (typeof PAGES)[number]['path']
  intro: string
  error?: string | null
  notice?: string | null
  children: ReactNode
}

/** The frame of every admin page, with the way to the other ones. */
export default function AdminLayout({ onNavigate, user, current, intro, error, notice, children }: AdminLayoutProps) {
  return (
    <div className="page">
      <SiteHeader
        user={user}
        onHome={() => onNavigate('/home')}
        nav={null}
        actions={
          <button type="button" className="btn" onClick={() => onNavigate('/home')}>
            Back to home
          </button>
        }
      />

      <main className="page-main">
        <nav className="filter-chips admin-nav" aria-label="Admin pages">
          {PAGES.map(({ path, name }) => (
            <button
              key={path}
              type="button"
              className={`btn filter-chip ${path === current ? 'active' : ''}`}
              aria-current={path === current ? 'page' : undefined}
              onClick={() => onNavigate(path)}
            >
              {name}
            </button>
          ))}
        </nav>

        <div className="page-intro">
          <h1>{PAGES.find(({ path }) => path === current)?.name}</h1>
          <p>{intro}</p>
        </div>

        {error && (
          <div className="message message-error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="message" role="status">
            {notice}
          </div>
        )}

        {children}
      </main>

      <footer className="page-footer">
        <span>Campus GPS admin</span>
        <LegalLinks onNavigate={onNavigate} />
      </footer>
    </div>
  )
}
