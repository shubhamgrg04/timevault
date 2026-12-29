import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { expect, test, type APIRequestContext } from '@playwright/test'
import { emailCount, loginCode, makeShot } from './helpers'

/** The running server shares this database, so a write can find it locked for a moment. */
function sql(command: string, tries = 3) {
  try {
    execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--local', '--persist-to', '.wrangler/e2e', '--command', command])
  } catch (e) {
    if (tries <= 1 || !/SQLITE_BUSY/.test(String((e as { stderr?: unknown }).stderr))) throw e
    sql(command, tries - 1)
  }
}
const ask = (r: APIRequestContext, email: string) => r.post('/api/auth/code', { data: { email } })
const enter = (r: APIRequestContext, id: string, code: string) => r.post('/api/auth/login', { data: { id, code } })
const not = (code: string) => (code === '111111' ? '222222' : '111111')

async function seal(r: APIRequestContext, shot: Buffer, email: string) {
  const form = new FormData()
  for (const [k, v] of Object.entries({ display_name: 'Nia', email })) form.set(k, v)
  form.append('images[]', new Blob([new Uint8Array(shot)], { type: 'image/png' }), 'a.png')
  form.append('blur_data_urls[]', 'data:image/webp;base64,AAAA')
  form.append('dimensions[]', '590x1278')
  expect((await r.post('/api/submissions', { multipart: form })).status()).toBe(201)
}

test('signing in: a wrong code, a new one, then in', async ({ page }) => {
  const email = 'nia@example.com'
  await page.goto('/vault?link=expired')
  await expect(page.getByText('Sign in with a code instead.')).toBeVisible()
  await seal(page.request, (await makeShot(page, 'Garden')).buffer, email)
  await page.context().clearCookies()
  await page.reload()

  await page.getByLabel('Email').fill('nope')
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await expect(page.getByRole('alert')).toHaveText('Enter a valid email address.')
  let sent = await emailCount(email)
  await page.getByLabel('Email').fill(email)
  await page.keyboard.press('Enter')
  const boxes = page.getByLabel('6-digit code')
  await expect(boxes).toBeFocused()
  const old = await loginCode(email, sent)
  await boxes.pressSequentially(not(old))
  await expect(page.getByRole('alert')).toHaveText("That's not it. 4 tries left.")
  await expect(boxes).toHaveValue('')

  sent = await emailCount(email)
  await page.getByRole('button', { name: 'Email a new code' }).click()
  await expect(page.getByText(/New code sent/)).toBeVisible()
  const fresh = await loginCode(email, sent)
  if (fresh !== old) {
    await boxes.pressSequentially(old)
    await expect(page.getByRole('alert')).toHaveText("That's not it. 4 tries left.")
  }
  // Pasted with a space, the way mail apps like to copy them.
  await boxes.fill(`${fresh.slice(0, 3)} ${fresh.slice(3)}`)
  await expect(page.getByText("You're in")).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your vaults' })).toBeVisible()
  await expect(page.getByRole('button', { name: `Signed in as ${email}` })).toBeVisible()
  expect((await (await page.request.get('/api/vault')).json()).verified).toBe(true)
})

test('codes: one browser, one use, few guesses, and no telling who has vaults', async ({ page, request, playwright, baseURL }) => {
  const email = 'omar@example.com'
  await page.goto('/')
  await seal(request, (await makeShot(page, 'Boat')).buffer, email)
  const other = await playwright.request.newContext({ baseURL })
  const signedIn = async (r: APIRequestContext) => !!(await (await r.get('/api/me')).json()).user

  // Known and unknown emails get the same kind of answer.
  const sent = await emailCount(email)
  const known = await ask(other, email)
  const unknown = await ask(other, 'nobody@example.com')
  expect([known.status(), unknown.status()]).toEqual([200, 200])
  const [{ id }, stranger] = [await known.json(), await unknown.json()]
  expect(Object.keys(stranger)).toEqual(['id'])
  expect(stranger.id).toHaveLength(id.length)
  expect(await (await enter(other, stranger.id, '123456')).json()).toEqual({ error: 'wrong_code', message: "That's not it. 4 tries left." })
  const code = await loginCode(email, sent)
  expect(await emailCount('nobody@example.com')).toBe(0)

  // Someone else asking can neither use this code nor use up its tries.
  const theirs = await (await ask(other, email)).json()
  const burst = await Promise.all(Array.from({ length: 8 }, () => enter(other, theirs.id, code)))
  expect(burst.map((r) => r.status()).sort()).toEqual([400, 400, 400, 400, 410, 410, 410, 410])
  expect(await signedIn(other)).toBe(false)
  for (const bad of ['12345', '', 'abcdef']) expect((await enter(other, id, bad)).status()).toBe(400)

  // Used twice at once, it still signs in only once.
  const twice = await Promise.all([enter(other, id, code), enter(other, id, code)])
  expect(twice.map((r) => r.status()).sort()).toEqual([200, 410])
  expect(await signedIn(other)).toBe(true)
  expect((await enter(request, id, code)).status()).toBe(410)

  // Even all at once, an inbox gets ten codes an hour.
  const flood = await Promise.all(Array.from({ length: 12 }, () => ask(other, email)))
  expect(flood.filter((r) => r.status() === 200)).toHaveLength(8)
  const late = await (await ask(other, 'nobody@example.com')).json()
  sql(`UPDATE login_codes SET expires_at='2026-01-01T00:00:00.000Z' WHERE id='${late.id}'`)
  expect((await enter(other, late.id, '123456')).status()).toBe(410)
  await other.dispose()
})

test('sign-in links from older emails still work', async ({ page }) => {
  const email = 'pia@example.com'
  await page.goto('/')
  await seal(page.request, (await makeShot(page, 'Piano')).buffer, email)
  await page.context().clearCookies()
  const hash = createHash('sha256').update('older-link').digest('hex')
  sql(`INSERT INTO magic_tokens (id, email, token_hash, expires_at) VALUES ('t1', '${email}', '${hash}', '2030-01-01T00:00:00.000Z')`)
  await page.goto('/api/auth/verify?token=older-link')
  await expect(page.getByRole('heading', { name: 'Your vaults' })).toBeVisible()
})
