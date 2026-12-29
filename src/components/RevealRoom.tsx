import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Group, GroupReveal, RequestStatus, RevealEnvelope } from '../../shared/api'
import { BACKDROP, colorFor, lookFor } from '../../shared/look'
import { ApiFailure, askToOpen, getReveal } from '../lib/api'
import { centerOf, popper, rain } from '../lib/confetti'
import { longDate, plural, yearOf } from '../lib/dates'
import { buzz, STACK_SPRING, tiltFor } from '../lib/motion'
import { canOpen, isJudged, bestYear, tally, VERDICT_LABEL, VERDICTS } from '../lib/verdicts'
import { CodeDialog } from './CodeDialog'
import { EnvelopeViewer } from './EnvelopeViewer'
import { OpenedEnvelope } from './OpenedEnvelope'
import { OpeningCeremony } from './OpeningCeremony'
import { LeaveVault } from './LeaveVault'
import { Loading } from './Loading'
import { Seal } from './Seal'
import { SignIn } from './SignIn'
import { SealedEnvelope } from './SealedEnvelope'
import { Button, ButtonLink, ErrorNote, Page, fitWords } from './ui'
import { VERDICT_COLOR, VerdictIcon } from './VerdictStamp'

const FAST_MS = 3000
const SLOW_MS = 12000
/** With no changes for this long, the party has wound down and polling eases off. */
const QUIET_AFTER_MS = 2 * 60 * 1000

/** Polls while the tab is visible. Resolves changes by comparing payloads minus signed URLs. */
function useReveal(slug: string, onGone: () => void) {
  const [reveal, setReveal] = useState<GroupReveal | null>(null)
  const [error, setError] = useState<string | null>(null)
  const refresh = useRef(() => {})

  useEffect(() => {
    let live = true
    let timer = 0
    let last = ''
    let changedAt = Date.now()
    let run = 0
    const poll = async () => {
      clearTimeout(timer)
      const mine = ++run
      if (!document.hidden) {
        try {
          const next = await getReveal(slug)
          if (!live || mine !== run) return
          const shape = JSON.stringify(next, (key, value) => (key === 'view_url' ? !!value : value))
          if (shape !== last) {
            last = shape
            changedAt = Date.now()
          }
          setReveal(next)
          setError(null)
        } catch (e) {
          if (!live || mine !== run) return
          // The last person left and took the vault with them.
          if (e instanceof ApiFailure && e.status === 404) return onGone()
          setError((e as Error).message)
        }
      }
      timer = window.setTimeout(poll, Date.now() - changedAt > QUIET_AFTER_MS ? SLOW_MS : FAST_MS)
    }
    refresh.current = () => {
      changedAt = Date.now()
      void poll()
    }
    const onVisible = () => !document.hidden && refresh.current()
    document.addEventListener('visibilitychange', onVisible)
    void poll()
    return () => {
      live = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [slug, onGone])

  return { reveal, error, refresh: useCallback(() => refresh.current(), []) }
}

export function RevealRoom({ group, onLeft, onGone }: { group: Group; onLeft: () => void; onGone: () => void }) {
  const { reveal, error, refresh } = useReveal(group.slug, onGone)
  const [opening, setOpening] = useState<{ id: string; resume: boolean } | null>(null)
  const [codeFor, setCodeFor] = useState<string | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [news, setNews] = useState<string | null>(null)
  const openAtArrival = useRef<Set<string> | null>(null)
  const announced = useRef(new Set<string>())
  const finished = useRef(false)
  const answers = useRef<Map<string, RequestStatus | null> | null>(null)

  const envelopes = reveal?.envelopes ?? []
  const everyoneDone = envelopes.length > 0 && envelopes.every(isJudged)

  useEffect(() => rain(3), [])

  useEffect(() => {
    if (!reveal) return
    const open = reveal.envelopes.filter((e) => e.opened_at)
    if (!openAtArrival.current) {
      openAtArrival.current = new Set(open.map((e) => e.id))
      announced.current = new Set(openAtArrival.current)
      return
    }
    const fresh = open.filter((e) => !announced.current.has(e.id))
    fresh.forEach((e) => announced.current.add(e.id))
    const friend = fresh.find((e) => !canOpen(e))
    // Once everyone's done the finale speaks for itself.
    if (friend && !reveal.envelopes.every(isJudged)) {
      setNews(`${friend.display_name} just opened up`)
      buzz([20, 40, 20])
    }
  }, [reveal])

  // A yes arrives as a code on this screen; a no can come from the owner's inbox.
  useEffect(() => {
    if (!reveal) return
    const before = answers.current
    answers.current = new Map(reveal.envelopes.map((e) => [e.id, e.request]))
    const no = reveal.envelopes.find((e) => e.request === 'declined' && before && before.get(e.id) !== 'declined')
    if (!no) return
    setNews(`${no.display_name} said no`)
    // Forget it, or lifting the no later would bring the code box back unasked.
    setCodeFor((id) => (id === no.id ? null : id))
    buzz(20)
  }, [reveal])

  const ask = async (envelope: RevealEnvelope) => {
    try {
      const { status } = await askToOpen(envelope.id)
      if (status === 'pending') setCodeFor(envelope.id)
    } catch (e) {
      setNews((e as Error).message)
    }
    refresh()
  }

  useEffect(() => {
    if (!news) return
    const t = setTimeout(() => setNews(null), 4500)
    return () => clearTimeout(t)
  }, [news])

  // Wait for your own ceremony to close so the finale isn't spent behind it.
  useEffect(() => {
    if (!everyoneDone || opening || finished.current) return
    finished.current = true
    rain(8)
    buzz([40, 60, 40, 60, 160])
  }, [everyoneDone, opening])

  const tone = colorFor(group.slug)
  const aside = (
    <ButtonLink to="/vault" variant="text">
      My Vaults
    </ButtonLink>
  )
  const title = (
    <>
      <title>{`${group.name} · Timevault`}</title>
      <h1 style={fitWords(group.name)} className="pt-4 font-display text-[length:var(--fit)] leading-[0.9] break-words sm:pt-6 sm:text-8xl">{group.name}</h1>
    </>
  )

  if (!reveal) {
    return (
      <Page tone={tone} aside={aside} hero={title}>
        {error ? <ErrorNote>{error}</ErrorNote> : <Loading>Gathering everyone</Loading>}
      </Page>
    )
  }

  // Your own first, then anyone who has said you can open theirs.
  const openable = envelopes.filter(canOpen).sort((a, b) => Number(b.is_mine) - Number(a.is_mine))
  const next = openable.find((e) => !e.opened_at) ?? openable.find((e) => !isJudged(e))
  // Goes away by itself if they say no, or open it themselves.
  const coding = envelopes.find((e) => e.id === codeFor && !e.opened_at && e.request !== 'declined')
  const opened = opening && envelopes.find((e) => e.id === opening.id)
  const own = envelopes.find((e) => e.is_mine)
  const viewing = envelopes.find((e) => e.id === viewingId)
  const year = yearOf(group.reveal_at)

  return (
    <Page
      tone={tone}
      aside={aside}
      hero={
        <>
          {title}
          <Scoreboard envelopes={envelopes} />
        </>
      }
    >
      {everyoneDone && <GroupFinale envelopes={envelopes} />}

      {next && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={STACK_SPRING}
          style={{ background: `var(--color-${BACKDROP[lookFor(next.id, next.look).color]})` }}
          className="mb-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-6 rounded-[2.25rem] px-6 py-8 text-center sm:justify-start sm:px-10 sm:text-left"
        >
          <motion.div
            animate={{ y: [0, -14, 0, -6, 0], rotate: [-4, 3, -4, 0, -4] }}
            transition={{ repeat: Infinity, duration: 0.9, repeatDelay: 1 }}
            className="w-44"
          >
            <SealedEnvelope look={lookFor(next.id, next.look)} mood="happy" />
          </motion.div>
          <p className="max-w-full font-display text-5xl leading-[0.95] break-words sm:flex-1">
            {next.is_mine
              ? next.opened_at
                ? 'You still have some to mark'
                : `Your turn, ${next.display_name}`
              : next.opened_at
                ? `${next.display_name} still has some to mark`
                : `${next.display_name} said yes`}
          </p>
          <motion.div animate={{ rotate: [0, -2, 2, -1, 0] }} transition={{ repeat: Infinity, duration: 0.6, repeatDelay: 2.2 }}>
            <Button className="min-h-16 px-8 text-xl" onClick={() => setOpening({ id: next.id, resume: !!next.opened_at })}>
              {next.opened_at ? 'Finish Marking' : next.is_mine ? 'Open Your Envelope' : 'Open Their Envelope'}
            </Button>
          </motion.div>
        </motion.div>
      )}

      {!reveal.is_member && (
        <div className="mb-14 max-w-lg rounded-[2.25rem] bg-ink/6 p-6 sm:p-9">
          <h2 className="font-display text-4xl leading-none">Did you seal something here?</h2>
          <p className="mt-3 mb-6 leading-relaxed">
            Only people with an envelope can see inside the others. Enter the email you sealed with and we'll let you in.
          </p>
          <SignIn nothingHere="You're signed in, but that email has no envelope here." onSignedIn={refresh} />
        </div>
      )}

      <ul className="grid items-end gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3" aria-label="Envelopes">
        {envelopes.map((envelope, i) => (
          <motion.li
            key={envelope.id}
            initial={{ opacity: 0, y: -70, rotate: tiltFor(envelope.id, 12) }}
            animate={{ opacity: 1, y: 0, rotate: tiltFor(envelope.id, 1.4) }}
            transition={{ ...STACK_SPRING, delay: Math.min(i, 10) * 0.07 }}
          >
            {envelope.opened_at ? (
              <OpenedEnvelope
                envelope={envelope}
                live={!!openAtArrival.current && !openAtArrival.current.has(envelope.id)}
                onView={reveal.is_member ? () => setViewingId(envelope.id) : undefined}
                badge={envelope.is_mine ? 'Yours' : undefined}
              />
            ) : (
              <WaitingEnvelope
                envelope={envelope}
                index={i}
                onOpen={canOpen(envelope) ? () => setOpening({ id: envelope.id, resume: false }) : undefined}
                onAsk={reveal.is_member ? () => ask(envelope) : undefined}
                onCode={() => setCodeFor(envelope.id)}
              />
            )}
          </motion.li>
        ))}
      </ul>
      {!envelopes.length && <p className="font-display text-3xl">Nobody sealed anything here.</p>}

      {own && (
        <div className="mt-20 text-center">
          <LeaveVault envelope={own} vault={group.name} others={envelopes.length - 1} onLeft={onLeft} />
        </div>
      )}

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-5">
        <AnimatePresence>
          {news && (
            <motion.p
              key={news}
              initial={{ y: 90, rotate: -4 }}
              animate={{ y: 0, rotate: -1.5 }}
              exit={{ y: 90, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 18 }}
              className="rounded-full border-4 border-white bg-ink px-6 py-3 text-xl font-bold text-white shadow-sticker"
            >
              {news}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {coding && (
        <CodeDialog
          envelope={coding}
          onClose={() => setCodeFor(null)}
          onUnlocked={() => {
            setCodeFor(null)
            setOpening({ id: coding.id, resume: false })
            refresh()
          }}
        />
      )}
      {opening && opened && (
        <OpeningCeremony
          submissionId={opening.id}
          look={lookFor(opening.id, opened.look)}
          year={year}
          groupName={group.name}
          owner={opened.is_mine ? undefined : opened.display_name}
          alreadyOpen={opening.resume}
          onChange={refresh}
          onClose={() => {
            setOpening(null)
            refresh()
          }}
        />
      )}
      {viewing && <EnvelopeViewer envelope={{ ...viewing, can_mark: canOpen(viewing) }} onClose={() => setViewingId(null)} onChange={refresh} />}
    </Page>
  )
}

/** Group totals. Each number bounces when it changes, and throws confetti when poked. */
function Scoreboard({ envelopes }: { envelopes: RevealEnvelope[] }) {
  const counts = tally(envelopes.flatMap((e) => e.images))
  const open = envelopes.filter((e) => e.opened_at).length
  return (
    <section className="mt-10" aria-label="Group score">
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {VERDICTS.map((v) => (
          <motion.button
            key={v}
            type="button"
            whileHover={{ y: -6, rotate: -2 }}
            whileTap={{ scale: 0.9 }}
            onClick={(e) => popper(...centerOf(e.currentTarget), 0.5)}
            className="flex flex-col items-center gap-2 rounded-3xl bg-white px-1 py-5 sm:py-7"
          >
            <motion.span
              key={counts[v]}
              initial={{ scale: 1.8, y: -14 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 13 }}
              className="font-display text-7xl leading-[0.85] sm:text-9xl"
            >
              {counts[v]}
            </motion.span>
            <span
              style={{ background: `var(--color-${VERDICT_COLOR[v]})` }}
              className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[clamp(0.66rem,3.4vw,0.8rem)] font-bold whitespace-nowrap max-[24rem]:px-1.5 sm:px-4 sm:text-base"
            >
              <VerdictIcon verdict={v} className="hidden size-4 sm:block" />
              {VERDICT_LABEL[v]}
            </span>
          </motion.button>
        ))}
      </div>
      <div className="mt-5 flex items-center gap-4">
        <div className="h-5 flex-1 overflow-hidden rounded-full bg-ink/15">
          <motion.div
            className="h-full rounded-full bg-ink"
            initial={{ width: 0 }}
            animate={{ width: `${envelopes.length ? (open / envelopes.length) * 100 : 0}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 14 }}
          />
        </div>
        <p className="font-bold">
          {open} of {plural(envelopes.length, 'envelope')} open
        </p>
      </div>
    </section>
  )
}

function GroupFinale({ envelopes }: { envelopes: RevealEnvelope[] }) {
  const best = bestYear(envelopes)
  const counts = tally(envelopes.flatMap((e) => e.images))
  const total = counts.done + counts.partial + counts.missed
  return (
    <motion.section
      initial={{ scale: 0.7, opacity: 0, rotate: -3 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 13 }}
      className="mb-14 flex flex-col items-center gap-6 rounded-[2.25rem] bg-ink px-6 py-12 text-center text-white"
    >
      {/* Every guard in the group, off duty and dancing. */}
      <div className="flex flex-wrap justify-center gap-3" aria-hidden>
        {envelopes.slice(0, 12).map((e, i) => {
          const { color, shape } = lookFor(e.id, e.look)
          return (
            <motion.div
              key={e.id}
              animate={{ y: [0, -22, 0], rotate: i % 2 ? [-9, 9, -9] : [9, -9, 9] }}
              transition={{ repeat: Infinity, duration: 0.75, delay: (i % 4) * 0.12, ease: 'easeInOut' }}
              className="w-16 sm:w-24"
            >
              <Seal shape={shape} color={color} mood="happy" />
            </motion.div>
          )
        })}
      </div>
      <h2 className="font-display text-6xl leading-[0.92] sm:text-8xl">That's everyone.</h2>
      <p className="max-w-lg text-lg leading-relaxed text-balance">
        Together, {counts.done} of {total} came true.
        {best && ` Best year: ${best.names}, with ${best.done} of ${best.total}${best.names.includes(' and ') ? ' each' : ''}.`}
      </p>
      <Button variant="white" className="text-ink" onClick={() => rain(6)}>
        Celebrate Again
      </Button>
    </motion.section>
  )
}

function WaitingEnvelope({
  envelope,
  index,
  onOpen,
  onAsk,
  onCode,
}: {
  envelope: RevealEnvelope
  index: number
  /** Present when it's yours, or its owner said you can. */
  onOpen?: () => void
  /** Present when you're in the group and could ask. */
  onAsk?: () => Promise<void>
  /** Once asked: enter the code they were emailed. */
  onCode: () => void
}) {
  const { display_name: name, request } = envelope
  const label = `${name}, ${plural(envelope.image_count, 'manifestation')}, still sealed`
  const [poked, setPoked] = useState(0)
  const [asking, setAsking] = useState(false)
  const status = request === 'pending' ? 'Waiting for their code' : request === 'declined' ? `${name} said no` : null
  return (
    <div className="relative">
      <motion.button
        type="button"
        aria-label={onOpen ? `${label}. Open ${envelope.is_mine ? 'your' : 'their'} envelope` : request === 'pending' ? `${label}. Waiting for their code` : label}
        onClick={() => {
          if (onOpen) return onOpen()
          if (request === 'pending') return onCode()
          buzz([12, 30, 12])
          setPoked((n) => n + 1)
        }}
        whileHover={{ y: -4 }}
        // Restless: something inside wants out. Ones you can open hop harder.
        animate={onOpen ? { rotate: [0, -3, 3, -2, 2, 0], y: [0, -12, 0, -5, 0, 0] } : { rotate: [0, -0.9, 0.9, -0.5, 0] }}
        transition={{ repeat: Infinity, duration: 0.7, repeatDelay: onOpen ? 1.4 : 3 + (index % 4), delay: (index % 5) * 0.5 }}
        className="block w-full"
      >
        <motion.span key={poked} className="block" animate={poked ? { x: [0, -5, 5, -3, 3, 0] } : undefined} transition={{ duration: 0.3 }}>
          <SealedEnvelope
            look={lookFor(envelope.id, envelope.look)}
            mood={onOpen ? 'happy' : poked ? 'nope' : request === 'declined' ? 'asleep' : 'peeking'}
            name={name}
            note={onOpen ? 'Tap to open' : (status ?? (poked ? `Only ${name} can open it` : `Sealed ${longDate(envelope.created_at)}`))}
          />
        </motion.span>
      </motion.button>
      {onAsk && !onOpen && request !== 'declined' && (
        // Hangs off the bottom edge so asking doesn't push envelopes out of line with each other.
        <div className="pointer-events-none absolute inset-x-0 top-full -mt-3 flex justify-center">
          <motion.button
            type="button"
            disabled={asking}
            aria-label={request ? `Enter ${name}'s code` : `Ask ${name} to let you open it`}
            onClick={() => {
              if (request) return onCode()
              setAsking(true)
              void onAsk().finally(() => setAsking(false))
            }}
            whileHover={{ y: -3, rotate: -2 }}
            whileTap={{ scale: 0.92 }}
            className={`pointer-events-auto min-h-12 rounded-full border-4 border-white px-6 font-bold shadow-sticker disabled:opacity-60 ${request ? 'bg-butter' : 'bg-ink text-white'}`}
          >
            {asking ? 'Sending' : request ? 'Enter Code' : 'Ask to Open'}
          </motion.button>
        </div>
      )}
    </div>
  )
}
