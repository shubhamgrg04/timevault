import { AnimatePresence } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import type { GroupWall, SealedSubmission } from '../../shared/api'
import { colorFor, SEAL_COLOR } from '../../shared/look'
import { Countdown, useNow } from '../components/Countdown'
import { Dialog } from '../components/Dialog'
import { EnvelopeCard } from '../components/EnvelopeCard'
import type { Arrival } from '../components/InviteDialog'
import { FinalCountdown } from '../components/FinalCountdown'
import { LeaveVault } from '../components/LeaveVault'
import { Loading } from '../components/Loading'
import { RevealRoom } from '../components/RevealRoom'
import { Seal } from '../components/Seal'
import { SealedNote } from '../components/SealedNote'
import { SealFlow } from '../components/SealFlow'
import { Button, ButtonLink, ErrorNote, Page, fitWords } from '../components/ui'
import { ApiFailure, getGroup } from '../lib/api'
import { dateAndTime } from '../lib/dates'
import { refreshMe } from '../lib/me'
import { NotFoundPage } from './NotFoundPage'

export function GroupWallPage() {
  const slug = useParams().slug!
  const { justCreated, calendar } = (useLocation().state as Arrival | null) ?? {}
  const [group, setGroup] = useState<GroupWall | null>(null)
  const [error, setError] = useState<ApiFailure | null>(null)
  const [sealing, setSealing] = useState(false)
  const [backdrop, setBackdrop] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sealed, setSealed] = useState<SealedSubmission | null>(null)
  const now = useNow(250)
  const navigate = useNavigate()

  const refresh = useCallback(async () => {
    try {
      setGroup(await getGroup(slug))
      setError(null)
    } catch (e) {
      setError(e as ApiFailure)
    }
  }, [slug])

  useEffect(() => {
    void refresh()
    // Friends seal while the tab is in the background; catch up when it returns.
    const onVisible = () => {
      if (!document.hidden) void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  if (error?.status === 404) return <NotFoundPage message="No vault lives at this link." />
  if (!group) {
    return (
      <Page>
        <title>Timevault</title>
        {error ? (
          <div className="space-y-5">
            <ErrorNote>{error.message}</ErrorNote>
            <Button onClick={() => void refresh()}>Try again</Button>
          </div>
        ) : (
          <Loading>One second</Loading>
        )}
      </Page>
    )
  }

  const { envelopes } = group
  const secondsLeft = Math.ceil((new Date(group.reveal_at).getTime() - now) / 1000)
  const open = secondsLeft > 0
  const mine = envelopes.find((e) => e.is_mine)

  const onSealed = async (result: SealedSubmission) => {
    setSealed(result)
    await refresh()
    setSealing(false)
  }

  const onLeft = () => {
    void refreshMe()
    navigate('/vault')
  }

  if (!open) return <RevealRoom group={group} onLeft={onLeft} onGone={refresh} />

  const tone = colorFor(group.slug)
  const note = 'mb-12 rounded-[2.25rem] px-6 py-7 sm:px-9'
  const noteColor = { background: `var(--color-${SEAL_COLOR[tone]})` }

  return (
    <Page
      tone={tone}
      aside={<ButtonLink to="/vault" variant="text">My Vaults</ButtonLink>}
      hero={
        <>
          <h1 style={fitWords(group.name)} className="pt-4 font-display text-[length:var(--fit)] leading-[0.9] break-words sm:pt-6 sm:text-8xl lg:text-9xl">{group.name}</h1>
          <div className="mt-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-8 sm:mt-14">
            <div>
              <Countdown to={group.reveal_at} />
              <p className="mt-4 font-semibold">Opens {dateAndTime(group.reveal_at)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {mine && <CopyInvite variant="primary" />}
              <Button variant={mine ? 'soft' : 'primary'} onClick={() => setSealing(true)}>
                {mine ? 'Add Another Person' : 'Add Yours'}
              </Button>
              {!mine && <CopyInvite />}
            </div>
          </div>
        </>
      }
    >
      <AnimatePresence>{secondsLeft <= 10 && <FinalCountdown seconds={secondsLeft} />}</AnimatePresence>
      <title>{`${group.name} · Timevault`}</title>
      {sealed ? (
        <div role="status" style={noteColor} className={note}>
          <p className="font-display text-4xl leading-none">Your envelope is in</p>
          <SealedNote emailSent={sealed.email_sent} />
        </div>
      ) : (
        justCreated && (
          <div style={noteColor} className={note}>
            <p className="font-display text-4xl leading-none">{mine ? 'Friends can join now' : 'Your vault is ready'}</p>
            <p className="mt-3 max-w-md text-lg leading-relaxed">
              {mine ? 'Send them the link so they can add theirs.' : 'Send your friends the link, and add yours whenever you like.'}
              {calendar === 'sent' && ' We emailed you a new calendar invite for the new date.'}
              {calendar === 'failed' && " Your calendar invite still has the old date, and we couldn't email a new one."}
            </p>
          </div>
        )
      )}

      {envelopes.length ? (
        <ul className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3" aria-label="Sealed envelopes">
          {envelopes.map((envelope, i) => (
            <EnvelopeCard
              key={envelope.id}
              envelope={envelope}
              revealAt={group.reveal_at}
              index={i}
              justSealed={envelope.id === sealed?.id}
            />
          ))}
        </ul>
      ) : (
        <div className="mx-auto flex max-w-sm flex-col items-center py-6 text-center">
          <Seal shape="star" color="butter" mood="peeking" className="w-28 rotate-6" />
          <p className="mt-6 font-display text-4xl leading-none">No envelopes yet</p>
          <p className="mt-3 text-lg">The first one could be yours.</p>
        </div>
      )}

      {mine && (
        <div className="mt-16 text-center">
          <LeaveVault envelope={mine} vault={group.name} others={envelopes.length - 1} onLeft={onLeft} />
        </div>
      )}

      {sealing && (
        <Dialog
          label="Add your manifestations"
          locked={busy}
          background={backdrop ?? undefined}
          onClose={() => setSealing(false)}
          className="h-dvh w-full overflow-y-auto sm:h-fit sm:max-h-[94dvh] sm:w-[34rem] sm:rounded-[2rem]"
        >
          <div className="px-5 pt-4 pb-10 sm:px-10">
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 className="truncate font-display text-2xl">{group.name}</h2>
              <Button variant="text" className="shrink-0" disabled={busy} onClick={() => setSealing(false)}>
                Close
              </Button>
            </div>
            <SealFlow
              groupSlug={group.slug}
              onSealed={(r) => void onSealed(r)}
              onBusyChange={setBusy}
              onCeremony={setBackdrop}
            />
          </div>
        </Dialog>
      )}
    </Page>
  )
}

function CopyInvite({ variant = 'white' }: { variant?: 'white' | 'primary' }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const link = window.location.origin + window.location.pathname

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setState('copied')
      setTimeout(() => setState('idle'), 2000)
    } catch {
      setState('manual')
    }
  }

  if (state === 'manual') {
    return (
      <input
        readOnly
        autoFocus
        value={link}
        aria-label="Invite link"
        onFocus={(e) => e.target.select()}
        className="h-14 w-full max-w-sm rounded-2xl border-3 border-ink bg-white px-4 font-semibold"
      />
    )
  }
  return (
    <Button variant={variant} onClick={() => void copy()}>
      <span aria-live="polite">{state === 'copied' ? 'Link Copied' : 'Copy Invite Link'}</span>
    </Button>
  )
}
