import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { initials } from '../../shared/initials'
import { signOut, useMe } from '../lib/me'
import { Button } from './ui'

/** Initials of whoever is signed in. Hover, focus or tap for the full email and the way out. */
export function AccountBadge() {
  const me = useMe()
  const [open, setOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const leave = async () => {
    setLeaving(true)
    setError(null)
    try {
      await signOut()
    } catch (e) {
      setError((e as Error).message)
      setLeaving(false)
    }
  }

  if (!me) return null
  return (
    <div
      ref={ref}
      className="relative shrink-0"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
      // Safari reports no target when a button is clicked, which isn't the same as leaving.
      onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <motion.button
        type="button"
        aria-label={`Signed in as ${me.email}`}
        aria-expanded={open}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        whileHover={{ rotate: -8, scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: 'spring', stiffness: 420, damping: 18 }}
        // Touch has no hover, so a tap toggles it. Motion also fakes typeless pointer events for Enter; those don't count.
        onPointerUp={(e) => (e.pointerType === 'touch' || e.pointerType === 'pen') && setOpen((was) => !was)}
        onFocus={(e) => e.target.matches(':focus-visible') && setOpen(true)}
        // Enter and Space arrive as clicks with no pointer behind them.
        onClick={(e) => e.detail === 0 && setOpen(true)}
        className="grid size-11 place-items-center rounded-full bg-ink font-bold text-white"
      >
        {initials(me.name, me.email)}
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.1 } }}
            transition={{ type: 'spring', stiffness: 480, damping: 24 }}
            // Padding, not margin, so the mouse can cross the gap without closing it.
            className="absolute top-full right-0 z-40 w-max max-w-[calc(100vw-2.5rem)] origin-top-right pt-2"
          >
            <div className="rounded-2xl bg-white px-5 pt-3 pb-1.5 text-ink shadow-sticker">
              <p className="font-bold wrap-anywhere">{me.email}</p>
              <Button variant="text" disabled={leaving} onClick={() => void leave()}>
                Log Out
              </Button>
              {error && (
                <p role="alert" className="max-w-60 pb-2 text-sm font-semibold">
                  {error}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
