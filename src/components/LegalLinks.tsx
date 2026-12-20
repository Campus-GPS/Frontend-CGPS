import type { MouseEvent, ReactNode } from 'react'
import '../styles/legal.css'

interface LegalLinkProps {
  to: '/privacy' | '/terms'
  onNavigate: (path: string) => void
  children: ReactNode
}

/** A link to the privacy policy or the terms, opened inside the app. */
export function LegalLink({ to, onNavigate, children }: LegalLinkProps) {
  function open(event: MouseEvent<HTMLAnchorElement>) {
    // Let ctrl/cmd-click open a new tab as usual
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    onNavigate(to)
    window.scrollTo(0, 0)
  }

  return (
    <a href={to} onClick={open}>
      {children}
    </a>
  )
}

/** Both links side by side, for page footers. */
export default function LegalLinks({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <span className="legal-links">
      <LegalLink to="/privacy" onNavigate={onNavigate}>
        Privacy Policy
      </LegalLink>
      <LegalLink to="/terms" onNavigate={onNavigate}>
        Terms and Conditions
      </LegalLink>
    </span>
  )
}
