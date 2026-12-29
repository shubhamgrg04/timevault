import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'framer-motion'
import { useEffect, useId, useState } from 'react'
import { SEAL_COLOR, type Look } from '../../shared/look'
import type { Item } from '../lib/items'
import { FAN_MAX, PACK, SEAL_HOLD_MS, STAMP_SPRING, tiltFor } from '../lib/motion'
import { useHold } from '../lib/useHold'
import { EnvelopeFrame, FLAP_OPEN, FLAP_SHUT, LayeredEnvelope } from './Envelope'
import { Print } from './Print'
import { ProgressRing } from './ProgressRing'
import { Seal } from './Seal'
import { Button, ErrorNote } from './ui'

/** Long enough to feel the seal land before the envelope leaves for the wall. */
const STAMP_BEAT_MS = 1300

/**
 * Pack → fold → press-and-hold → asleep. `onSeal` runs once the hold completes; if it
 * rejects, the seal wakes back up and the player can press again.
 */
export function SealCeremony({
  items,
  look,
  onSeal,
  onBack,
}: {
  items: Item[]
  look: Look
  /** Uploads the capsule and resolves to the hand-off to run after the seal has landed. */
  onSeal: () => Promise<() => void>
  onBack: () => void
}) {
  const hintId = useId()
  const reduced = useReducedMotion()
  const pack = useMotionValue(0)
  const flap = useMotionValue(FLAP_OPEN)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    let live = true
    let running: { stop: () => void } | undefined
    const play = async (value: MotionValue<number>, to: number, options: object) => {
      if (!live) return
      const controls = animate(value, to, reduced ? { duration: 0 } : options)
      running = controls
      await controls
    }
    void (async () => {
      await play(pack, 1, { ...PACK, delay: 0.35 })
      await play(flap, FLAP_SHUT, { duration: 0.6, ease: [0.45, 0, 0.2, 1], delay: 0.1 })
      if (live) setReady(true)
    })()
    return () => {
      live = false
      running?.stop()
    }
  }, [pack, flap, reduced])

  const hold = useHold(SEAL_HOLD_MS, () => {
    setError(null)
    void Promise.all([onSeal(), new Promise((r) => setTimeout(r, STAMP_BEAT_MS))]).then(
      ([handOff]) => handOff(),
      (e: Error) => {
        setError(e.message)
        hold.reset()
      },
    )
  })

  const press = useTransform(hold.progress, [0, 1], [1, 0.95])
  const drowsy = useTransform(hold.progress, (p) => 1 - p)
  const stackY = useTransform(pack, [0, 1], ['-62%', '4%'])
  const stackScale = useTransform(pack, [0, 1], [1.12, 0.8])
  const done = hold.state === 'complete'
  const color = SEAL_COLOR[look.color]

  // A full envelope takes a while to upload on a phone.
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setSlow(true), STAMP_BEAT_MS + 1500)
    return () => {
      clearTimeout(t)
      setSlow(false)
    }
  }, [done])

  return (
    <div className="flex flex-col items-center">
      <motion.div style={{ scale: press }} className="mt-44 w-full max-w-[23rem]">
        <EnvelopeFrame look={look}>
          <LayeredEnvelope
            flap={flap}
            inside={
              <motion.div style={{ y: stackY, scale: stackScale }} className="absolute inset-0 m-auto h-[92%] w-[42%]">
                {items.slice(-FAN_MAX).map((item) => (
                  <PackedCard key={item.id} item={item} pack={pack} />
                ))}
              </motion.div>
            }
          />
          {ready && (
            <div className="absolute top-[56%] left-1/2 z-[5] size-32 -translate-x-1/2 -translate-y-1/2">
              {done ? (
                <motion.div initial={{ scale: 1.35 }} animate={{ scale: 1 }} transition={STAMP_SPRING} className="size-full p-[12%]">
                  <Seal shape={look.shape} color={color} mood="asleep" snore className="size-full" />
                </motion.div>
              ) : (
                <motion.button
                  type="button"
                  {...(hold.bind as object)}
                  initial={{ opacity: 0, y: -90, rotate: -40 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                  aria-label="Press and hold to seal"
                  aria-describedby={hintId}
                  className="hold-target relative block size-full rounded-full"
                >
                  <span className="pointer-events-none absolute inset-[12%] block">
                    <Seal shape={look.shape} color={color} openness={drowsy} className="size-full" />
                  </span>
                  <ProgressRing progress={hold.progress} strokeWidth={7} className="pointer-events-none absolute inset-0 size-full" />
                </motion.button>
              )}
            </div>
          )}
        </EnvelopeFrame>
      </motion.div>

      <div className="mt-10 flex min-h-36 w-full max-w-sm flex-col items-center gap-3 text-center">
        <p id={hintId} role="status" className="font-display text-4xl leading-none text-balance">
          {!ready ? 'In it goes' : done ? 'Goodnight!' : hold.state === 'holding' ? 'Shhh' : 'Press and hold to seal'}
        </p>
        {ready && !done && !error && <p className="text-balance">Your seal falls asleep on top and guards it all year.</p>}
        {done && slow && <p role="status" className="text-balance">Still uploading. Keep this page open.</p>}
        {error && <ErrorNote>{error}</ErrorNote>}
        {ready && hold.state === 'idle' && (
          <Button variant="text" onClick={onBack}>
            Go back and change something
          </Button>
        )}
      </div>
    </div>
  )
}

function PackedCard({ item, pack }: { item: Item; pack: MotionValue<number> }) {
  const rotate = useTransform(pack, [0, 1], [tiltFor(item.id, 3), 0])
  return (
    <motion.div style={{ rotate }} className="absolute inset-0">
      <Print kind={item.kind} content={item.content} />
    </motion.div>
  )
}
