import { colorFor } from '../../shared/look'

/** A typed manifestation as a card. The words size themselves to whatever space the card is given. */
export function Note({ text, className = '' }: { text: string; className?: string }) {
  const longest = Math.max(...text.split(/\s+/).map((word) => [...word].length), 1)
  // Percent of the card's width: capped by the longest word, then by how much there is to fit.
  const size = Math.max(6.5, Math.min(24, 84 / (longest * 0.55), Math.sqrt(8600 / ([...text].length * 0.78))))
  return (
    <span style={{ background: `var(--color-${colorFor(text)})` }} className={`@container-size block size-full overflow-hidden ${className}`}>
      <span
        // The height term keeps it fitting in frames wider than the card's natural 4:5.
        style={{ fontSize: `min(${size.toFixed(2)}cqw, ${(size * 0.8).toFixed(2)}cqh)` }}
        className="grid size-full place-items-center p-[0.45em] text-center font-display leading-[1.06] text-balance text-ink wrap-anywhere"
      >
        {text}
      </span>
    </span>
  )
}
