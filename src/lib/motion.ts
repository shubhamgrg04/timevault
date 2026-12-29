import { hash } from '../../shared/look'

export const STACK_SPRING = { type: 'spring', stiffness: 320, damping: 26 } as const
/** Under-damped so that 1.35 → 1 overshoots to ~0.95 before settling, like a rubber stamp landing. */
export const STAMP_SPRING = { type: 'spring', stiffness: 500, damping: 23 } as const
export const PACK = { duration: 0.45, ease: [0.22, 1, 0.36, 1] } as const

/** How many prints a pile or fan shows. An envelope can hold more; the rest stay tucked in. */
export const FAN_MAX = 5

export const SEAL_HOLD_MS = 1200
export const PEEK_HOLD_MS = 1500
export const BREAK_HOLD_MS = 1500

/** Stable pseudo-random value in [0, 1) for an id, so tilts never change between renders. */
export const hash01 = (id: string) => hash(id) / 4294967296

export const tiltFor = (id: string, max: number) => (hash01(id) * 2 - 1) * max

export const buzz = (pattern: number | number[]) => {
  navigator.vibrate?.(pattern)
}
