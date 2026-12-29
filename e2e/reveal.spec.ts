import { execFileSync } from 'node:child_process'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { hold, lastEmail, makeShot, signIn } from './helpers'

async function sealByApi(context: BrowserContext, shots: Buffer[], fields: Record<string, string>) {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.set(k, v)
  for (const s of shots) {
    form.append('images[]', new Blob([new Uint8Array(s)], { type: 'image/png' }), 'a.png')
    form.append('blur_data_urls[]', 'data:image/webp;base64,AAAA')
    form.append('dimensions[]', '590x1278')
  }
  const res = await context.request.post('/api/submissions', { multipart: form })
  expect(res.status()).toBe(201)
  return (await res.json()) as { id: string }
}

const breakSeal = (page: Page) => page.getByRole('button', { name: 'Press and hold to wake it up' })
const stamp = (page: Page, name: string) =>
  page.getByRole('group', { name: 'How did this one turn out?' }).getByRole('button', { name })

test('group reveal: countdown, breaking seals, stamping, live updates, privacy', async ({ browser }) => {
  test.setTimeout(80_000) // Three people, a real countdown, and every animation.
  const [mayaCtx, theoCtx, strangerCtx] = await Promise.all([0, 1, 2].map(() => browser.newContext()))
  const [maya, theo, stranger] = await Promise.all([mayaCtx!, theoCtx!, strangerCtx!].map((c) => c.newPage()))
  await maya!.goto('/')
  const shots = [await makeShot(maya!, 'Marathon'), await makeShot(maya!, 'New job')].map((s) => s.buffer)

  const created = await mayaCtx!.request.post('/api/groups', {
    data: { name: 'Reveal crew', reveal_at: new Date(Date.now() + 9000).toISOString() },
  })
  const { slug } = await created.json()
  const mine = await sealByApi(mayaCtx!, shots, { group_slug: slug, display_name: 'Maya', email: 'maya-r@example.com' })
  await sealByApi(theoCtx!, shots.slice(0, 1), { group_slug: slug, display_name: 'Theo', email: 'theo-r@example.com' })

  // Nothing opens early, even for its owner.
  expect((await mayaCtx!.request.post(`/api/submissions/${mine.id}/open`)).status()).toBe(403)
  expect((await mayaCtx!.request.get(`/api/groups/${slug}/reveal`)).status()).toBe(403)

  await Promise.all([maya!.goto(`/g/${slug}`), theo!.goto(`/g/${slug}`)])
  await expect(maya!.getByRole('timer', { name: /^\d+ seconds$/ })).toBeVisible({ timeout: 10_000 })
  await expect(maya!.getByText('Your turn, Maya')).toBeVisible({ timeout: 15_000 })
  await expect(theo!.getByText('Your turn, Theo')).toBeVisible()

  // Reveal day alone exposes nothing: Maya hasn't opened hers yet.
  const before = await (await theoCtx!.request.get(`/api/groups/${slug}/reveal`)).json()
  expect(before.envelopes.map((e: { images: unknown[] }) => e.images)).toEqual([[], []])
  expect(JSON.stringify(before)).not.toContain('@example.com')

  await maya!.getByRole('button', { name: 'Open Your Envelope', exact: true }).click()
  const opens: string[] = []
  maya!.on('request', (r) => r.url().endsWith('/open') && opens.push(r.url()))
  await maya!.waitForTimeout(900)
  await hold(maya!, breakSeal(maya!), 1100)
  await maya!.waitForTimeout(500)
  expect(opens, 'letting go early keeps it sealed').toEqual([])
  await hold(maya!, breakSeal(maya!), 1750)
  await expect(maya!.getByText('1 of 2', { exact: true })).toBeVisible({ timeout: 10_000 })

  // Theo sees it happen without reloading.
  await expect(theo!.getByText('Maya just opened up')).toBeVisible({ timeout: 8000 })

  // A failed save keeps the card so the stamp isn't silently lost.
  await maya!.route('**/verdict', (r) => r.abort(), { times: 1 })
  await stamp(maya!, 'Came true').click()
  await expect(maya!.getByRole('alert')).toBeVisible()
  await expect(maya!.getByText('1 of 2', { exact: true })).toBeVisible()

  await stamp(maya!, 'Came true').click()
  await expect(maya!.getByText('2 of 2', { exact: true })).toBeVisible({ timeout: 6000 })
  await stamp(maya!, 'Not this year').click()
  await expect(maya!.getByText('1 of 2 came true.')).toBeVisible({ timeout: 6000 })
  await expect(maya!.getByText('And you never peeked. Iron will.')).toBeVisible()
  await maya!.getByRole('button', { name: 'See Everyone Else' }).click()

  const card = theo!.getByRole('button', { name: /^Maya's open envelope\. Came true: 1, Halfway: 0, Not this year: 1/ })
  await card.click({ timeout: 8000 })
  await expect(theo!.getByAltText('Manifestation 1 from Maya')).toBeVisible()
  await expect(theo!.getByRole('group', { name: 'How did this one turn out?' })).toHaveCount(0)
  await theo!.getByRole('button', { name: 'Close' }).click()

  const room = await (await theoCtx!.request.get(`/api/groups/${slug}/reveal`)).json()
  const mayaImage = room.envelopes[0].images[0].id
  const forged = await theoCtx!.request.post(`/api/images/${mayaImage}/verdict`, { data: { verdict: 'missed' } })
  expect(forged.status(), "you can't stamp someone else's manifestation").toBe(404)

  // The link alone shows scores but no pictures, and offers a way in for people who sealed.
  const outside = await (await strangerCtx!.request.get(`/api/groups/${slug}/reveal`)).json()
  expect(outside.is_member).toBe(false)
  expect(outside.envelopes[0].images.every((i: { view_url: unknown }) => i.view_url === null)).toBe(true)
  await stranger!.goto(`/g/${slug}`)
  await signIn(stranger!, 'theo-r@example.com')
  await expect(stranger!.getByText('Your turn, Theo')).toBeVisible({ timeout: 8000 })
  await expect(stranger!).toHaveURL(new RegExp(`/g/${slug}$`))

  // Logging out takes what was on screen with it, for whoever holds the device next.
  const prints = stranger!.getByRole('button', { name: /^Maya's open envelope/ }).locator('img')
  await expect(prints.first()).toBeVisible()
  await stranger!.getByRole('button', { name: /^Signed in as theo-r@/ }).hover()
  await stranger!.getByRole('button', { name: 'Log Out' }).click()
  await expect(stranger!.getByText('Did you seal something here?')).toBeVisible()
  await expect(stranger!.getByRole('button', { name: /^Signed in as/ })).toHaveCount(0)
  await expect(prints).toHaveCount(0)
  expect((await strangerCtx!.request.get('/api/vault')).status()).toBe(401)

  await theo!.getByRole('button', { name: 'Open Your Envelope', exact: true }).click()
  await theo!.waitForTimeout(900)
  await hold(theo!, breakSeal(theo!), 1750)
  await stamp(theo!, 'Halfway').click({ timeout: 10_000 })
  await expect(theo!.getByText('Halfway still counts.')).toBeVisible({ timeout: 6000 })
  await theo!.getByRole('button', { name: 'See Everyone Else' }).click()
  await expect(theo!.getByText("That's everyone.")).toBeVisible({ timeout: 8000 })
  await expect(maya!.getByText("That's everyone.")).toBeVisible({ timeout: 8000 })
  await expect(maya!.getByText(/Together, 1 of 3 came true/)).toBeVisible()

  // Changed your mind? Your own stamps stay editable.
  await maya!.getByRole('button', { name: /^Maya's open envelope/ }).click()
  const next = maya!.getByRole('button', { name: 'Next manifestation' })
  await expect(next).toBeInViewport({ ratio: 1 })
  const shown = (n: number) => expect(maya!.getByRole('dialog').getByText(`${n} of 2`, { exact: true })).toBeVisible()
  await maya!.keyboard.press('ArrowRight')
  await shown(2)
  await maya!.keyboard.press('ArrowRight') // Nothing past the last one.
  await shown(2)
  await maya!.keyboard.press('ArrowLeft')
  await shown(1)
  await next.click()
  await shown(2)
  await stamp(maya!, 'Halfway').click()
  await expect(stamp(maya!, 'Halfway')).toHaveAttribute('aria-pressed', 'true')
  await maya!.getByRole('button', { name: 'Close' }).click()
  await expect(maya!.getByRole('button', { name: /^Maya's.*Came true: 1, Halfway: 1, Not this year: 0/ })).toBeVisible()
})

test('solo reveal happens in the vault once the date passes', async ({ page, context }) => {
  await page.goto('/')
  const shot = (await makeShot(page, 'Lisbon')).buffer
  const { id } = await sealByApi(context, [shot], { display_name: 'Solo', email: 'solo-r@example.com' })
  expect((await context.request.post(`/api/submissions/${id}/open`)).status()).toBe(403)
  // Backdate it so its Dec 31 is already behind us.
  execFileSync('npx', [
    'wrangler', 'd1', 'execute', 'DB', '--local', '--persist-to', '.wrangler/e2e',
    '--command', `UPDATE submissions SET created_at='2025-02-01T00:00:00.000Z' WHERE id='${id}'`,
  ])
  await page.goto('/vault')
  await expect(page.getByRole('button', { name: 'Hold to Peek' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Open Your Envelope' }).click()
  await page.waitForTimeout(900)
  await hold(page, breakSeal(page), 1750)
  await stamp(page, 'Came true').click({ timeout: 10_000 })
  await expect(page.getByText('It came true.')).toBeVisible({ timeout: 6000 })
  await page.getByRole('button', { name: 'Back to My Vaults' }).click()
  await expect(page.getByRole('button', { name: /^Solo's open envelope\. Came true: 1/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Invite Friends' })).toHaveCount(0)
  const late = await context.request.post(`/api/submissions/${id}/invite`, { data: { name: 'Too late', reveal_at: new Date(Date.now() + 9e8).toISOString() } })
  expect(late.status(), 'an open envelope stays private').toBe(409)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Solo's open envelope\. Came true: 1/ })).toBeVisible()
})

test('asking to open: only the emailed code unlocks it, and the owner can say no', async ({ browser }) => {
  test.setTimeout(70_000)
  const [samCtx, taraCtx, outsiderCtx, ownerCtx] = await Promise.all([0, 1, 2, 3].map(() => browser.newContext()))
  const sam = await samCtx!.newPage()
  await sam.goto('/')
  const shot = (await makeShot(sam, 'Garden')).buffer
  const newGroup = async (reveal_at: number) =>
    (await (await samCtx!.request.post('/api/groups', { data: { name: 'One screen', reveal_at: new Date(reveal_at).toISOString() } })).json()).slug as string
  const [slug, later] = [await newGroup(Date.now() + 5000), await newGroup(Date.now() + 86_400_000)]
  await sealByApi(samCtx!, [shot], { group_slug: slug, display_name: 'Sam', email: 'sam-ask@example.com' })
  const tara = await sealByApi(taraCtx!, [shot, shot], { group_slug: slug, display_name: 'Tara', email: 'tara-ask@example.com' })
  await sealByApi(outsiderCtx!, [shot], { group_slug: later, display_name: 'Out', email: 'out-ask@example.com' })
  const ask = (c: BrowserContext | undefined) => c!.request.post(`/api/submissions/${tara.id}/ask`)
  expect((await ask(samCtx)).status(), 'not before reveal day').toBe(403)
  await taraCtx!.request.post(`/api/submissions/${tara.id}/peek`)

  await sam.goto(`/g/${slug}`)
  await sam.getByRole('button', { name: 'Ask Tara to let you open it' }).click({ timeout: 15_000 })
  const code = sam.getByLabel('4-digit code')
  await expect(code).toBeFocused()
  expect((await ask(samCtx)).status(), 'one email at a time').toBe(429)
  expect((await ask(outsiderCtx)).status(), 'only people in the group').toBe(404)
  const open = () => samCtx!.request.post(`/api/submissions/${tara.id}/open`)
  const guess = (c: BrowserContext | undefined, value: unknown) => c!.request.post(`/api/submissions/${tara.id}/unlock`, { data: { code: value } })
  expect((await open()).status(), 'asking is not permission').toBe(404)

  // Makes the last email old enough to send another.
  const age = (set: string) =>
    execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--local', '--persist-to', '.wrangler/e2e', '--command',
      `UPDATE open_requests SET ${set} WHERE submission_id='${tara.id}'`])
  const old = "sent_at='2026-01-01T00:00:00.000Z'"
  const latest = async () => {
    const mail = await lastEmail('tara-ask@example.com')
    const digits = /Your code: (\d{4})/.exec(mail)![1]!
    return { mail, digits, wrong: digits === '1111' ? '2222' : '1111' }
  }
  const first = await latest()
  expect(first.mail).toContain('Sam wants to open your envelope')
  await code.pressSequentially(first.wrong)
  await expect(sam.getByText("That's not it. 4 tries left.")).toBeVisible()
  await expect(code).toHaveValue('')
  expect((await guess(samCtx, 1234)).status()).toBe(400)
  expect((await guess(outsiderCtx, first.digits)).status(), 'the code only works for whoever asked').toBe(404)
  // Guessing in bulk burns the code, after which even the right one fails.
  const burst = await Promise.all(Array.from({ length: 8 }, () => guess(samCtx, first.wrong)))
  expect(burst.filter((r) => r.status() === 400)).toHaveLength(3)
  expect((await guess(samCtx, first.digits)).status()).toBe(410)

  age(old)
  expect((await ask(samCtx)).status()).toBe(200)
  age("code_expires_at='2026-01-01T00:00:00.000Z'")
  expect((await guess(samCtx, (await latest()).digits)).status(), 'codes expire').toBe(410)

  // Saying no, from a browser that has never signed in, like the mail app on Tara's phone.
  const link = /http\S+\/answer\?r=([\w-]+)&k=([\w-]+)/.exec(first.mail)!
  const answer = (data: object) => ownerCtx!.request.post(`/api/requests/${link[1]}`, { data })
  expect((await answer({ key: 'forged', decline: true })).status()).toBe(404)
  expect((await answer({ key: link[2], approve: true })).status(), 'the link cannot say yes').toBe(400)
  const owner = await ownerCtx!.newPage()
  await owner.goto(link[0])
  await owner.getByRole('button', { name: 'Say No' }).click()
  await expect(owner.getByText('It stays sealed.')).toBeVisible()
  await expect(sam.getByText('Tara said no').first()).toBeVisible({ timeout: 8000 })
  await expect(code).toHaveCount(0)
  expect((await ask(samCtx)).status(), 'no means no more emails').toBe(409)
  await owner.getByRole('button', { name: 'Let Them Ask Again' }).click()
  await expect(owner.getByRole('heading', { name: 'Sam wants to open your envelope' })).toBeVisible()
  expect((await ownerCtx!.cookies()).length, 'answering signs nobody in').toBe(0)

  await sam.getByRole('button', { name: 'Ask Tara to let you open it' }).click({ timeout: 8000 })
  await expect(code).toBeFocused()
  const last = await latest()
  await code.pressSequentially(last.digits)
  // Straight into the ceremony.
  await expect(sam.getByText("will see Tara's manifestations")).toBeVisible()
  await sam.waitForTimeout(1000)
  await hold(sam, breakSeal(sam), 1750)
  await stamp(sam, 'Came true').click({ timeout: 10_000 })
  await expect(sam.getByText('2 of 2', { exact: true })).toBeVisible({ timeout: 6000 })
  await stamp(sam, 'Halfway').click()
  await expect(sam.getByText('1 of 2 came true.')).toBeVisible({ timeout: 6000 })
  await expect(sam.getByText(/peeked/)).toHaveCount(0)

  const opened = await (await open()).json()
  expect(opened.peek_count, 'peeks stay between Tara and the vault').toBeNull()
  expect((await samCtx!.request.post(`/api/submissions/${tara.id}/peek`)).status()).toBe(404)
  await owner.reload()
  await owner.getByRole('button', { name: 'Take back my yes' }).click()
  await expect(owner.getByText('Your envelope is already open.')).toBeVisible()
  const change = await samCtx!.request.post(`/api/images/${opened.images[0].id}/verdict`, { data: { verdict: 'missed' } })
  expect(change.status()).toBe(404)
})
