import { expect, test } from '@playwright/test'
import { createGroup, fillSeal, hold, lastEmail, loginCode, emailCount, makeShot, sealButton, signIn } from './helpers'

test('group: create, seal, wall privacy, locked envelopes, duplicate email', async ({ page, browser }) => {
  const path = await createGroup(page, '2027 Manifestations')
  expect(path).toMatch(/^\/g\/2027-manifestations-[a-z0-9]{4}$/)

  await page.getByRole('button', { name: 'Add Yours' }).click()
  await fillSeal(page, 'Maya', 'maya@example.com', ['Marathon', 'New job', 'Learn piano'])

  const posts: string[] = []
  page.on('request', (r) => r.method() === 'POST' && posts.push(r.url()))
  await hold(page, sealButton(page), 960)
  await page.waitForTimeout(700)
  expect(posts, 'releasing at 80% must send nothing').toEqual([])

  await hold(page, sealButton(page), 1400)
  await expect(page.getByText('Your envelope is in')).toBeVisible()
  expect(posts).toHaveLength(1)
  await expect(page.getByRole('button', { name: /^Maya, 3 manifestations.*Open your vault/ })).toBeVisible()

  const mail = await lastEmail('maya@example.com')
  expect(mail).toContain('Subject: Sealed: 2027 Manifestations on Timevault')
  expect(mail).toContain('3 manifestations')
  expect(mail).toContain('December 31, 2027')
  expect(mail).toContain('BEGIN:VCALENDAR')

  const friend = await (await browser.newContext()).newPage()
  const wall = friend.waitForResponse((r) => r.url().includes('/api/groups/'))
  await friend.goto(path)
  const body = await (await wall).text()
  expect(body).not.toMatch(/maya@example|r2_key|blur_data_url|data:image/)

  await friend.getByRole('button', { name: /^Maya,.*Locked/ }).click()
  await expect(friend.getByText('Sealed until Dec 31, 2027').first()).toBeVisible()
  expect(new URL(friend.url()).pathname).toBe(path)

  await friend.getByRole('button', { name: 'Add Yours' }).click()
  await fillSeal(friend, 'Impostor', 'MAYA@example.com')
  await hold(friend, sealButton(friend), 1400)
  await expect(friend.getByText('You already sealed one here')).toBeVisible()
  await friend.getByRole('button', { name: 'Email me a code' }).click()
  await expect(friend.getByText('We emailed 6 digits to MAYA@example.com.')).toBeVisible()
  expect((await friend.request.get('/api/vault')).status()).toBe(401)
})

test('solo: vault stays blurred until a full hold, and counts peeks', async ({ page }) => {
  await page.goto('/new')
  const badge = page.getByRole('button', { name: /^Signed in as/ })
  await expect(badge).toHaveCount(0)
  await fillSeal(page, 'Theo', 'theo@example.com', ['Move to Lisbon', 'Ship the game'])
  await hold(page, sealButton(page), 1400)
  await expect(page.getByRole('heading', { name: 'Sealed until Dec 31, 2027' })).toBeVisible()

  // Sealing signs you in, and the header says as whom.
  await expect(badge).toHaveText('T')
  const email = page.locator('header').getByText('theo@example.com')
  await expect(email).toHaveCount(0)
  await badge.hover()
  await expect(email).toBeVisible()
  await page.mouse.move(0, 400)
  await expect(email).toHaveCount(0)
  // The same by keyboard, all the way to the way out.
  await page.getByRole('link', { name: 'My Vaults' }).focus()
  await page.keyboard.press('Tab')
  await expect(email).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(email).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(email).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Log Out' })).toBeFocused()
  await page.keyboard.press('Escape')

  const mail = await lastEmail('theo@example.com')
  expect(mail).toContain('Subject: Sealed: Your 2027 Vault')
  expect(mail).toContain('DTSTART:20271231T200000')

  await page.context().clearCookies()
  const requests: string[] = []
  page.on('request', (r) => requests.push(`${r.method()} ${new URL(r.url()).pathname}`))
  expect(mail, 'emails never sign anyone in by themselves').not.toMatch(/token|code:/)
  await page.goto('/vault')
  await signIn(page, 'theo@example.com')
  await expect(page).toHaveURL(/\/vault$/)
  await expect(page.getByText('0 Peeks — Intact')).toBeVisible()
  const thumb = await page.getByAltText('Blurred manifestation').getAttribute('src')
  expect(thumb!.length).toBeLessThan(6000)

  const peekButton = page.getByRole('button', { name: 'Hold to Peek' })
  await hold(page, peekButton, 1200)
  await page.waitForTimeout(700)
  expect(requests.filter((r) => /peek|images/.test(r)), 'no originals or peeks before a full hold').toEqual([])
  await expect(page.getByText('0 Peeks — Intact')).toBeVisible()

  await hold(page, peekButton, 1700)
  await expect(page.getByAltText('Your photo')).toBeVisible()
  await expect(page.getByText('Peeked 1×')).toBeVisible()
  await expect(page.getByText(/First cracked/)).toBeVisible()
  expect(requests.filter((r) => /POST .*peek/.test(r))).toHaveLength(1)
  expect(requests.filter((r) => /images/.test(r))).toHaveLength(2)

  await page.getByRole('button', { name: 'Re-Seal' }).click()
  await expect(page.getByAltText('Your photo')).toHaveCount(0)
  await hold(page, peekButton, 1700)
  await expect(page.getByText('Peeked 2×')).toBeVisible()

  await page.reload()
  await expect(page.getByText('Peeked 2×')).toBeVisible()
  await expect(page.getByAltText('Your photo')).toHaveCount(0)

  await page.getByRole('button', { name: 'Log Out' }).click()
  await expect(page.getByRole('heading', { name: 'Open your vaults' })).toBeVisible()
  await expect(badge).toHaveCount(0)
})

test('keyboard can seal, and an early key release cancels', async ({ page }) => {
  await page.goto('/new')
  await fillSeal(page, 'Kay', 'kay@example.com')
  await sealButton(page).focus()
  await page.keyboard.down('Space')
  await page.waitForTimeout(500)
  await page.keyboard.up('Space')
  await expect(sealButton(page)).toBeVisible()
  await page.keyboard.down('Space')
  await page.waitForTimeout(1400)
  await page.keyboard.up('Space')
  await expect(page.getByRole('heading', { name: /Sealed until/ })).toBeVisible()
})

test("typing someone else's email grants no access to their vault", async ({ page, browser }) => {
  await page.goto('/new')
  await fillSeal(page, 'Owner', 'owner@example.com')
  await hold(page, sealButton(page), 1400)
  await expect(page.getByRole('heading', { name: /Sealed until/ })).toBeVisible()
  const owned = (await (await page.request.get('/api/vault')).json()).submissions[0]

  const attacker = await (await browser.newContext()).newPage()
  await attacker.goto('/new')
  await fillSeal(attacker, 'Mallory', 'owner@example.com')
  await hold(attacker, sealButton(attacker), 1400)
  await expect(attacker.getByRole('heading', { name: /Sealed until/ })).toBeVisible()
  const vault = await (await attacker.request.get('/api/vault')).json()
  expect(vault.verified).toBe(false)
  expect((await (await attacker.request.get('/api/me')).json()).user, "the owner's name stays private").toEqual({ email: 'owner@example.com', name: 'Mallory' })
  expect(vault.submissions.map((s: { display_name: string }) => s.display_name)).toEqual(['Mallory'])
  expect((await attacker.request.post(`/api/submissions/${owned.id}/peek`)).status()).toBe(404)
  expect((await attacker.request.get(`/api/images/${owned.images[0].id}`)).status()).toBe(403)

  const before = await emailCount('owner@example.com')
  await attacker.goto('/vault')
  await attacker.getByRole('button', { name: 'Email me a code' }).click()
  await attacker.getByLabel('6-digit code').pressSequentially(await loginCode('owner@example.com', before))
  await expect(attacker.getByRole('article')).toHaveCount(2)
})

test('files: bad types and extras are refused, oversized widths are shrunk', async ({ page }) => {
  await page.goto('/new')
  const input = page.locator('input[type=file]')
  await input.setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') })
  await expect(page.getByText("notes.pdf isn't a PNG, JPEG or WebP image.")).toBeVisible()
  await input.setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) })
  await expect(page.getByText('huge.png is over 10 MB.')).toBeVisible()
  await input.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('nope') })
  await expect(page.getByText("broken.png couldn't be read as an image.")).toBeVisible()

  const wide = await makeShot(page, 'Wide', 2400, 1500)
  const small = await makeShot(page, 'Small')
  await input.setInputFiles([wide, ...Array.from({ length: 25 }, () => small)])
  await expect(page.getByText(/the extras were left out/)).toBeVisible()
  await expect(page.getByText('25 manifestations', { exact: true })).toBeVisible()
  const widths = await page
    .getByRole('list', { name: 'Your manifestations' })
    .locator('img')
    .evaluateAll((els) => (els as HTMLImageElement[]).map((el) => el.naturalWidth))
  expect(widths).toEqual([1600, ...Array(24).fill(590)])
  await expect(page.getByRole('button', { name: /Or add photos/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Remove manifestation 1', exact: true }).click()
  await expect(page.getByText('24 manifestations', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Or add photos/ })).toBeVisible()
})

test('API rejects what the UI would never send', async ({ request, page }) => {
  expect((await request.post('/api/groups', { data: { name: 'x'.repeat(51), reveal_at: '2027-12-31T20:00:00Z' } })).status()).toBe(400)
  expect((await request.post('/api/groups', { data: { name: 'ok', reveal_at: '2020-01-01T00:00:00Z' } })).status()).toBe(400)
  expect((await request.get('/api/groups/nope')).status()).toBe(404)
  expect((await request.get('/api/vault')).status()).toBe(401)
  expect((await request.post('/api/submissions/x/peek')).status()).toBe(401)
  expect((await request.post('/api/auth/code', { data: { email: 'stranger@example.com' } })).status()).toBe(200)

  await page.goto('/')
  const shot = await makeShot(page, 'x')
  const send = (buffer: Buffer, blur = 'data:image/webp;base64,AAAA') =>
    request.post('/api/submissions', {
      multipart: {
        display_name: 'A',
        email: 'api@example.com',
        'images[]': { name: 'a.png', mimeType: 'image/png', buffer },
        'blur_data_urls[]': blur,
        'dimensions[]': '1x1',
      },
    })
  expect((await send(Buffer.from('<svg onload=alert(1)>'))).status()).toBe(415)
  expect((await send(shot.buffer, 'https://evil.example/x.png')).status()).toBe(400)
  const tooMany = new FormData()
  tooMany.set('display_name', 'A')
  tooMany.set('email', 'many@example.com')
  for (let i = 0; i < 26; i++) tooMany.append('images[]', new Blob([new Uint8Array(shot.buffer)], { type: 'image/png' }), 'a.png')
  expect((await request.post('/api/submissions', { multipart: tooMany })).status()).toBe(400)
  const ok = await send(shot.buffer)
  expect(ok.status()).toBe(201)
  expect(ok.headers()['set-cookie']).toMatch(/^tf_session=.*HttpOnly; Secure; SameSite=Lax; Path=\//)

  const expired = await request.get('/api/auth/verify?token=bogus', { maxRedirects: 0 })
  expect(expired.headers().location).toBe('/vault?link=expired')
})

test('typing: vague ones get a nudge, and words stay sealed like photos do', async ({ page, request }) => {
  await page.goto('/new')
  const card = page.getByLabel('Write a manifestation')
  await card.fill('Travel more')
  await expect(page.getByText('How many trips?')).toBeVisible()
  await card.fill('Do 2 international trips')
  await expect(page.getByText('How many trips?')).toHaveCount(0)
  await card.press('Enter')
  await expect(card).toHaveValue('')
  await card.fill('Run a 5k')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.locator('input[type=file]').setInputFiles([await makeShot(page, 'Vision board')])
  await expect(page.getByText('3 manifestations', { exact: true })).toBeVisible()

  // Tap to change one, and leave the last on the card: it still gets sealed.
  await page.getByRole('button', { name: 'Edit “Run a 5k”' }).click()
  await expect(card).toHaveValue('Run a 5k')
  await card.fill('Run a half marathon')
  await page.getByLabel('Name on the envelope').fill('Writer')
  await page.getByLabel('Email').fill('writer@example.com')
  await page.getByRole('button', { name: 'Ready to Seal' }).click()
  await hold(page, sealButton(page), 1400)
  await expect(page.getByRole('heading', { name: /Sealed until/ })).toBeVisible()

  const vault = await (await page.request.get('/api/vault')).text()
  expect(vault, 'nothing readable before a peek').not.toMatch(/marathon|international/)
  const kinds = JSON.parse(vault).submissions[0].images.map((i: { kind: string }) => i.kind)
  expect(kinds).toEqual(['text', 'photo', 'text'])
  await page.goto('/vault')
  await hold(page, page.getByRole('button', { name: 'Hold to Peek' }), 1700)
  await expect(page.getByText('Do 2 international trips')).toBeVisible()
  await page.getByRole('button', { name: 'Next manifestation' }).click()
  await expect(page.getByAltText('Your photo')).toBeVisible()
  await page.getByRole('button', { name: 'Next manifestation' }).click()
  await page.getByRole('button', { name: 'View full size' }).click()
  await expect(page.getByRole('dialog').getByText('Run a half marathon')).toBeVisible()

  const send = (text: string) =>
    request.post('/api/submissions', {
      multipart: {
        display_name: 'T',
        email: 'typed@example.com',
        'images[]': { name: 'text', mimeType: 'text/plain', buffer: Buffer.from(text) },
        'blur_data_urls[]': 'data:image/webp;base64,AAAA',
        'dimensions[]': '320x400',
      },
    })
  expect((await send('   ')).status()).toBe(400)
  expect((await send('x'.repeat(201))).status()).toBe(400)
  const { id } = await (await send('<script>alert(1)</script>')).json()
  const [image] = (await (await request.post(`/api/submissions/${id}/peek`)).json()).images
  const served = await request.get(image.view_url)
  expect(served.headers()['content-type']).toBe('text/plain; charset=utf-8')
  expect(served.headers()['x-content-type-options']).toBe('nosniff')
})
