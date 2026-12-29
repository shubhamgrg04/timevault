import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState, type RefObject } from 'react'
import { MAX_NOTE } from '../../shared/limits'
import type { Color } from '../../shared/look'
import { EXAMPLES, nudge } from '../../shared/nudge'
import { STACK_SPRING } from '../lib/motion'

const EXAMPLE_MS = 3200

/** A card you type straight onto. While it's empty, it shows what a good one looks like. */
export function Writer({
  color,
  value,
  field,
  onChange,
  onAdd,
}: {
  color: Color
  value: string
  field: RefObject<HTMLTextAreaElement | null>
  onChange: (value: string) => void
  onAdd: () => void
}) {
  const [turn, setTurn] = useState(0)
  const [vague, specific] = EXAMPLES[turn % EXAMPLES.length]!
  const empty = !value
  useEffect(() => {
    if (!empty) return
    const t = setInterval(() => setTurn((n) => n + 1), EXAMPLE_MS)
    return () => clearInterval(t)
  }, [empty])
  const question = nudge(value)

  return (
    <div
      style={{ background: `var(--color-${color})` }}
      className="relative flex min-h-56 cursor-text flex-col rounded-[2rem] p-5 transition-colors duration-500 focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-ink sm:p-6"
      onClick={() => field.current?.focus()}
    >
      <div className="relative flex-1 font-display text-[2rem] leading-[1.08]">
        {empty && (
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={turn} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.28 }}>
                <span className="relative inline-block font-sans text-lg font-bold text-ink/55">
                  {vague}
                  <motion.span
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 0.45, duration: 0.3 }}
                    className="absolute inset-x-[-3px] top-[54%] h-[3px] origin-left rounded-full bg-ink/70"
                  />
                </span>
                <motion.p initial={{ opacity: 0, x: -10 }} animate={{ opacity: 0.6, x: 0 }} transition={{ ...STACK_SPRING, delay: 0.75 }} className="mt-1">
                  {specific}
                </motion.p>
              </motion.div>
            </AnimatePresence>
          </div>
        )}
        <textarea
          ref={field}
          value={value}
          rows={3}
          maxLength={MAX_NOTE}
          enterKeyHint="done"
          aria-label="Write a manifestation"
          aria-description={`Be specific: “${EXAMPLES[0][1]}” beats “${EXAMPLES[0][0].toLowerCase()}”.`}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            onAdd()
          }}
          className="relative block size-full resize-none bg-transparent outline-none"
        />
      </div>
      <div className="mt-2 flex min-h-12 items-end justify-between gap-3">
        <p role="status" className="self-center font-bold">
          <AnimatePresence mode="wait">
            {question && (
              <motion.span
                key={question}
                initial={{ opacity: 0, scale: 0.7, rotate: -5 }}
                animate={{ opacity: 1, scale: 1, rotate: -1.5 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={STACK_SPRING}
                className="inline-block rounded-2xl rounded-bl-sm bg-white px-3.5 py-1.5"
              >
                {question}
              </motion.span>
            )}
          </AnimatePresence>
        </p>
        <motion.button
          type="button"
          disabled={!value.trim()}
          onClick={onAdd}
          animate={value.trim() ? { scale: 1, opacity: 1 } : { scale: 0.85, opacity: 0.25 }}
          whileTap={{ scale: 0.92 }}
          transition={STACK_SPRING}
          className="min-h-12 shrink-0 rounded-full bg-ink px-6 text-lg font-bold text-white"
        >
          Add
        </motion.button>
      </div>
    </div>
  )
}
