import type { ReactNode } from 'react'
import type { UserView } from '../types/auth'
import AppLogo from './AppLogo'
import ThemeToggle from './ThemeToggle'

interface SiteHeaderProps {
  user: UserView | null
  onHome: () => void
  /** Links in the middle, hidden on phones. */
  nav: ReactNode
  /** Buttons on the right. */
  actions: ReactNode
}

export default function SiteHeader({ user, onHome, nav, actions }: SiteHeaderProps) {
  const name = user?.displayName || user?.email

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <button type="button" className="site-brand" onClick={onHome}>
          <AppLogo size={30} />
          Campus GPS
        </button>
        <nav className="site-nav">{nav}</nav>
        <div className="site-actions">
          {name && (
            <span className="site-user" title={user?.email}>
              {name}
            </span>
          )}
          <ThemeToggle />
          {actions}
        </div>
      </div>
    </header>
  )
}
