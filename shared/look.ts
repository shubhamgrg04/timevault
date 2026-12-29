/** Everything the product is drawn in. Canvas and email can't read CSS variables, so hex lives here too. */
export const HEX = {
  ink: '#17131f',
  white: '#ffffff',
  tomato: '#ff5a36',
  pink: '#ff9bd6',
  butter: '#ffd23f',
  green: '#2fcf83',
  blue: '#6aa0ff',
  lilac: '#c0a6ff',
} as const

export const COLORS = ['tomato', 'pink', 'butter', 'green', 'blue', 'lilac'] as const
export type Color = (typeof COLORS)[number]

export const SHAPES = ['flower', 'star', 'heart', 'clover', 'burst', 'pebble'] as const
export type Shape = (typeof SHAPES)[number]

export interface Look {
  color: Color
  shape: Shape
}

/** Each envelope color has one seal color that sits well on it. */
export const SEAL_COLOR: Record<Color, Color> = {
  tomato: 'butter',
  pink: 'tomato',
  butter: 'pink',
  green: 'butter',
  blue: 'pink',
  lilac: 'tomato',
}

/** A room to put that envelope in: neither its own color nor its seal's, so both stand out. */
export const BACKDROP: Record<Color, Color> = {
  tomato: 'pink',
  pink: 'butter',
  butter: 'blue',
  green: 'pink',
  blue: 'butter',
  lilac: 'green',
}

export const formatLook = ({ color, shape }: Look) => `${color}.${shape}`

export function parseLook(value: unknown): Look | null {
  if (typeof value !== 'string') return null
  const [color, shape, extra] = value.split('.')
  return extra === undefined && COLORS.includes(color as Color) && SHAPES.includes(shape as Shape)
    ? { color: color as Color, shape: shape as Shape }
    : null
}

export function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

export const colorFor = (id: string): Color => COLORS[hash(id) % COLORS.length]!

export const lookFor = (id: string, stored: string | null): Look =>
  parseLook(stored) ?? {
    color: colorFor(id),
    shape: SHAPES[hash(`${id}.`) % SHAPES.length]!,
  }
