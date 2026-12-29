import { motion } from 'framer-motion'
import type { RevealEnvelope } from '../../shared/api'
import { BACKDROP, lookFor } from '../../shared/look'
import { askToOpen, unlock } from '../lib/api'
import { useCode } from '../lib/useCode'
import { CodeBoxes } from './CodeBoxes'
import { Dialog } from './Dialog'
import type { Mood } from './Seal'
import { SealedEnvelope } from './SealedEnvelope'
import { Button } from './ui'

/** Type in the code its owner was emailed. They can read it out, or take the keyboard. */
export function CodeDialog({
  envelope,
  onUnlocked,
  onClose,
}: {
  envelope: Pick<RevealEnvelope, 'id' | 'look' | 'display_name'>
  onUnlocked: () => void
  onClose: () => void
}) {
  const { display_name: name } = envelope
  const look = lookFor(envelope.id, envelope.look)
  const entry = useCode({
    length: 4,
    check: (code) => unlock(envelope.id, code),
    resend: () => askToOpen(envelope.id),
    onRight: onUnlocked,
  })
  const { state, note, code } = entry

  const mood: Mood = state === 'right' ? 'happy' : note?.bad && !code ? 'nope' : 'peeking'
  return (
    <Dialog
      label={`Enter ${name}'s code`}
      onClose={onClose}
      background={`var(--color-${BACKDROP[look.color]})`}
      className="w-[min(100vw-1.5rem,30rem)] overflow-x-hidden overflow-y-auto rounded-[2.25rem]"
    >
      <div className="flex flex-col items-center px-5 pt-4 pb-8 text-center sm:px-10">
        <Button variant="text" className="self-end" onClick={onClose}>
          Close
        </Button>
        <motion.div animate={state === 'right' ? { y: [0, -22, 0, -10, 0], rotate: [0, -5, 5, -2, 0] } : { rotate: -2 }} transition={{ duration: 0.7 }} className="w-44">
          <SealedEnvelope look={look} mood={mood} />
        </motion.div>
        <h2 className="mt-7 max-w-full font-display text-4xl leading-none wrap-anywhere">{state === 'right' ? "That's the one" : `Ask ${name} for the code`}</h2>
        <p className="mt-3 leading-relaxed text-balance">{state === 'right' ? 'Opening it now.' : `We emailed ${name} 4 digits. They work for 10 minutes.`}</p>

        <div className="mt-7 flex flex-col items-center">
          <CodeBoxes entry={entry} autoComplete="off" />
        </div>
      </div>
    </Dialog>
  )
}
