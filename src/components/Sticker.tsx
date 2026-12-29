import type { ReactNode } from 'react'
import type { Color } from '../../shared/look'

/** Die-cut label with a white border. */
export function Sticker({ color, className = '', children }: { color: Color | 'ink'; className?: string; children: ReactNode }) {
  return (
    <span
      style={{ background: `var(--color-${color})` }}
      className={`inline-flex items-center gap-1.5 rounded-full border-3 border-white px-3.5 py-1.5 font-bold whitespace-nowrap shadow-sticker ${color === 'ink' ? 'text-white' : 'text-ink'} ${className}`}
    >
      {children}
    </span>
  )
}
