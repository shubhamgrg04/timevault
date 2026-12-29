import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Envelope } from '../../shared/api'
import { lookFor } from '../../shared/look'
import { longDate, plural, shortDate } from '../lib/dates'
import { buzz, STACK_SPRING, tiltFor } from '../lib/motion'
import { SealedEnvelope } from './SealedEnvelope'
import { Sticker } from './Sticker'

export function EnvelopeCard({ envelope, revealAt, index, justSealed }: { envelope: Envelope; revealAt: string; index: number; justSealed: boolean }) {
  const navigate = useNavigate()
  const shake = useAnimationControls()
  const [poked, setPoked] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const lockedText = `Sealed until ${longDate(revealAt)}`
  const tilt = (index % 2 ? 1 : -1) * (1 + Math.abs(tiltFor(envelope.id, 1)))

  const onClick = () => {
    if (envelope.is_mine) {
      navigate('/vault')
      return
    }
    buzz([12, 30, 12])
    void shake.start({ x: [0, -5, 5, -3, 3, 0], transition: { duration: 0.3 } })
    setPoked(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setPoked(false), 1800)
  }

  return (
    <motion.li
      initial={justSealed ? { opacity: 0, y: -260, scale: 1.25, rotate: 14 } : { opacity: 0, y: 30, rotate: tilt * 4 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: tilt }}
      transition={justSealed ? { type: 'spring', stiffness: 210, damping: 14, delay: 0.2 } : { ...STACK_SPRING, delay: Math.min(index, 8) * 0.05 }}
    >
      <motion.button
        type="button"
        animate={shake}
        whileHover={{ y: -8, rotate: -tilt }}
        onClick={onClick}
        aria-label={`${envelope.display_name}, ${plural(envelope.image_count, 'manifestation')}, sealed ${shortDate(envelope.created_at)}. ${envelope.is_mine ? 'Open your vaults' : 'Locked'}`}
        className="relative block w-full"
      >
        <SealedEnvelope
          look={lookFor(envelope.id, envelope.look)}
          mood={poked ? 'nope' : 'asleep'}
          name={envelope.display_name}
          note={`${plural(envelope.image_count, 'manifestation')}, ${shortDate(envelope.created_at)}`}
        />
        {envelope.is_mine && (
          <span className="absolute -top-3 -right-2 rotate-6">
            <Sticker color="ink">You</Sticker>
          </span>
        )}
        <AnimatePresence>
          {poked && (
            <motion.span
              initial={{ opacity: 0, y: 20, scale: 0.5, rotate: 8 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: -4 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ type: 'spring', stiffness: 520, damping: 18 }}
              className="absolute inset-x-0 top-[-6%] flex justify-center"
            >
              <Sticker color="ink">{lockedText}</Sticker>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      <span role="status" className="sr-only">
        {poked ? lockedText : ''}
      </span>
    </motion.li>
  )
}
