import { AnimatePresence, motion, useReducedMotion, useTransform } from 'framer-motion'
import type { VaultImage } from '../../shared/api'
import { SEAL_COLOR, type Look } from '../../shared/look'
import type { Hold } from '../lib/useHold'
import { Note } from './Note'
import { ProgressRing } from './ProgressRing'
import { Seal } from './Seal'

/** Photos can be extremely tall; frames stay in a sane range and the viewer shows the rest. */
const frameRatio = (image: VaultImage) =>
  Math.min(1.7, Math.max(0.6, image.width && image.height ? image.width / image.height : 0.6))

/**
 * One framed manifestation. Until `content` exists the only pixels in the page are the
 * 32px thumbnail, so nothing readable can leak during the hold.
 */
export function BlurredCard({
  image,
  look,
  content,
  hold,
  loading,
  onOpen,
}: {
  image: VaultImage
  look: Look
  content: string | null
  hold: Hold
  loading: boolean
  onOpen: () => void
}) {
  const reduced = useReducedMotion()
  const scale = useTransform(hold.progress, [0, 1], [1, 0.985])
  // Tremor grows with the hold and is zero at rest.
  const x = useTransform(hold.progress, (p) => (reduced ? 0 : Math.sin(p * 90) * p * 1.4))
  const caption = useTransform(hold.progress, [0, 0.15], [0, 1])
  const ratio = frameRatio(image)

  return (
    <motion.div
      style={{ scale, x, aspectRatio: ratio, width: `min(100%, calc(64dvh * ${ratio}))` }}
      className="relative mx-auto min-h-56 overflow-hidden rounded-[1.75rem] border-6 border-white bg-white"
    >
      <img
        src={image.blur_data_url}
        alt="Blurred manifestation"
        draggable={false}
        className="absolute inset-0 size-full scale-110 object-cover object-top blur-md"
      />
      <AnimatePresence>
        {content && (
          <motion.button
            key="full"
            type="button"
            onClick={onOpen}
            aria-label="View full size"
            initial={{ opacity: 0, filter: 'blur(24px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(24px)' }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 cursor-zoom-in"
          >
            {image.kind === 'text' ? (
              <Note text={content} />
            ) : (
              <img src={content} alt="Your photo" className="size-full object-cover object-top" />
            )}
          </motion.button>
        )}
        {!content && (
          <motion.div
            key="veil"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 grid place-items-center bg-white/20 backdrop-blur-lg"
          >
            <div className="flex flex-col items-center px-4">
              <Seal
                shape={look.shape}
                color={SEAL_COLOR[look.color]}
                mood={loading || hold.state !== 'idle' ? 'shocked' : 'asleep'}
                snore
                className="mb-6 w-28"
              />
              <motion.button
                type="button"
                {...(hold.bind as object)}
                disabled={loading}
                animate={loading ? { opacity: [1, 0.55, 1] } : { opacity: 1 }}
                transition={loading ? { repeat: Infinity, duration: 0.9 } : { duration: 0.15 }}
                className="hold-target flex min-h-14 items-center gap-3 rounded-full bg-ink py-2 pr-6 pl-2.5 text-lg font-bold text-white"
              >
                <span className="relative grid size-10 place-items-center rounded-full bg-white">
                  <ProgressRing progress={hold.progress} strokeWidth={14} className="pointer-events-none size-9" />
                </span>
                {loading ? 'Waking it up' : 'Hold to Peek'}
              </motion.button>
              <motion.p
                style={{ opacity: caption }}
                className="mt-3 max-w-60 rounded-2xl bg-white px-3 py-2 text-center text-sm font-bold"
              >
                Releasing cancels. Completing adds +1 to your peek count.
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
