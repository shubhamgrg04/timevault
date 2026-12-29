import { AnimatePresence, motion } from 'framer-motion'
import type { Item } from '../lib/items'
import { STACK_SPRING, tiltFor } from '../lib/motion'
import { Print } from './Print'

/** Everything going in the envelope. Tap a typed one to change it. */
export function ItemGrid({ items, onEdit, onRemove }: { items: Item[]; onEdit: (item: Item) => void; onRemove: (id: string) => void }) {
  return (
    <ul className={`grid gap-x-3 gap-y-4 pt-4 ${items.length > 6 ? 'grid-cols-4 sm:grid-cols-5' : 'grid-cols-3'}`} aria-label="Your manifestations">
      <AnimatePresence mode="popLayout">
        {items.map((item, i) => (
          <motion.li
            key={item.id}
            layout
            initial={{ opacity: 0, y: -60, scale: 1.1 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: tiltFor(item.id, 3) }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={STACK_SPRING}
            className="relative aspect-4/5"
          >
            {item.kind === 'text' ? (
              <button type="button" aria-label={`Edit “${item.content}”`} onClick={() => onEdit(item)} className="block size-full">
                <Print kind="text" content={item.content} />
              </button>
            ) : (
              <Print kind="photo" content={item.content} />
            )}
            <button
              type="button"
              aria-label={`Remove manifestation ${i + 1}`}
              onClick={() => onRemove(item.id)}
              className="absolute -top-5 -right-5 grid size-11 place-items-center"
            >
              <span className="grid size-7 place-items-center rounded-full border-3 border-white bg-ink">
                <svg viewBox="0 0 12 12" className="size-3 stroke-white" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                  <path d="M2 2l8 8M10 2l-8 8" />
                </svg>
              </span>
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}
