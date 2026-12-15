import { useState } from 'react'
import type { FormEvent } from 'react'
import { changeDisplayName } from '../services/authService'
import type { UserView } from '../types/auth'

/** The backend's limit. */
const MAX_LENGTH = 255

interface DisplayNameProps {
  user: UserView
  onChange: (user: UserView) => void
}

/** "Signed in as ...", which turns into a form to change the name. */
export default function DisplayName({ user, onChange }: DisplayNameProps) {
  const [draft, setDraft] = useState<string | null>(null) // null: not editing
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [edited, setEdited] = useState(false) // hands the focus back when the form closes

  function close() {
    setDraft(null)
    setError(null)
    setEdited(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft === null || saving) return
    const name = draft.trim()
    if (!name) return setError('Enter a name')
    if (name === user.displayName) return close()

    setError(null)
    setSaving(true)
    try {
      onChange(await changeDisplayName(name))
      close()
    } catch {
      setError('Could not save your name. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (draft === null) {
    return (
      <p className="display-name">
        Signed in as <strong>{user.displayName || user.email}</strong>{' '}
        <button
          type="button"
          className="link-btn"
          autoFocus={edited}
          onClick={() => setDraft(user.displayName)}
        >
          Change name
        </button>
      </p>
    )
  }

  return (
    <form className="display-name-form" onSubmit={handleSubmit} noValidate>
      <label className="field-label" htmlFor="display-name">
        Your name
      </label>
      <div className="display-name-row">
        <input
          id="display-name"
          className="control"
          autoComplete="name"
          autoFocus
          maxLength={MAX_LENGTH}
          value={draft}
          readOnly={saving}
          aria-invalid={error !== null}
          aria-describedby={error ? 'display-name-error' : undefined}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !saving) close()
          }}
        />
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button type="button" className="btn" onClick={close} disabled={saving}>
          Cancel
        </button>
      </div>
      {error && (
        <p id="display-name-error" className="message message-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
