import { useState } from 'react'
import { BACKDROP, lookFor } from '../../shared/look'
import { leaveVault } from '../lib/api'
import { plural } from '../lib/dates'
import { Dialog } from './Dialog'
import { SealedEnvelope } from './SealedEnvelope'
import { Button, ErrorNote } from './ui'

/** The way out of a vault, with one chance to think again. */
export function LeaveVault({
  envelope,
  vault,
  others,
  onLeft,
}: {
  envelope: { id: string; look: string | null; image_count: number }
  /** Its name, or null for a vault that's only yours. */
  vault: string | null
  others: number
  onLeft: () => void
}) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const look = lookFor(envelope.id, envelope.look)
  const action = vault ? 'Leave Vault' : 'Delete Vault'

  const leave = async () => {
    setBusy(true)
    setError(null)
    try {
      await leaveVault(envelope.id)
      onLeft()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant="text" onClick={() => setAsking(true)}>
        {action}
      </Button>
      {asking && (
        <Dialog
          label={action}
          locked={busy}
          onClose={() => setAsking(false)}
          background={`var(--color-${BACKDROP[look.color]})`}
          className="w-[min(100vw-1.5rem,28rem)] overflow-x-hidden overflow-y-auto rounded-[2.25rem]"
        >
          <div className="flex flex-col items-center px-6 py-9 text-center sm:px-10">
            <SealedEnvelope look={look} mood="shocked" className="w-32 -rotate-3 sm:w-44" />
            <h2 className="mt-6 max-w-full font-display text-3xl leading-none wrap-anywhere sm:text-4xl">{vault ? `Leave ${vault}?` : 'Delete this vault?'}</h2>
            <p className="mt-4 leading-relaxed text-balance">
              Your envelope and the {plural(envelope.image_count, 'manifestation')} inside will be gone for good.
              {vault && !others && " You're the only one in here, so the vault and its link go too."}
            </p>
            {error && (
              <div className="mt-5">
                <ErrorNote>{error}</ErrorNote>
              </div>
            )}
            <div className="mt-7 flex w-full flex-col gap-3">
              <Button variant="white" disabled={busy} onClick={() => setAsking(false)}>
                {vault ? 'Stay' : 'Keep It'}
              </Button>
              <Button disabled={busy} onClick={() => void leave()}>
                {busy ? 'Deleting' : vault ? 'Delete and Leave' : 'Delete for Good'}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}
