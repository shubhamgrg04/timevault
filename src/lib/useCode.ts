import { useAnimationControls } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { buzz } from './motion'

/** Long enough to enjoy having got it right. */
const RIGHT_MS = 900

/** Everything behind a row of code boxes: checking a full code, saying when it's wrong, and sending another. */
export function useCode({ length, check, resend, onRight }: { length: number; check: (code: string) => Promise<unknown>; resend: () => Promise<unknown>; onRight: () => void }) {
  const [code, setCode] = useState('')
  const [state, setState] = useState<'typing' | 'checking' | 'sending' | 'right'>('typing')
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const shake = useAnimationControls()
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    input.current?.focus()
    return () => {
      alive.current = false
    }
  }, [])

  const submit = async (value: string) => {
    setState('checking')
    setNote(null)
    try {
      await check(value)
      if (!alive.current) return
      setState('right')
      buzz([30, 40, 60])
      setTimeout(() => alive.current && onRight(), RIGHT_MS)
    } catch (e) {
      if (!alive.current) return
      setNote({ text: (e as Error).message, bad: true })
      setCode('')
      setState('typing')
      buzz([12, 30, 12])
      void shake.start({ x: [0, -12, 12, -8, 8, 0], transition: { duration: 0.4 } })
    }
  }

  return {
    length,
    code,
    state,
    note,
    input,
    shake,
    type: (text: string) => {
      const next = text.replace(/\D/g, '').slice(0, length)
      setCode(next)
      if (next) setNote(null)
      if (next.length === length && next !== code) void submit(next)
    },
    sendAgain: async () => {
      setState('sending')
      setNote(null)
      try {
        await resend()
        if (!alive.current) return
        setCode('')
        setNote({ text: "New code sent. Older ones won't work.", bad: false })
      } catch (e) {
        if (alive.current) setNote({ text: (e as Error).message, bad: true })
      } finally {
        if (alive.current) {
          setState('typing')
          input.current?.focus()
        }
      }
    },
  }
}
