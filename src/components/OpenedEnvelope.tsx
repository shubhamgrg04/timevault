import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'framer-motion'
import { useEffect, useRef, type ReactNode } from 'react'
import type { RevealEnvelope, RevealImage } from '../../shared/api'
import { lookFor } from '../../shared/look'
import { centerOf, popper } from '../lib/confetti'
import { FAN_MAX } from '../lib/motion'
import { useRevealImage } from '../lib/useRevealImage'
import { tally, VERDICT_LABEL, VERDICTS } from '../lib/verdicts'
import { EnvelopeFrame, FLAP_OPEN, FLAP_SHUT, LayeredEnvelope } from './Envelope'
import { Print } from './Print'
import { Sticker } from './Sticker'
import { VERDICT_COLOR, VerdictIcon, VerdictStamp } from './VerdictStamp'

/**
 * An envelope with its prints fanned out of the top. `live` means it opened while we were
 * watching, so it plays the opening instead of just lying there open.
 */
export function OpenedEnvelope({
  envelope,
  live,
  onView,
  badge,
}: {
  envelope: Pick<RevealEnvelope, 'id' | 'look' | 'display_name' | 'images' | 'image_count'>
  live: boolean
  /** Omitted when the viewer isn't allowed to see the pictures. */
  onView?: () => void
  badge?: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, margin: '250px' })
  const reduced = useReducedMotion()
  const playing = useRef(live && !reduced).current
  const flap = useMotionValue(playing ? FLAP_SHUT : FLAP_OPEN)
  const rise = useMotionValue(playing ? 0 : 1)

  useEffect(() => {
    if (!playing) return
    const opening = animate(flap, FLAP_OPEN, { duration: 0.6, ease: [0.3, 0, 0.2, 1] })
    const rising = animate(rise, 1, { type: 'spring', stiffness: 150, damping: 12, delay: 0.5 })
    const pop = setTimeout(() => popper(...centerOf(ref.current), 0.55), 550)
    return () => {
      opening.stop()
      rising.stop()
      clearTimeout(pop)
    }
  }, [playing, flap, rise])

  const counts = tally(envelope.images)
  const fan = envelope.images.slice(0, FAN_MAX)
  return (
    <motion.button
      type="button"
      disabled={!onView}
      onClick={onView}
      whileHover={onView ? { y: -6, rotate: -0.8 } : undefined}
      whileTap={onView ? { scale: 0.98 } : undefined}
      aria-label={`${envelope.display_name}'s open envelope. ${VERDICTS.map((v) => `${VERDICT_LABEL[v]}: ${counts[v]}`).join(', ')}`}
      className="block w-full pt-[46%] text-left disabled:cursor-default"
    >
      <div ref={ref}>
        <EnvelopeFrame look={lookFor(envelope.id, envelope.look)}>
        <LayeredEnvelope
          flap={flap}
          inside={fan.map((image, i) => (
            <FannedPrint key={image.id} image={image} index={i} count={fan.length} rise={rise} load={seen} />
          ))}
        >
          <div className="absolute inset-x-[6%] bottom-[6%] z-[5] text-center">
            <p className="truncate font-display text-[1.7rem] leading-tight">{envelope.display_name}</p>
            <p className="mt-1 flex h-7 items-center justify-center gap-1.5 text-sm font-bold">
              {VERDICTS.filter((v) => counts[v]).map((v) => (
                <motion.span key={`${v}${counts[v]}`} initial={{ scale: 1.7 }} animate={{ scale: 1 }} style={{ background: `var(--color-${VERDICT_COLOR[v]})` }} className="inline-flex items-center gap-1 rounded-full border-2 border-white px-2 py-0.5">
                  <VerdictIcon verdict={v} className="size-4" />
                  {counts[v]}
                </motion.span>
              ))}
            </p>
          </div>
          {badge && <div className="absolute -top-2 -right-2 z-[5] rotate-6"><Sticker color="ink">{badge}</Sticker></div>}
        </LayeredEnvelope>
        </EnvelopeFrame>
      </div>
    </motion.button>
  )
}

function FannedPrint({ image, index, count, rise, load }: { image: RevealImage; index: number; count: number; rise: MotionValue<number>; load: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const content = useRevealImage(image, load)
  const spread = index - (count - 1) / 2
  const x = useTransform(rise, [0, 1], ['0%', `${spread * (count > 3 ? 52 : 68)}%`])
  const y = useTransform(rise, [0, 1], ['8%', `${-50 + Math.abs(spread) * 6}%`])
  const rotate = useTransform(rise, [0, 1], [0, spread * 8])

  // A verdict that arrives after first render was stamped live by its owner.
  const before = useRef(image.verdict)
  const fresh = image.verdict !== before.current
  useEffect(() => {
    if (image.verdict && image.verdict !== before.current && image.verdict !== 'missed') {
      popper(...centerOf(ref.current), image.verdict === 'done' ? 0.4 : 0.15)
    }
  }, [image.verdict])

  return (
    <motion.div ref={ref} style={{ x, y, rotate }} className="absolute inset-0 m-auto h-[88%] w-[33%]">
      {image.view_url || content ? <Print kind={image.kind} content={content} /> : <span className="block size-full rounded-[8%/5%] bg-white shadow-print" />}
      {image.verdict && (
        <span key={image.verdict} className="absolute top-[12%] left-1/2 -translate-x-1/2">
          <VerdictStamp verdict={image.verdict} size="small" slam={fresh} />
        </span>
      )}
    </motion.div>
  )
}
