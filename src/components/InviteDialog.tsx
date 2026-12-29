import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import type { InvitedGroup } from '../../shared/api'
import { MAX_GROUP_NAME } from '../../shared/limits'
import { createGroup, inviteFriends } from '../lib/api'
import { currentManifestYear } from '../lib/dates'
import { Dialog } from './Dialog'
import { Button, ErrorNote, Field } from './ui'

/** Router state for the vault this leads to, so it can greet whoever just made it. */
export interface Arrival {
  justCreated?: boolean
  calendar?: InvitedGroup['calendar']
}

/** Names a vault friends can join: one you've already sealed in, or a new one when `sealed` is left out. */
export function InviteDialog({ sealed, onClose }: { sealed?: { id: string; reveal_at: string }; onClose: () => void }) {
  const navigate = useNavigate()
  // Solo dates are already in the offset-less form this kind of field takes.
  const opens = sealed?.reveal_at ?? `${currentManifestYear()}-12-31T20:00`
  const [name, setName] = useState('')
  const [reveal, setReveal] = useState(opens.slice(0, 16))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Give your vault a name.')
    const date = new Date(reveal)
    if (!(date.getTime() > Date.now())) return setError('Choose a reveal date in the future.')
    setBusy(true)
    setError(null)
    try {
      const at = date.toISOString()
      const group = sealed ? await inviteFriends(sealed.id, name.trim(), at) : { ...(await createGroup(name.trim(), at)), calendar: undefined }
      navigate(`/g/${group.slug}`, { state: { justCreated: true, calendar: group.calendar } satisfies Arrival })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Dialog
      label="Invite friends"
      locked={busy}
      onClose={onClose}
      background="var(--color-white)"
      className="w-[min(100vw-1.5rem,30rem)] overflow-y-auto rounded-[2.25rem]"
    >
      <form onSubmit={submit} noValidate className="space-y-5 px-5 pt-4 pb-8 text-left sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-4xl leading-none">Invite friends</h2>
          <Button variant="text" disabled={busy} onClick={onClose}>
            Close
          </Button>
        </div>
        {sealed && <p className="leading-relaxed">They'll see your name now, and what's inside only after you open it on reveal day.</p>}
        <Field
          label="Vault name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_GROUP_NAME}
          placeholder={`${opens.slice(0, 4)} Manifestations`}
        />
        <Field label="Reveal date" type="datetime-local" value={reveal} onChange={(e) => setReveal(e.target.value)} hint="In your local time." />
        {error && <ErrorNote>{error}</ErrorNote>}
        <Button type="submit" className="w-full" disabled={busy}>
          Get the Link
        </Button>
      </form>
    </Dialog>
  )
}
