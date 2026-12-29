import { animate, useMotionValue, type MotionValue } from 'framer-motion'
import { useCallback, useEffect, useRef, useState, type HTMLAttributes } from 'react'
import { buzz, STACK_SPRING } from './motion'

export type HoldState = 'idle' | 'holding' | 'complete'

export interface Hold {
  progress: MotionValue<number>
  state: HoldState
  /** Return to idle after a completed hold. */
  reset: () => void
  bind: HTMLAttributes<HTMLElement>
}

/**
 * Press-and-hold with mouse, touch, or Space/Enter. `onComplete` fires only when the
 * full duration elapses; any earlier release springs the progress back and does nothing.
 */
export function useHold(durationMs: number, onComplete: () => void): Hold {
  const progress = useMotionValue(0)
  const [state, setState] = useState<HoldState>('idle')
  const current = useRef<HoldState>('idle')
  const frame = useRef(0)
  const complete = useRef(onComplete)
  complete.current = onComplete

  const go = useCallback((next: HoldState) => {
    current.current = next
    setState(next)
  }, [])

  const rewind = useCallback(() => {
    cancelAnimationFrame(frame.current)
    go('idle')
    animate(progress, 0, STACK_SPRING)
  }, [go, progress])

  const cancel = useCallback(() => {
    if (current.current === 'holding') rewind()
  }, [rewind])

  const start = useCallback(() => {
    if (current.current !== 'idle') return
    go('holding')
    buzz(10)
    progress.stop()
    progress.set(0)
    const startedAt = performance.now()
    const tick = () => {
      const p = Math.min(1, (performance.now() - startedAt) / durationMs)
      progress.set(p)
      if (p < 1) {
        frame.current = requestAnimationFrame(tick)
        return
      }
      go('complete')
      buzz([20, 40, 30])
      complete.current()
    }
    frame.current = requestAnimationFrame(tick)
  }, [durationMs, go, progress])

  useEffect(() => {
    // rAF pauses in hidden tabs while the clock runs on, which would finish the hold on return.
    document.addEventListener('visibilitychange', cancel)
    window.addEventListener('blur', cancel)
    return () => {
      document.removeEventListener('visibilitychange', cancel)
      window.removeEventListener('blur', cancel)
      cancelAnimationFrame(frame.current)
    }
  }, [cancel])

  return {
    progress,
    state,
    reset: rewind,
    bind: {
      onPointerDown: (e) => {
        if (e.button !== 0 || !e.isPrimary) return
        e.currentTarget.setPointerCapture(e.pointerId)
        start()
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onContextMenu: (e) => e.preventDefault(),
      onKeyDown: (e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return
        e.preventDefault()
        if (!e.repeat) start()
      },
      onKeyUp: (e) => {
        if (e.key === ' ' || e.key === 'Enter') cancel()
      },
      onBlur: cancel,
    },
  }
}
