import type { Kind } from '../../shared/api'
import { isAllowedMime, MAX_FILE_BYTES, NOTE_MIME } from '../../shared/limits'
import { colorFor, HEX } from '../../shared/look'

/** One manifestation on its way into an envelope. */
export interface Item {
  id: string
  kind: Kind
  file: Blob
  /** The words themselves, or a blob URL for a photo. */
  content: string
  blurDataUrl: string
  width: number
  height: number
}

const BLUR_WIDTH = 32
const RESIZE_ABOVE_WIDTH = 2000
const RESIZE_TO_WIDTH = 1600
const RECOMPRESS_ABOVE_BYTES = 1024 * 1024
/** iPhones silently draw nothing on a canvas larger than this. */
const MAX_CANVAS_PIXELS = 16_000_000

export function rejectReason(file: File): string | null {
  if (!isAllowedMime(file.type)) return `${file.name} isn't a PNG, JPEG or WebP image.`
  if (file.size > MAX_FILE_BYTES) return `${file.name} is over 10 MB.`
  return null
}

const NOTE_WIDTH = 320
const NOTE_HEIGHT = 400

export function prepareNote(text: string): Item {
  const { canvas, ctx } = canvas2d(NOTE_WIDTH, NOTE_HEIGHT)
  ctx.fillStyle = HEX[colorFor(text)]
  ctx.fillRect(0, 0, NOTE_WIDTH, NOTE_HEIGHT)
  // Smudges in place of words, so not even the blurred preview is made from the real thing.
  ctx.fillStyle = HEX.ink
  for (const [y, width] of [[130, 220], [180, 250], [230, 160]] as const) ctx.fillRect((NOTE_WIDTH - width) / 2, y, width, 30)
  return {
    id: crypto.randomUUID(),
    kind: 'text',
    file: new Blob([text], { type: NOTE_MIME }),
    content: text,
    blurDataUrl: makeBlur(canvas),
    width: NOTE_WIDTH,
    height: NOTE_HEIGHT,
  }
}

export async function preparePhoto(file: File): Promise<Item> {
  const bitmap = await createImageBitmap(file)
  try {
    const { blob, width, height } = await optimize(file, bitmap)
    return {
      id: crypto.randomUUID(),
      kind: 'photo',
      file: blob,
      content: URL.createObjectURL(blob),
      blurDataUrl: makeBlur(bitmap),
      width,
      height,
    }
  } finally {
    bitmap.close()
  }
}

function canvas2d(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  ctx.imageSmoothingQuality = 'high'
  return { canvas, ctx }
}

/**
 * Up to 2000px wide and 1 MB, kept byte-for-byte. Wider ones are re-encoded at 1600px; heavier
 * ones at their own size, so that a full envelope of them can still be uploaded in one go.
 */
async function optimize(file: File, bitmap: ImageBitmap) {
  const original = { blob: file as Blob, width: bitmap.width, height: bitmap.height }
  const tooWide = bitmap.width > RESIZE_ABOVE_WIDTH
  if (!tooWide && file.size <= RECOMPRESS_ABOVE_BYTES) return original

  const width = tooWide ? RESIZE_TO_WIDTH : bitmap.width
  const height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width))
  if (width * height > MAX_CANVAS_PIXELS) return original
  const { canvas, ctx } = canvas2d(width, height)
  ctx.drawImage(bitmap, 0, 0, width, height)
  const encode = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85))
  let blob = await encode('image/webp')
  // Safari can't encode WebP and silently hands back a PNG instead.
  if (blob?.type !== 'image/webp') blob = await encode('image/jpeg')
  return blob && (tooWide || blob.size < file.size) ? { blob, width, height } : original
}

function makeBlur(bitmap: ImageBitmap | HTMLCanvasElement): string {
  const width = BLUR_WIDTH
  const height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width))
  const { canvas, ctx } = canvas2d(width, height)
  // Sharp pass first, so the blur's transparent edges have something opaque beneath them.
  ctx.drawImage(bitmap, 0, 0, width, height)
  if ('filter' in ctx) {
    ctx.filter = 'blur(4px)'
    ctx.drawImage(bitmap, -4, -4, width + 8, height + 8)
  } else {
    const pixels = (ctx as CanvasRenderingContext2D).getImageData(0, 0, width, height)
    for (let pass = 0; pass < 3; pass++) boxBlur(pixels.data, width, height, 3)
    ;(ctx as CanvasRenderingContext2D).putImageData(pixels, 0, 0)
  }
  const webp = canvas.toDataURL('image/webp', 0.5)
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.5)
}

/** Three passes of this approximate a gaussian, for browsers without ctx.filter (Safari). */
export function boxBlur(data: Uint8ClampedArray, width: number, height: number, radius: number) {
  const run = (count: number, stride: number, lines: number, lineStride: number) => {
    for (let line = 0; line < lines; line++) {
      const base = line * lineStride
      for (let channel = 0; channel < 4; channel++) {
        const src = Array.from({ length: count }, (_, i) => data[base + i * stride + channel]!)
        for (let i = 0; i < count; i++) {
          let sum = 0
          for (let k = -radius; k <= radius; k++) sum += src[Math.min(count - 1, Math.max(0, i + k))]!
          data[base + i * stride + channel] = sum / (radius * 2 + 1)
        }
      }
    }
  }
  run(width, 4, height, width * 4)
  run(height, width * 4, width, 4)
}
