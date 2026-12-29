import { useId, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Color } from '../../shared/look'
import { AccountBadge } from './AccountBadge'

const BUTTON =
  'inline-flex min-h-14 items-center justify-center rounded-full px-7 text-lg font-bold transition-transform duration-150 ease-out hover:-rotate-1 hover:scale-[1.03] active:scale-95 disabled:opacity-40 disabled:hover:rotate-0 disabled:hover:scale-100'
const VARIANTS = {
  primary: `${BUTTON} bg-ink text-white`,
  soft: `${BUTTON} bg-ink/10`,
  white: `${BUTTON} bg-white`,
  text: 'inline-flex min-h-11 items-center font-bold whitespace-nowrap underline decoration-2 underline-offset-4 hover:decoration-4',
}
export type Variant = keyof typeof VARIANTS

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" {...props} className={`${VARIANTS[variant]} ${className}`} />
}

export function ButtonLink({ to, variant = 'primary', className = '', children }: { to: string; variant?: Variant; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={`${VARIANTS[variant]} ${className}`}>
      {children}
    </Link>
  )
}

/** Sets `--fit`: the largest phone headline size that keeps the longest word on one line. */
export function fitWords(text: string) {
  const longest = Math.max(1, ...text.split(/\s+/).map((word) => [...word].length))
  return { '--fit': `clamp(2rem, calc((100vw - 2.5rem) / ${(longest * 0.56).toFixed(2)}), 3.75rem)` } as CSSProperties
}

export function Field({ label, hint, className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="block font-bold">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-2 h-15 w-full rounded-2xl border-3 border-ink bg-white px-4 text-lg font-semibold placeholder:text-ink/40 focus:outline-none focus-visible:shadow-[0_5px_0_var(--color-ink)]"
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-ink/70">
          {hint}
        </p>
      )}
    </div>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-2xl bg-ink px-4 py-3 text-left font-semibold text-white">
      {children}
    </p>
  )
}

/**
 * Page shell. `hero` is a full-bleed block of `tone`; without one the whole page takes the
 * tone instead. `flush` lets the content run to the bottom edge.
 */
export function Page({ tone, hero, aside, flush = false, background: custom, children }: { tone?: Color; background?: string; hero?: ReactNode; flush?: boolean; aside?: ReactNode; children?: ReactNode }) {
  const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-8'
  const background = custom ?? (tone && `var(--color-${tone})`)
  const header = (
    <header className={`${wrap} flex min-h-20 items-center justify-between gap-2`}>
      <Link to="/" className="font-display text-3xl leading-none">
        Timevault
      </Link>
      <div className="flex items-center gap-3 sm:gap-5">
        {aside}
        <AccountBadge />
      </div>
    </header>
  )
  return (
    <div className={`flex min-h-dvh flex-col ${flush ? 'overflow-clip' : 'overflow-x-clip'}`} style={hero ? undefined : { background }}>
      {hero ? (
        <div style={{ background }} className="rounded-b-[2.5rem] pb-10 sm:rounded-b-[4rem] sm:pb-14">
          {header}
          <div className={wrap}>{hero}</div>
        </div>
      ) : (
        header
      )}
      <main className={`${wrap} flex flex-1 flex-col ${flush ? '' : 'pb-24'} ${hero ? 'pt-10 sm:pt-14' : ''}`}>{children}</main>
    </div>
  )
}
