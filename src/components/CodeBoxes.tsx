import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import type { useCode } from '../lib/useCode'
import { Button } from './ui'

/** One box per digit, what went wrong, and a way to get another code. */
export function CodeBoxes({ entry, autoComplete, children }: { entry: ReturnType<typeof useCode>; autoComplete: 'off' | 'one-time-code'; children?: ReactNode }) {
  const { length, code, state, note } = entry
  const idle = length > 4 ? 'border-ink/20' : 'border-white'
  const box = length > 4 ? 'h-14 min-w-0 flex-1 rounded-xl border-3 text-3xl sm:h-18 sm:text-4xl' : 'h-20 w-15 rounded-2xl border-4 text-5xl sm:h-24 sm:w-18'
  return (
    <>
      <motion.div animate={entry.shake} className={`relative ${length > 4 ? 'w-full max-w-72 sm:max-w-96' : 'w-fit'}`}>
        <input
          ref={entry.input}
          value={code}
          aria-label={`${length}-digit code`}
          inputMode="numeric"
          autoComplete={autoComplete}
          readOnly={state !== 'typing'}
          onChange={(e) => entry.type(e.target.value)}
          // One real field over the drawn boxes, so pasting and backspace just work. 16px stops iOS zooming in.
          className="absolute inset-0 size-full cursor-text text-base opacity-0"
        />
        <div aria-hidden className={`pointer-events-none flex ${length > 4 ? 'gap-1.5 sm:gap-2.5' : 'gap-2.5 sm:gap-3.5'}`}>
          {Array.from({ length }, (_, i) => (
            <span
              key={i}
              className={`grid place-items-center bg-white font-display leading-none transition-colors ${box} ${
                i === Math.min(code.length, length - 1) && state === 'typing' ? 'border-ink' : idle
              }`}
            >
              {code[i] && (
                <motion.span initial={{ scale: 0.3, y: 14 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 18 }}>
                  {code[i]}
                </motion.span>
              )}
            </span>
          ))}
        </div>
      </motion.div>
      <p role={note?.bad ? 'alert' : 'status'} className="mt-5 min-h-12 font-bold text-balance">
        {state === 'checking' ? 'Checking' : note?.text}
      </p>
      <div className={`flex flex-wrap gap-x-6 ${state === 'right' ? 'invisible' : ''}`}>
        <Button variant="text" disabled={state !== 'typing'} onClick={() => void entry.sendAgain()}>
          {state === 'sending' ? 'Sending' : 'Email a new code'}
        </Button>
        {children}
      </div>
    </>
  )
}
