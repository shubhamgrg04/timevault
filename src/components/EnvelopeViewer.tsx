import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { RevealEnvelope, RevealImage } from '../../shared/api'
import { BACKDROP, lookFor } from '../../shared/look'
import type { Verdict } from '../../shared/reveal'
import { saveVerdict } from '../lib/api'
import { centerOf, popper } from '../lib/confetti'
import { buzz, STACK_SPRING, tiltFor } from '../lib/motion'
import { useRevealImage } from '../lib/useRevealImage'
import { VERDICT_LABEL } from '../lib/verdicts'
import { Dialog } from './Dialog'
import { Note } from './Note'
import { PageButton } from './Pager'
import { Print } from './Print'
import { ErrorNote } from './ui'
import { VerdictSwitch } from './VerdictPicker'
import { VerdictStamp } from './VerdictStamp'

const SWIPE_PX = 60
/** Narrower than this and a picture fitted to the screen is too small to read, so it starts zoomed. */
const TALL = 0.36

const slide = {
  enter: (step: number) => ({ x: step * 160, rotate: step * 7, opacity: 0 }),
  exit: (step: number) => ({ x: step * -160, rotate: step * -7, opacity: 0 }),
}

/**
 * Someone's manifestations, one at a time, in a room of their envelope's color. Each takes
 * whatever height the controls leave, so nothing you need is ever below the fold.
 */
export function EnvelopeViewer({
  envelope,
  onClose,
  onChange,
}: {
  envelope: Pick<RevealEnvelope, 'id' | 'look' | 'display_name' | 'images'> & { can_mark: boolean }
  onClose: () => void
  onChange: () => void
}) {
  const [{ index, step }, setAt] = useState({ index: 0, step: 1 })
  const [override, setOverride] = useState<Record<string, Verdict>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { images } = envelope
  const count = images.length

  const go = (to: number) => {
    setError(null)
    setAt((at) => (to < 0 || to >= count || to === at.index ? at : { index: to, step: to > at.index ? 1 : -1 }))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
      // Alt or Cmd with an arrow is the browser's own back and forward.
      if (!by || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
      e.preventDefault()
      go(index + by)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const image = images[index]
  if (!image) return null
  const verdictOf = (i: RevealImage) => override[i.id] ?? i.verdict
  const verdict = verdictOf(image)

  const pick = async (next: Verdict, from: Element) => {
    if (next === verdict) return
    setSaving(true)
    setError(null)
    try {
      await saveVerdict(image.id, next)
      setOverride((o) => ({ ...o, [image.id]: next }))
      buzz([30, 40, 60])
      if (next !== 'missed') popper(...centerOf(from), next === 'done' ? 0.8 : 0.25)
      onChange()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      label={`${envelope.display_name}'s manifestations`}
      onClose={onClose}
      background={`var(--color-${BACKDROP[lookFor(envelope.id, envelope.look).color]})`}
      className="h-dvh w-screen overflow-hidden"
    >
      <div className="flex h-full flex-col px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-5 sm:pb-6">
        <header className="flex items-center justify-between gap-4">
          <h2 className="min-w-0 truncate font-display text-3xl leading-tight sm:text-4xl">{envelope.display_name}</h2>
          <div className="flex shrink-0 items-center gap-4">
            {count > 1 && (
              <p aria-live="polite" className="font-bold tabular-nums">
                {index + 1} of {count}
              </p>
            )}
            <button type="button" aria-label="Close" onClick={onClose} className="grid size-12 place-items-center rounded-full bg-ink transition-transform hover:rotate-90 active:scale-90">
              <svg viewBox="0 0 12 12" className="size-4 stroke-white" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M2 2l8 8M10 2l-8 8" />
              </svg>
            </button>
          </div>
        </header>

        {/* Arrows flank the picture where there's room, and the thumbnails on a phone. */}
        <div className="grid min-h-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-8">
          <div className="@container-size relative col-span-3 row-start-1 h-full sm:col-span-1 sm:col-start-2">
            <AnimatePresence custom={step} initial={false}>
              <motion.div
                key={image.id}
                custom={step}
                variants={slide}
                initial="enter"
                animate={{ x: 0, rotate: 0, opacity: 1 }}
                exit="exit"
                transition={STACK_SPRING}
                className="absolute inset-0"
              >
                <Shot image={image} alt={`Manifestation ${index + 1} from ${envelope.display_name}`} verdict={verdict} onSwipe={(by) => go(index + by)} />
              </motion.div>
            </AnimatePresence>
          </div>
          {count > 1 && (
            <>
              <PageButton label="Previous manifestation" flip solid disabled={index === 0} onClick={() => go(index - 1)} className="col-start-1 row-start-2 sm:row-start-1" />
              <Thumbnails images={images} index={index} verdictOf={verdictOf} onPick={go} />
              <PageButton label="Next manifestation" solid disabled={index === count - 1} onClick={() => go(index + 1)} className="col-start-3 row-start-2 sm:row-start-1" />
            </>
          )}
        </div>

        {envelope.can_mark && (
          <div className="mt-3 flex flex-col items-center gap-3">
            {error && <ErrorNote>{error}</ErrorNote>}
            <VerdictSwitch current={verdict} disabled={saving} onPick={(v, el) => void pick(v, el)} />
          </div>
        )}
      </div>
    </Dialog>
  )
}

/** One manifestation, fitted to its space. Drag sideways to move on; tap a photo to see it at full width. */
function Shot({ image, alt, verdict, onSwipe }: { image: RevealImage; alt: string; verdict: Verdict | null; onSwipe: (by: 1 | -1) => void }) {
  const content = useRevealImage(image)
  const typed = image.kind === 'text'
  // Words are already as large as they'll go, so only photos are worth pressing.
  const Frame = (typed ? motion.div : motion.button) as typeof motion.button
  const [measured, setMeasured] = useState<number | null>(null)
  const [choice, setChoice] = useState<boolean | null>(null)
  const dragged = useRef(false)
  const ratio = measured ?? (image.width && image.height ? image.width / image.height : 0.6)
  const zoomed = !typed && (choice ?? ratio < TALL)

  return (
    <div className={`flex size-full ${zoomed ? 'overflow-x-hidden overflow-y-auto overscroll-contain py-4' : ''}`}>
      <Frame
        {...(!typed && { type: 'button', 'aria-label': zoomed ? 'Fit photo to the screen' : 'Zoom in on photo' })}
        drag={zoomed ? false : 'x'}
        dragSnapToOrigin
        dragElastic={0.6}
        onPointerDown={() => (dragged.current = false)}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={(_, { offset }) => Math.abs(offset.x) > SWIPE_PX && onSwipe(offset.x < 0 ? 1 : -1)}
        onClick={() => !typed && !dragged.current && setChoice(!zoomed)}
        style={{
          aspectRatio: zoomed ? undefined : ratio,
          // The gaps leave the sticker room to hang off the picture instead of covering it.
          width: zoomed ? 'min(100cqw, 46rem)' : `min(100cqw - var(--beside), (100cqh - var(--above)) * ${ratio})`,
        }}
        className={`relative m-auto block shrink-0 rounded-3xl [--above:4.5rem] [--beside:0px] lg:[--above:1.5rem] lg:[--beside:10rem] bg-white p-2 shadow-print sm:p-2.5 ${typed ? 'cursor-grab' : zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
      >
        {content && typed ? (
          <Note text={content} className="rounded-2xl select-none" />
        ) : content ? (
          <img
            src={content}
            alt={alt}
            draggable={false}
            onLoad={({ currentTarget: i }) => setMeasured(i.naturalWidth / i.naturalHeight)}
            className={`w-full rounded-2xl ${zoomed ? 'h-auto' : 'h-full object-contain'}`}
          />
        ) : (
          <span style={{ aspectRatio: ratio }} className="block w-full animate-pulse rounded-2xl bg-ink/10" />
        )}
        {verdict && !zoomed && (
          <span key={verdict} className="pointer-events-none absolute -top-8 -right-1 origin-top-right scale-75 lg:top-5 lg:right-auto lg:left-full lg:-translate-x-1/4 lg:scale-100">
            <VerdictStamp verdict={verdict} slam />
          </span>
        )}
      </Frame>
    </div>
  )
}

function Thumbnails({ images, index, verdictOf, onPick }: { images: RevealImage[]; index: number; verdictOf: (i: RevealImage) => Verdict | null; onPick: (index: number) => void }) {
  const strip = useRef<HTMLUListElement>(null)
  useEffect(() => {
    strip.current?.children[index]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [index])

  return (
    <ul ref={strip} className="col-start-2 row-start-2 flex [scrollbar-width:none] items-end gap-2 overflow-x-auto px-2 pt-5 pb-2 sm:col-span-3 sm:col-start-1 sm:gap-3">
      {images.map((image, i) => (
        <li key={image.id} className="shrink-0 first:ml-auto last:mr-auto">
          <Thumbnail image={image} verdict={verdictOf(image)} current={i === index} label={`Manifestation ${i + 1}`} onClick={() => onPick(i)} />
        </li>
      ))}
    </ul>
  )
}

function Thumbnail({ image, verdict, current, label, onClick }: { image: RevealImage; verdict: Verdict | null; current: boolean; label: string; onClick: () => void }) {
  const content = useRevealImage(image)
  return (
    <motion.button
      type="button"
      aria-label={verdict ? `${label}, ${VERDICT_LABEL[verdict]}` : label}
      aria-current={current || undefined}
      onClick={onClick}
      initial={false}
      animate={{ y: current ? -6 : 0, scale: current ? 1.12 : 1, rotate: current ? 0 : tiltFor(image.id, 5) }}
      whileHover={{ y: -6 }}
      transition={STACK_SPRING}
      className={`relative block h-15 w-11 rounded-[8%/5%] ${current ? 'outline-3 outline-ink' : ''}`}
    >
      <Print kind={image.kind} content={content} />
      {verdict && (
        <span key={verdict} className="absolute -right-1.5 -bottom-1.5 scale-75">
          <VerdictStamp verdict={verdict} size="small" />
        </span>
      )}
    </motion.button>
  )
}
