import { HEX, lookFor, parseLook } from '../shared/look'
import { describe, expect, it, vi } from 'vitest'
import { sign, signedImageUrl, verify, verifyImageUrl } from '../server/crypto'
import { makeCode } from '../server/codes'
import { askEmail, loginEmail, sealedEmail, sendEmail } from '../server/email'
import type { Env } from '../server/env'
import { answerKey, hashCode, isAnswerKey, isCode } from '../server/requests'
import { canAccess, cookieAfterSealing, readSession, sessionCookie } from '../server/session'
import { makeSlug } from '../server/slug'
import { cleanBlur, cleanEmail, cleanRevealAt, cleanText, cleanTimeZone, localTime, parseDimensions, sniffMime } from '../server/validate'
import { manifestYear, soloRevealAt } from '../shared/reveal'

const env = { AUTH_SECRET: 'x'.repeat(40) } as Env
const withCookie = (setCookie: string) =>
  new Request('https://t.test/', { headers: { Cookie: setCookie.split(';')[0]! } })

describe('signing', () => {
  it('separates purposes and rejects tampering', async () => {
    const sig = await sign(env.AUTH_SECRET, 'session', 'v')
    expect(await verify(env.AUTH_SECRET, 'session', 'v', sig)).toBe(true)
    expect(await verify(env.AUTH_SECRET, 'image', 'v', sig)).toBe(false)
    expect(await verify(env.AUTH_SECRET, 'session', 'w', sig)).toBe(false)
    expect(await verify(env.AUTH_SECRET, 'session', 'v', '!!')).toBe(false)
  })

  it('refuses to run without a real secret', async () => {
    await expect(sign(undefined, 'session', 'v')).rejects.toThrow('AUTH_SECRET')
    await expect(sign('short', 'session', 'v')).rejects.toThrow('AUTH_SECRET')
  })

  it('expires image URLs after five minutes and binds them to one image', async () => {
    const now = Date.UTC(2027, 0, 1)
    const url = new URL(await signedImageUrl(env, 'img', now), 'https://t.test')
    expect(await verifyImageUrl(env, 'img', url, now + 299_000)).toBe(true)
    expect(await verifyImageUrl(env, 'img', url, now + 301_000)).toBe(false)
    expect(await verifyImageUrl(env, 'other', url, now)).toBe(false)
    url.searchParams.set('exp', '99999999999')
    expect(await verifyImageUrl(env, 'img', url, now)).toBe(false)
  })
})

describe('sessions', () => {
  it('limits a session earned by sealing to that submission', async () => {
    const session = (await readSession(env, withCookie(await cookieAfterSealing(env, null, 'a@b.co', 's1'))))!
    expect(canAccess(session, { id: 's1', email: 'a@b.co' })).toBe(true)
    expect(canAccess(session, { id: 's2', email: 'a@b.co' })).toBe(false)
  })

  it('accumulates scope, and never downgrades a verified session', async () => {
    const scoped = await readSession(env, withCookie(await cookieAfterSealing(env, null, 'a@b.co', 's1')))
    const both = await readSession(env, withCookie(await cookieAfterSealing(env, scoped, 'a@b.co', 's2')))
    expect(both!.scope).toEqual(['s1', 's2'])
    const verified = await readSession(env, withCookie(await sessionCookie(env, 'a@b.co')))
    const after = await readSession(env, withCookie(await cookieAfterSealing(env, verified, 'a@b.co', 's3')))
    expect(after!.scope).toBeUndefined()
  })

  it('rejects a forged cookie', async () => {
    const forged = btoa(JSON.stringify({ email: 'a@b.co', exp: 9e9 }))
    expect(await readSession(env, withCookie(`tf_session=${forged}.AAAA;`))).toBeNull()
  })
})

describe('validation', () => {
  it('cleans text', () => {
    expect(cleanText('  a\r\n b\u202E ', 'Name', 10)).toBe('a b')
    expect(cleanText('👩‍👩‍👧 crew', 'Name', 50)).toBe('👩‍👩‍👧 crew')
    expect(() => cleanText('\n', 'Name', 10)).toThrow('required')
    expect(() => cleanText('abc', 'Name', 2)).toThrow('2 characters')
  })

  it('normalizes and checks emails', () => {
    expect(cleanEmail(' A@B.co ')).toBe('a@b.co')
    for (const bad of ['', 'a', 'a@b', 'a b@c.co', 'a@b.co,c@d.co', 'x <a@b.co>']) expect(() => cleanEmail(bad)).toThrow()
  })

  it('bounds the reveal date', () => {
    const now = Date.UTC(2026, 11, 28)
    expect(cleanRevealAt('2027-12-31T20:00:00-08:00', now)).toBe('2028-01-01T04:00:00.000Z')
    for (const bad of ['nope', undefined, '2026-01-01T00:00:00Z', '2090-01-01T00:00:00Z']) {
      expect(() => cleanRevealAt(bad, now)).toThrow()
    }
  })

  it('trusts bytes over declared types', () => {
    expect(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(sniffMime(new TextEncoder().encode('RIFF1234WEBP'))).toBe('image/webp')
    expect(sniffMime(new TextEncoder().encode('<svg onload='))).toBeNull()
  })

  it('accepts only small raster previews', () => {
    expect(cleanBlur('data:image/webp;base64,AAAA')).toBeTruthy()
    expect(() => cleanBlur('data:image/svg+xml;base64,AAAA')).toThrow()
    expect(() => cleanBlur(`data:image/webp;base64,${'A'.repeat(40_000)}`)).toThrow()
    expect(parseDimensions('1179x2556')).toEqual([1179, 2556])
    expect(parseDimensions('0x-1')).toEqual([null, null])
  })

  it('reads the clock where someone is', () => {
    expect(localTime('2027-12-31T14:30:00.000Z', 'Asia/Kolkata')).toBe(soloRevealAt('2027-02-01T00:00:00Z'))
    expect(localTime('2027-12-31T18:30:00.000Z', 'Asia/Kolkata')).toBe('2028-01-01T00:00:00')
  })

  it('falls back through time zones', () => {
    expect(cleanTimeZone('Mars/Base', 'Asia/Kolkata')).toBe('Asia/Kolkata')
    expect(cleanTimeZone(null)).toBe('UTC')
  })
})

describe('years, slugs, email', () => {
  it('aims at the coming year from November on', () => {
    expect(manifestYear(2026, 11)).toBe(2027)
    expect(manifestYear(2027, 0)).toBe(2027)
    expect(soloRevealAt('2026-12-28T10:00:00.000Z')).toBe('2027-12-31T20:00:00')
  })

  it('makes readable slugs from any name', () => {
    expect(makeSlug('2027 Manifestations!')).toMatch(/^2027-manifestations-[a-z0-9]{4}$/)
    expect(makeSlug('新年')).toMatch(/^vault-[a-z0-9]{4}$/)
  })

  it('escapes names in HTML and stays on palette', () => {
    const mail = sealedEmail({
      groupName: '<img src=x>',
      imageCount: 1,
      revealLabel: 'December 31, 2027',
      revealYear: '2027',
      vaultUrl: 'https://t.test/?a=1&b=2',
    })
    expect(mail.text).not.toContain('token')
    expect(mail.html).not.toContain('<img')
    expect(new Set(mail.html.match(/#[0-9A-Fa-f]{6}\b/g))).toEqual(new Set([HEX.pink, HEX.ink, HEX.white]))
    expect(mail.text).toContain('1 manifestation in')
  })
})

describe('asking to open an envelope', () => {
  it('ties a key to one request', async () => {
    const key = await answerKey(env, 'r1')
    expect(await isAnswerKey(env, 'r1', key)).toBe(true)
    for (const bad of [await answerKey(env, 'r2'), '', undefined, 1]) expect(await isAnswerKey(env, 'r1', bad)).toBe(false)
  })

  it('ties a code to one envelope and one asker', async () => {
    const hash = await hashCode(env, 'envelope', 'asker', '0042')
    expect(await isCode(env, 'envelope', 'asker', '0042', hash)).toBe(true)
    expect(await isCode(env, 'envelope', 'asker', '0043', hash)).toBe(false)
    expect(await isCode(env, 'envelope', 'other', '0042', hash)).toBe(false)
    expect(await isCode(env, 'other', 'asker', '0042', hash)).toBe(false)
  })

  it('always makes four digits', () => {
    const codes = Array.from({ length: 2000 }, () => makeCode(4))
    expect(codes.every((c) => /^\d{4}$/.test(c))).toBe(true)
    expect(codes.some((c) => c.startsWith('0'))).toBe(true)
    expect(makeCode(6)).toMatch(/^\d{6}$/)
  })

  it('keeps the sign-in code out of the subject', () => {
    const mail = loginEmail('004217')
    expect(mail.subject).not.toContain('004217')
    expect(mail.html).toContain('004217')
    expect(mail.text).toContain('Your code: 004217')
  })

  it('escapes the names people typed', () => {
    const mail = askEmail({ asker: '<b>Sam', groupName: '<img src=x>', imageCount: 1, code: '0042', minutes: 10, declineUrl: 'https://t.test/answer?r=1&k=2' })
    expect(mail.html).not.toMatch(/<b>|<img/)
    expect(mail.html).toContain('r=1&amp;k=2')
    expect(mail.text).toContain('https://t.test/answer?r=1&k=2')
    expect(mail.text).toContain('Your code: 0042')
    expect(mail.subject).not.toContain('0042')
  })
})

describe('sending without a Resend key', () => {
  const mail = { to: 'a@b.co', subject: 's', html: '', text: 'secret-link' }

  it('prints locally, but in production reports failure and logs no sign-in link', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await sendEmail({ ...env, APP_BASE_URL: 'http://localhost:5173' }, mail)).toBe(true)
    expect(log).toHaveBeenCalledOnce()
    for (const APP_BASE_URL of ['https://timefold.app', 'http://localhost.evil.example', undefined]) {
      expect(await sendEmail({ ...env, APP_BASE_URL }, mail)).toBe(false)
    }
    expect(log).toHaveBeenCalledOnce()
    expect(JSON.stringify(error.mock.calls)).not.toContain('secret-link')
  })
})

describe('envelope look', () => {
  it('only accepts known colors and shapes', () => {
    expect(parseLook('blue.heart')).toEqual({ color: 'blue', shape: 'heart' })
    for (const bad of [null, '', 'blue', 'ink.heart', 'blue.square', 'blue.heart.x', 'blue.toString']) expect(parseLook(bad)).toBeNull()
  })

  it('gives envelopes sealed before looks existed a stable one', () => {
    expect(lookFor('abc', null)).toEqual(lookFor('abc', null))
    expect(lookFor('abc', 'pink.star')).toEqual({ color: 'pink', shape: 'star' })
  })
})
