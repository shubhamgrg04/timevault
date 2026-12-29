export function Pager({ index, count, onChange }: { index: number; count: number; onChange: (index: number) => void }) {
  return (
    <div className="flex items-center font-bold">
      <PageButton label="Previous manifestation" flip disabled={index === 0} onClick={() => onChange(index - 1)} />
      <span aria-live="polite" className="min-w-16 text-center tabular-nums">
        {index + 1} / {count}
      </span>
      <PageButton label="Next manifestation" disabled={index === count - 1} onClick={() => onChange(index + 1)} />
    </div>
  )
}

export function PageButton({
  label,
  flip,
  solid,
  className = '',
  ...props
}: {
  label: string
  flip?: boolean
  /** White and larger, for when it's the main way around. */
  solid?: boolean
  className?: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`grid place-items-center rounded-full transition-transform active:scale-90 disabled:opacity-30 ${solid ? 'size-12 bg-white enabled:hover:scale-110 sm:size-16' : 'size-12 bg-ink/10'} ${className}`}
      {...props}
    >
      <svg viewBox="0 0 16 16" className={`fill-none stroke-ink ${solid ? 'size-5 sm:size-6' : 'size-4'} ${flip ? '-scale-x-100' : ''}`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5.5 2.5L11 8l-5.5 5.5" />
      </svg>
    </button>
  )
}
