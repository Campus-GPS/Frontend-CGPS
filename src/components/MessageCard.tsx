import type { ReactNode } from 'react'
import '../styles/auth.css'

interface MessageCardProps {
  title: string
  children: ReactNode
  action?: { label: string; onClick: () => void }
}

/** A whole page with a single message, such as sign-in progress. */
export default function MessageCard({ title, children, action }: MessageCardProps) {
  return (
    <div className="auth-page">
      <main className="auth-card">
        <h1>{title}</h1>
        <p className="auth-card-text" role="status">
          {children}
        </p>
        {action && (
          <button type="button" className="btn btn-primary" onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </main>
    </div>
  )
}
