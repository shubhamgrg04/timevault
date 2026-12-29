import { motion } from 'framer-motion'
import { COLORS, SEAL_COLOR, SHAPES, type Look } from '../../shared/look'
import { STACK_SPRING } from '../lib/motion'
import { SealedEnvelope } from './SealedEnvelope'
import { Seal } from './Seal'

export function LookPicker({ look, name, onChange }: { look: Look; name: string; onChange: (look: Look) => void }) {
  return (
    <fieldset>
      <legend className="font-bold">Your envelope</legend>
      <motion.div
        key={`${look.color}${look.shape}`}
        initial={{ scale: 0.92, rotate: -4 }}
        animate={{ scale: 1, rotate: -1.5 }}
        transition={STACK_SPRING}
        className="mx-auto my-5 w-64"
      >
        <SealedEnvelope look={look} mood="awake" name={name || 'You'} />
      </motion.div>
      <div className="flex justify-between gap-1" role="group" aria-label="Envelope color">
        {COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            aria-pressed={look.color === color}
            onClick={() => onChange({ ...look, color })}
            style={{ background: `var(--color-${color})` }}
            className={`size-12 rounded-full transition-transform active:scale-90 border-4 ${look.color === color ? 'scale-110 border-ink' : 'border-white hover:scale-110'}`}
          />
        ))}
      </div>
      <div className="mt-4 flex justify-between gap-1" role="group" aria-label="Seal shape">
        {SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            aria-label={shape}
            aria-pressed={look.shape === shape}
            onClick={() => onChange({ ...look, shape })}
            className={`grid size-12 place-items-center rounded-2xl transition-transform active:scale-90 ${look.shape === shape ? 'bg-ink/12' : 'opacity-55 hover:opacity-100'}`}
          >
            <Seal shape={shape} color={SEAL_COLOR[look.color]} mood={look.shape === shape ? 'happy' : 'awake'} className="w-10" />
          </button>
        ))}
      </div>
    </fieldset>
  )
}
