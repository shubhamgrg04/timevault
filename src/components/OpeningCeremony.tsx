import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { useEffect, useId, useRef, useState } from 'react'
import type { OpenedSubmission, RevealImage } from '../../shared/api'
import { BACKDROP, HEX, SEAL_COLOR, type Color, type Look } from '../../shared/look'
import type { Verdict } from '../../shared/reveal'
import { openSubmission, saveVerdict } from '../lib/api'
import { centerOf, pop, popper, rain } from '../lib/confetti'
import { plural } from '../lib/dates'
import { BREAK_HOLD_MS, buzz, FAN_MAX, STACK_SPRING, tiltFor } from '../lib/motion'
import { useHold } from '../lib/useHold'
import { loadRevealImage, useRevealImage } from '../lib/useRevealImage'
import { scoreLine, tally, VERDICT_LABEL, VERDICTS } from '../lib/verdicts'
import { Dialog } from './Dialog'
import { EnvelopeFrame, FLAP_OPEN, FLAP_SHUT, LayeredEnvelope } from './Envelope'
import { Lightbox } from './Lightbox'
import { Print } from './Print'
import { ProgressRing } from './ProgressRing'
import { Seal, type Mood } from './Seal'
import { Button, ErrorNote } from './ui'
import { VerdictPicker } from './VerdictPicker'
import { VERDICT_COLOR, VerdictStamp } from './VerdictStamp'

const STAMP_BEAT_MS = 1150
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** How the seal takes each verdict. */
const REACTION: Record<Verdict, Mood> = { done: 'happy', partial: 'shocked', missed: 'oops' }

const finaleColor = ({ done, partial, missed }: ReturnType<typeof tally>): Color =>
  !partial && !missed ? 'green' : done ? 'butter' : partial ? 'pink' : 'lilac'

/** Wake the seal, then stamp each manifestation, then see how the year went. */
export function OpeningCeremony({
  submissionId,
  look,
  year,
  groupName,
  owner,
  alreadyOpen,
  onChange,
  onClose,
}: {
  submissionId: string
  look: Look
  year: string
  groupName: string | null
  /** Whose envelope this is, when it's someone who said you could open it. */
  owner?: string
  /** Resume marking without breaking the seal a second time. */
  alreadyOpen: boolean
  /** Something was saved that the page behind should pick up. */
  onChange: () => void
  onClose: () => void
}) {
  const [opened, setOpened] = useState<OpenedSubmission | null>(null)
  const [stage, setStage] = useState<'sealed' | 'judging' | 'finale'>(alreadyOpen ? 'judging' : 'sealed')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!alreadyOpen) return
    let live = true
    setError(null)
    openSubmission(submissionId).then(
      (result) => live && setOpened(result),
      (e: Error) => live && setError(e.message),
    )
    return () => {
      live = false
    }
  }, [alreadyOpen, submissionId, attempt])

  const settle = (imageId: string, verdict: Verdict) => {
    setOpened((o) => o && { ...o, images: o.images.map((i) => (i.id === imageId ? { ...i, verdict } : i)) })
    onChange()
  }

  return (
    <Dialog label={owner ? `Open ${owner}'s envelope` : 'Open your envelope'} onClose={onClose} className="h-dvh w-screen overflow-x-hidden overflow-y-auto">
      <div
        style={{ background: `var(--color-${stage === 'finale' && opened ? finaleColor(tally(opened.images)) : stage === 'sealed' ? BACKDROP[look.color] : 'white'})` }}
        className="relative isolate flex min-h-full flex-col overflow-hidden px-5 pt-4 pb-8 transition-colors duration-500"
      >
        <div className="flex min-h-11 items-center justify-between gap-4">
          <span className="truncate font-display text-2xl">{groupName ?? `Your ${year} Vault`}</span>
          <Button variant="text" className="shrink-0" onClick={onClose}>
            Close
          </Button>
        </div>
        {stage === 'sealed' && (
          <BreakSeal
            submissionId={submissionId}
            look={look}
            inGroup={!!groupName}
            owner={owner}
            onOpened={(result) => {
              setOpened(result)
              onChange()
            }}
            onDone={() => setStage('judging')}
          />
        )}
        {stage === 'judging' && opened && <Judging look={look} images={opened.images} onSettled={settle} onDone={() => setStage('finale')} />}
        {stage === 'judging' && error && (
          <div className="m-auto space-y-4">
            <ErrorNote>{error}</ErrorNote>
            <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
          </div>
        )}
        {stage === 'finale' && opened && <Finale look={look} opened={opened} year={year} inGroup={!!groupName} owner={owner} onClose={onClose} />}
      </div>
    </Dialog>
  )
}

function BreakSeal({
  submissionId,
  look,
  inGroup,
  owner,
  onOpened,
  onDone,
}: {
  submissionId: string
  look: Look
  inGroup: boolean
  owner?: string
  onOpened: (result: OpenedSubmission) => void
  onDone: () => void
}) {
  const hintId = useId()
  const reduced = useReducedMotion()
  const flap = useMotionValue(FLAP_SHUT)
  const rise = useMotionValue(0)
  const seal = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<'waiting' | 'breaking' | 'opening'>('waiting')
  const [images, setImages] = useState<RevealImage[]>([])
  const [error, setError] = useState<string | null>(null)

  const hold = useHold(BREAK_HOLD_MS, () => {
    void (async () => {
      setError(null)
      try {
        // Ask first: if it can't open, the seal should still be there.
        const result = await openSubmission(submissionId)
        onOpened(result)
        const fan = result.images.slice(0, FAN_MAX)
        setImages(fan)
        const ready = Promise.allSettled(fan.map(loadRevealImage))
        setPhase('breaking')
        pop(...centerOf(seal.current), HEX[SEAL_COLOR[look.color]])
        buzz([40, 30, 80])
        await wait(reduced ? 100 : 520)
        setPhase('opening')
        await animate(flap, FLAP_OPEN, reduced ? { duration: 0 } : { duration: 0.65, ease: [0.3, 0, 0.2, 1] })
        popper(...centerOf(seal.current), 0.8)
        await animate(rise, 1, reduced ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 15 })
        await Promise.race([ready, wait(2500)])
        await wait(reduced ? 200 : 450)
        onDone()
      } catch (e) {
        setError((e as Error).message)
        hold.reset()
      }
    })()
  })

  const shakeX = useTransform(hold.progress, (p) => (reduced ? 0 : Math.sin(p * 150) * p * p * 7))
  const shakeR = useTransform(hold.progress, (p) => (reduced ? 0 : Math.sin(p * 110) * p * p * 1.6))
  const swell = useTransform(hold.progress, [0, 1], [1, 1.05])

  return (
    <div className="m-auto flex w-full max-w-md flex-col items-center py-6">
      <motion.div
        initial={{ y: -500, rotate: -14 }}
        animate={{ y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 130, damping: 14 }}
        className="mt-40 w-full max-w-[24rem]"
      >
        <motion.div style={{ x: shakeX, rotate: shakeR, scale: swell }}>
          <EnvelopeFrame look={look}>
          <LayeredEnvelope flap={flap} inside={images.map((image, i) => <RisingCard key={image.id} image={image} index={i} count={images.length} rise={rise} />)}>
            <div ref={seal} className="absolute top-[57%] left-1/2 z-[5] size-36 -translate-x-1/2 -translate-y-1/2">
              {phase === 'waiting' ? (
                <button
                  type="button"
                  {...hold.bind}
                  aria-label="Press and hold to wake it up"
                  aria-describedby={hintId}
                  className="hold-target relative block size-full rounded-full"
                >
                  {/* Only the seal breathes; the press target itself stays still. */}
                  <motion.span
                    animate={hold.state === 'idle' && !reduced ? { scale: [1, 1.07, 1] } : { scale: 1 }}
                    transition={hold.state === 'idle' ? { repeat: Infinity, duration: 1.5 } : { duration: 0.1 }}
                    className="pointer-events-none absolute inset-[13%] block"
                  >
                    <Seal shape={look.shape} color={SEAL_COLOR[look.color]} openness={hold.progress} className="size-full" />
                  </motion.span>
                  <ProgressRing progress={hold.progress} strokeWidth={6} className="pointer-events-none absolute inset-0 size-full" />
                </button>
              ) : (
                <motion.div
                  initial={{ y: 0, rotate: 0, scale: 1 }}
                  animate={{ y: [0, 14, -900], rotate: [0, -12, 520], scale: [1, 1.25, 1.5] }}
                  transition={{ duration: reduced ? 0 : 1.1, times: [0, 0.18, 1], ease: ['easeOut', 'easeIn'] }}
                  className="absolute inset-[13%]"
                >
                  <Seal shape={look.shape} color={SEAL_COLOR[look.color]} mood="happy" className="size-full" />
                </motion.div>
              )}
            </div>
          </LayeredEnvelope>
          </EnvelopeFrame>
        </motion.div>
      </motion.div>
      <div className="mt-10 flex min-h-32 flex-col items-center gap-2 text-center">
        <p id={hintId} role="status" className="font-display text-4xl leading-none text-balance">
          {phase !== 'waiting' ? 'Good morning!' : hold.state === 'holding' ? 'Wakey wakey' : 'Press and hold to wake it up'}
        </p>
        {phase === 'waiting' && inGroup && (
          <p className="max-w-xs leading-relaxed">Everyone who sealed in this group will see {owner ? `${owner}'s` : 'your'} manifestations.</p>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </div>
  )
}

function RisingCard({ image, index, count, rise }: { image: RevealImage; index: number; count: number; rise: ReturnType<typeof useMotionValue<number>> }) {
  const content = useRevealImage(image)
  const spread = index - (count - 1) / 2
  const y = useTransform(rise, [0, 1], ['6%', `${-64 + Math.abs(spread) * 7}%`])
  const x = useTransform(rise, [0, 1], ['0%', `${spread * 42}%`])
  const rotate = useTransform(rise, [0, 1], [0, spread * 9])
  return (
    <motion.div style={{ x, y, rotate }} className="absolute inset-0 m-auto h-[88%] w-[36%]">
      <Print kind={image.kind} content={content} />
    </motion.div>
  )
}

/** Winners soar, halves drift off, misses shrink away behind a departing paper plane. */
const leave = {
  exit: (verdict: Verdict) =>
    ({
      done: { y: -900, rotate: 28, scale: 0.7, transition: { duration: 0.55, ease: 'easeIn' as const } },
      partial: { x: 700, rotate: 18, transition: { duration: 0.5, ease: 'easeIn' as const } },
      missed: { scale: 0.1, rotate: -24, opacity: 0, transition: { duration: 0.4, ease: 'easeIn' as const } },
    })[verdict],
}

function Judging({
  look,
  images,
  onSettled,
  onDone,
}: {
  look: Look
  images: RevealImage[]
  onSettled: (imageId: string, verdict: Verdict) => void
  onDone: () => void
}) {
  // Fixed on entry, so marking one doesn't renumber the rest.
  const [queue] = useState(() => (images.some((i) => !i.verdict) ? images.filter((i) => !i.verdict) : images))
  const [at, setAt] = useState(0)
  const [stamp, setStamp] = useState<Verdict | null>(null)
  const [leaving, setLeaving] = useState<Verdict>('done')
  const [planes, setPlanes] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [zoomed, setZoomed] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Fetch the lot now: their links expire in five minutes, and a full envelope can take longer to mark.
  useEffect(() => {
    queue.forEach((i) => void loadRevealImage(i).catch(() => {}))
  }, [queue])

  const image = queue[at]
  const content = useRevealImage(image)

  const pick = async (verdict: Verdict) => {
    if (stamp || !image) return
    setError(null)
    setStamp(verdict)
    setLeaving(verdict)
    const [x, y] = centerOf(card.current)
    if (verdict === 'done') {
      buzz([30, 40, 30, 40, 90])
      setTimeout(() => popper(x, y + 60, 1), 120)
    } else if (verdict === 'partial') {
      buzz([30, 60, 30])
      setTimeout(() => popper(x, y + 60, 0.3), 120)
    } else {
      buzz(25)
      setPlanes((n) => n + 1)
    }
    try {
      await Promise.all([saveVerdict(image.id, verdict), wait(STAMP_BEAT_MS)])
    } catch (e) {
      if (!alive.current) return
      setStamp(null)
      setError((e as Error).message)
      return
    }
    onSettled(image.id, verdict)
    if (!alive.current) return
    setStamp(null)
    if (at + 1 < queue.length) setAt(at + 1)
    else onDone()
  }

  if (!image) return null
  const ratio = Math.min(1.5, Math.max(0.6, image.width && image.height ? image.width / image.height : 0.6))

  return (
    <div className="m-auto flex w-full max-w-lg flex-col items-center gap-7 py-4">
      {/* The verdict's color floods the room behind the card. */}
      <AnimatePresence>
        {stamp && (
          <motion.div
            key={`${image.id}-flood`}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.2, 0.8, 0.2, 1], opacity: { duration: 0.3 } }}
            style={{ background: `var(--color-${VERDICT_COLOR[stamp]})` }}
            className="absolute top-1/2 left-1/2 -z-10 -mt-[75vmax] -ml-[75vmax] size-[150vmax] rounded-full"
            aria-hidden
          />
        )}
      </AnimatePresence>
      <div className="text-center">
        <h2 className="font-display text-4xl leading-none">How did this one turn out?</h2>
        {queue.length > 1 && (
          <p className="mt-2 font-bold">
            {at + 1} of {queue.length}
          </p>
        )}
      </div>

      <div className="relative flex w-full justify-center" style={{ height: 'min(50dvh, 30rem)' }}>
        {/* Blank prints waiting their turn. */}
        {queue.slice(at + 1, at + 3).map((next, i) => (
          <motion.div
            key={next.id}
            layout
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, rotate: tiltFor(next.id, 7), y: 6 + i * 4 }}
            style={{ aspectRatio: 0.62, zIndex: 0 }}
            className="absolute h-full rounded-[8%/5%] bg-white shadow-print"
          />
        ))}
        <AnimatePresence custom={leaving} mode="popLayout">
          <motion.div
            key={image.id}
            ref={card}
            custom={leaving}
            variants={leave}
            initial={{ y: 120, scale: 0.7, rotate: 10, opacity: 0 }}
            animate={{ y: 0, x: 0, scale: 1, rotate: tiltFor(image.id, 2), opacity: 1 }}
            exit="exit"
            transition={STACK_SPRING}
            style={{ aspectRatio: ratio, zIndex: 1 }}
            className="relative h-full max-w-full"
          >
            {/* The card jolts under the stamp. */}
            <motion.div
              animate={stamp ? { scale: [1, 0.94, 1.02, 1], rotate: [0, -1.6, 1, 0] } : { scale: 1 }}
              transition={{ duration: 0.4, delay: 0.06 }}
              className="size-full"
            >
              {image.kind === 'text' ? (
                <Print kind="text" content={content} />
              ) : (
                <button type="button" className="block size-full cursor-zoom-in" onClick={() => content && setZoomed(true)} aria-label="View photo full size">
                  <Print kind="photo" content={content} />
                </button>
              )}
            </motion.div>
            <motion.div
              animate={stamp === 'done' ? { y: [0, -46, 0, -20, 0], rotate: [0, 14, -10, 0] } : { rotate: -10 }}
              transition={{ duration: 0.8 }}
              className="pointer-events-none absolute -top-7 -left-7 w-18"
            >
              <Seal shape={look.shape} color={SEAL_COLOR[look.color]} mood={stamp ? REACTION[stamp] : 'awake'} />
            </motion.div>
            <AnimatePresence>
              {stamp && (
                <motion.div exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0 grid place-items-center">
                  <motion.span
                    initial={{ scale: 0.3, opacity: 0.6 }}
                    animate={{ scale: 2.6, opacity: 0 }}
                    transition={{ duration: 0.55, delay: 0.1, ease: 'easeOut' }}
                    className="absolute size-40 rounded-full border-8 border-white"
                  />
                  <VerdictStamp verdict={stamp} slam />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
        {planes > 0 && <PaperPlane key={planes} />}
      </div>

      <VerdictPicker disabled={!!stamp} picked={stamp} onPick={(verdict) => void pick(verdict)} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {zoomed && content && <Lightbox kind={image.kind} content={content} onClose={() => setZoomed(false)} />}
    </div>
  )
}

/** Off to try again next year. */
function PaperPlane() {
  if (useReducedMotion()) return null
  return (
    <motion.svg
      viewBox="0 0 48 40"
      aria-hidden
      initial={{ x: 0, y: 40, rotate: 8, scale: 0.4, opacity: 0 }}
      animate={{ x: [0, -110, 60, 900], y: [40, -40, -130, -430], rotate: [8, -18, 6, -10], scale: [0.4, 1.3, 1.5, 1], opacity: 1 }}
      transition={{ duration: 1.9, delay: 0.35, times: [0, 0.3, 0.55, 1], ease: 'easeInOut', opacity: { duration: 0.12, delay: 0.35 } }}
      className="pointer-events-none absolute top-1/2 left-1/2 z-10 w-20"
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <path d="M2 20L46 3L31 37L21 24Z" className="fill-white stroke-ink" />
      <path d="M46 3L21 24L20 36L26 30.5Z" className="fill-blue stroke-ink" />
    </motion.svg>
  )
}

function Finale({ look, opened, year, inGroup, owner, onClose }: { look: Look; opened: OpenedSubmission; year: string; inGroup: boolean; owner?: string; onClose: () => void }) {
  const counts = tally(opened.images)
  const { peek_count: peeks } = opened
  const fan = opened.images.slice(0, FAN_MAX)
  useEffect(() => {
    buzz([30, 50, 30, 50, 120])
    if (counts.done === opened.images.length) rain(6)
    else if (counts.done) rain(3)
    else popper(innerWidth / 2, innerHeight * 0.6, 0.6)
    // Celebrate once, on arrival.
  }, [])

  return (
    <div className="m-auto flex w-full max-w-lg flex-col items-center gap-8 py-6 text-center">
      <div className="relative h-52 w-full">
        {fan.map((image, i) => (
          <FinalePrint key={image.id} image={image} index={i} count={fan.length} />
        ))}
      </div>
      <motion.div
        initial={{ y: 300, scale: 0.3 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 11, delay: 0.35 }}
        className="relative z-10 -mt-14 -mb-4 w-32"
      >
        <motion.div
          animate={counts.done ? { y: [0, -18, 0], rotate: [-7, 7, -7] } : { rotate: [-4, 4, -4] }}
          transition={{ repeat: Infinity, duration: counts.done ? 0.8 : 2.4, ease: 'easeInOut' }}
        >
          <Seal shape={look.shape} color={SEAL_COLOR[look.color]} mood={counts.done ? 'happy' : counts.partial ? 'awake' : 'oops'} />
        </motion.div>
      </motion.div>
      <motion.h2
        initial={{ scale: 0.4, opacity: 0, rotate: -5 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 13, delay: 0.5 }}
        className="max-w-full font-display text-6xl leading-[0.92] wrap-anywhere sm:text-8xl"
      >
        {scoreLine(counts, Number(year) + 1)}
      </motion.h2>
      <motion.dl initial="off" animate="on" transition={{ staggerChildren: 0.14, delayChildren: 0.8 }} className="grid w-full max-w-sm grid-cols-3 gap-2.5">
        {VERDICTS.map((v) => (
          <motion.div key={v} variants={{ off: { opacity: 0, y: 24 }, on: { opacity: 1, y: 0 } }} className="flex flex-col-reverse rounded-3xl bg-white px-1 py-4">
            <dt className="text-sm font-bold">{VERDICT_LABEL[v]}</dt>
            <dd className="font-display text-5xl leading-none">{counts[v]}</dd>
          </motion.div>
        ))}
      </motion.dl>
      <p className="max-w-sm text-lg leading-relaxed">
        {peeks === null
          ? `${owner ?? 'The owner'} can still change any of these.`
          : peeks === 0
            ? 'And you never peeked. Iron will.'
            : `You peeked ${plural(peeks, 'time')} along the way.${inGroup ? ' The group doesn’t see that.' : ''}`}
      </p>
      <Button onClick={onClose}>{inGroup ? 'See Everyone Else' : 'Back to My Vaults'}</Button>
    </div>
  )
}

function FinalePrint({ image, index, count }: { image: RevealImage; index: number; count: number }) {
  const content = useRevealImage(image)
  const spread = index - (count - 1) / 2
  return (
    <motion.div
      initial={{ y: 400, x: 0, rotate: 0 }}
      animate={{ y: Math.abs(spread) * 10, x: spread * 62, rotate: spread * 8 }}
      transition={{ type: 'spring', stiffness: 160, damping: 15, delay: 0.1 + index * 0.08 }}
      whileHover={{ y: -16, scale: 1.06 }}
      className="absolute inset-x-0 mx-auto h-48 w-30"
    >
      <Print kind={image.kind} content={content} />
      {image.verdict && (
        <span className="absolute -top-3 left-1">
          <VerdictStamp verdict={image.verdict} size="small" />
        </span>
      )}
    </motion.div>
  )
}

