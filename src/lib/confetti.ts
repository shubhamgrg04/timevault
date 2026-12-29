import { COLORS, HEX } from '../../shared/look'

/**
 * Confetti on one shared canvas. The canvas is a manual popover so it can sit above modal
 * dialogs, which live in the browser's top layer.
 */
const BRIGHTS = COLORS.map((c) => HEX[c])

type Shape = 'slip' | 'dot' | 'star' | 'streamer'
interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  angle: number
  spin: number
  flip: number
  flipSpeed: number
  shape: Shape
  color: string
  age: number
  life: number
}

const MAX_BITS = 700
const DRAG = 1.9
let bits: Bit[] = []
let canvas: HTMLCanvasElement | null = null
let running = false

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function surface(): CanvasRenderingContext2D | null {
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.setAttribute('popover', 'manual')
    canvas.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100dvh;margin:0;padding:0;border:0;background:transparent;pointer-events:none;z-index:60'
  }
  if (!canvas.isConnected) document.body.append(canvas)
  // Re-showing moves it above any dialog opened since the last burst.
  if (canvas.matches(':popover-open')) canvas.hidePopover()
  canvas.showPopover?.()
  const dpr = Math.min(2, devicePixelRatio)
  canvas.width = innerWidth * dpr
  canvas.height = innerHeight * dpr
  const ctx = canvas.getContext('2d')
  ctx?.scale(dpr, dpr)
  return ctx
}

function add(bit: Omit<Bit, 'angle' | 'spin' | 'flip' | 'flipSpeed' | 'age'>) {
  if (bits.length >= MAX_BITS) return
  bits.push({
    ...bit,
    angle: rand(0, Math.PI * 2),
    spin: rand(-5, 5),
    flip: rand(0, Math.PI * 2),
    flipSpeed: rand(4, 11),
    age: 0,
  })
}

function draw(ctx: CanvasRenderingContext2D, b: Bit) {
  ctx.save()
  ctx.globalAlpha = Math.min(1, (b.life - b.age) * 2.5)
  ctx.translate(b.x, b.y)
  ctx.rotate(b.angle)
  ctx.fillStyle = b.color
  if (b.shape === 'streamer') {
    ctx.strokeStyle = b.color
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i <= 12; i++) ctx.lineTo((i - 6) * b.size * 0.32, Math.sin(i * 0.9 + b.flip) * b.size * 0.3)
    ctx.stroke()
  } else if (b.shape === 'dot') {
    ctx.beginPath()
    ctx.arc(0, 0, b.size * 0.42, 0, Math.PI * 2)
    ctx.fill()
  } else if (b.shape === 'star') {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const r = b.size * (i % 2 ? 0.36 : 0.78)
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    ctx.fill()
  } else {
    // Squashing one axis reads as a slip of paper tumbling in 3D.
    ctx.scale(1, Math.cos(b.flip))
    ctx.beginPath()
    ctx.roundRect(-b.size / 2, -b.size * 0.3, b.size, b.size * 0.6, 3)
    ctx.fill()
  }
  ctx.restore()
}

function play() {
  const ctx = surface()
  if (!ctx || running) return
  running = true
  let last = performance.now()
  const frame = (now: number) => {
    const dt = Math.min(0.04, (now - last) / 1000)
    last = now
    const live = canvas!.getContext('2d')!
    live.clearRect(0, 0, innerWidth, innerHeight)
    bits = bits.filter((b) => b.age < b.life && b.y < innerHeight + 40)
    for (const b of bits) {
      b.age += dt
      b.vx -= b.vx * DRAG * dt
      b.vy += 640 * dt - b.vy * DRAG * dt
      b.x += (b.vx + Math.sin(b.flip * 0.6) * 38) * dt
      b.y += b.vy * dt
      b.angle += b.spin * dt
      b.flip += b.flipSpeed * dt
      draw(live, b)
    }
    if (bits.length) {
      requestAnimationFrame(frame)
    } else {
      running = false
      canvas?.hidePopover?.()
    }
  }
  requestAnimationFrame(frame)
}

const SHAPES: readonly Shape[] = ['slip', 'slip', 'slip', 'dot', 'star', 'streamer']
const sizeOf = (shape: Shape) => (shape === 'streamer' ? rand(14, 24) : rand(10, 20))

/** Bursts out in every direction, mostly in one color. For a seal popping off. */
export function pop(x: number, y: number, color: string) {
  if (calm()) return
  for (let i = 0; i < 60; i++) {
    const a = rand(0, Math.PI * 2)
    const speed = rand(200, 900)
    const shape = pick<Shape>(['dot', 'dot', 'star', 'slip'])
    add({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: sizeOf(shape), shape, color: pick([color, color, ...BRIGHTS]), life: rand(0.7, 1.5) })
  }
  play()
}

/** A popper aimed upward from a point. `amount` is 0–1. */
export function popper(x: number, y: number, amount = 1) {
  if (calm()) return
  for (let i = 0; i < 140 * amount; i++) {
    const a = -Math.PI / 2 + rand(-0.85, 0.85)
    const speed = rand(380, 1300)
    const shape = pick(SHAPES)
    add({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: sizeOf(shape), shape, color: pick(BRIGHTS), life: rand(1.8, 3.4) })
  }
  play()
}

/** Drifting down from above the whole page, in waves. */
export function rain(waves = 4) {
  if (calm()) return
  const wave = (n: number) => {
    for (let i = 0; i < 60; i++) {
      const shape = pick(SHAPES)
      add({ x: rand(0, innerWidth), y: rand(-220, -10), vx: rand(-60, 60), vy: rand(40, 240), size: sizeOf(shape), shape, color: pick(BRIGHTS), life: rand(3, 5.5) })
    }
    play()
    if (n > 1) setTimeout(() => wave(n - 1), 420)
  }
  wave(waves)
}

export function centerOf(el: Element | null): [number, number] {
  if (!el) return [innerWidth / 2, innerHeight / 2]
  const r = el.getBoundingClientRect()
  return [r.left + r.width / 2, r.top + r.height / 2]
}
