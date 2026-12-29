import { useEffect, useRef, type ReactNode } from 'react'

/** Native modal dialog: focus trapping, Escape, and inert background come from the browser. */
export function Dialog({
  label,
  onClose,
  locked = false,
  className = '',
  background,
  children,
}: {
  label: string
  onClose: () => void
  /** Ignore Escape and backdrop clicks, e.g. while an upload is in flight. */
  locked?: boolean
  className?: string
  background?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    // Otherwise the browser rings the first button, as if someone had tabbed to it.
    dialog.focus()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.documentElement.style.overflow = ''
    }
  }, [])

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        if (!locked) onClose()
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !locked) onClose()
      }}
      style={{ background }}
      className={`m-auto max-h-dvh max-w-none overscroll-contain bg-white text-ink outline-none transition-colors duration-500 ${className}`}
    >
      {children}
    </dialog>
  )
}
