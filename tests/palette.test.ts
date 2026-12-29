import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HEX } from '../shared/look'

/** Every color the app draws with lives in shared/look.ts; everything else is an opacity of one. */
const TOKENS = new Set(Object.values(HEX).flatMap((hex) => (hex === HEX.white ? ['ffffff', 'fff'] : [hex.slice(1)])))
const TOKEN_RGB = new Set(
  Object.values(HEX).map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')),
)

const walk = (path: string): string[] =>
  statSync(path).isDirectory() ? readdirSync(path).flatMap((f) => walk(join(path, f))) : [path]

function offPalette(text: string): string[] {
  const found: string[] = []
  for (const [match, hex] of text.matchAll(/(?<![\w&/])#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi)) {
    // #0000 is how the CSS minifier writes `transparent`.
    if (hex !== '0000' && !TOKENS.has(hex!.slice(0, hex!.length > 4 ? 6 : 3).toLowerCase())) found.push(match)
  }
  for (const [match, r, g, b] of text.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)[^)]*\)/gi)) {
    if (!TOKEN_RGB.has(`${r},${g},${b}`)) found.push(match)
  }
  found.push(...(text.match(/\b(?:hsla?|hwb|oklch|lch)\([^)]*\)/gi) ?? []))
  return found
}

const TAILWIND_DEFAULTS =
  /\b(?:bg|text|border|fill|stroke|from|to|via|ring|outline|decoration|accent)-(?:black|(?:gray|slate|zinc|neutral|stone|red|orange|amber|yellow|green|blue|indigo|purple|pink|rose|sky|teal|emerald)-\d{2,3})\b/

describe('palette', () => {
  it.each([...walk('src'), 'index.html', ...walk('public'), 'server/email.ts', 'shared/look.ts'])('%s', (file) => {
    const text = readFileSync(file, 'utf8')
    expect(offPalette(text)).toEqual([])
    expect(text).not.toMatch(TAILWIND_DEFAULTS)
  })

  it('is what the stylesheet declares', () => {
    const css = readFileSync('src/styles/index.css', 'utf8')
    for (const [name, hex] of Object.entries(HEX)) expect(css).toContain(`--color-${name}: ${hex};`)
  })

  it.skipIf(!existsSync('dist/assets'))('built CSS', () => {
    const css = walk('dist/assets').filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('\n')
    expect(css.length).toBeGreaterThan(0)
    // Tailwind declares this default itself; with no ring offsets in use it is never painted.
    const own = css.replace(/(--tw-ring-offset-color(?::|\{[^}]*initial-value:))#fff/g, '$1')
    expect(offPalette(own)).toEqual([])
  })
})
