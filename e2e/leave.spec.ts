import { execFileSync } from 'node:child_process'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { emailCount, makeShot } from './helpers'

const local = ['--local', '--persist-to', '.wrangler/e2e']
const sql = (command: string) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', ...local, '--json', '--command', command], { encoding: 'utf8' }))[0].results
const fileExists = (key: string) => {
  try {
    execFileSync('npx', ['wrangler', 'r2', 'object', 'get', `timefold-originals/${key}`, ...local, '--pipe'], { stdio: 'pipe' })
    return true
  } catch {
    return false
  }
}
const newVault = async (r: APIRequestContext, name: string, ms = 9e9) =>
  (await (await r.post('/api/groups', { data: { name, reveal_at: new Date(Date.now() + ms).toISOString() } })).json()).slug as string

function sealing(shot: Buffer, name: string, email: string, slug?: string) {
  const form = new FormData()
  for (const [k, v] of Object.entries({ display_name: name, email, ...(slug && { group_slug: slug }) })) form.set(k, v)
  for (let i = 0; i < 2; i++) {
    form.append('images[]', new Blob([new Uint8Array(shot)], { type: 'image/png' }), 'a.png')
    form.append('blur_data_urls[]', 'data:image/webp;base64,AAAA')
    form.append('dimensions[]', '590x1278')
  }
  return form
}
const seal = async (page: Page, shot: Buffer, name: string, email: string, slug?: string) => {
  const res = await page.request.post('/api/submissions', { multipart: sealing(shot, name, email, slug) })
  expect(res.status()).toBe(201)
  return (await res.json()).id as string
}

test('leaving takes your envelope, and the last one out takes the vault', async ({ page, browser }) => {
  test.setTimeout(70_000)
  await page.goto('/')
  const shot = (await makeShot(page, 'Garden', 200, 300)).buffer
  const ben = await (await browser.newContext()).newPage()
  const slug = await newVault(page.request, 'Leavers')
  const [ana, bens] = [await seal(page, shot, 'Ana', 'ana-l@example.com', slug), await seal(ben, shot, 'Ben', 'ben-l@example.com', slug)]
  const peeked = await (await page.request.post(`/api/submissions/${ana}/peek`)).json()
  const keys = (id: string) => sql(`SELECT r2_key FROM images WHERE submission_id='${id}'`).map((r: { r2_key: string }) => r.r2_key) as string[]
  const [anaKeys, benKeys] = [keys(ana), keys(bens)]
  expect(fileExists(anaKeys[0]!)).toBe(true)

  // Nobody can remove someone else.
  expect((await ben.request.delete(`/api/submissions/${ana}`)).status()).toBe(404)
  expect((await (await browser.newContext()).request.delete(`/api/submissions/${ana}`)).status()).toBe(401)

  await page.goto(`/g/${slug}`)
  await page.getByRole('button', { name: 'Leave Vault' }).click()
  await expect(page.getByRole('heading', { name: 'Leave Leavers?' })).toBeVisible()
  await expect(page.getByText('the 2 manifestations inside will be gone for good')).toBeVisible()
  await expect(page.getByText(/only one in here/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Stay' }).click()
  await expect(page.getByRole('button', { name: /^Ana,/ })).toBeVisible()
  await page.getByRole('button', { name: 'Leave Vault' }).click()
  await page.getByRole('button', { name: 'Delete and Leave' }).click()
  await expect(page).toHaveURL(/\/vault$/)
  await expect(page.getByText('Nothing sealed yet.')).toBeVisible()

  expect((await page.request.get(peeked.images[0].view_url)).status(), 'even a link that was still good').toBe(404)
  expect(anaKeys.map(fileExists)).toEqual([false, false])
  expect(sql(`SELECT (SELECT COUNT(*) FROM images WHERE submission_id='${ana}') + (SELECT COUNT(*) FROM peeks WHERE submission_id='${ana}') AS n`)).toEqual([{ n: 0 }])
  const wall = await (await ben.request.get(`/api/groups/${slug}`)).json()
  expect(wall.envelopes.map((e: { display_name: string }) => e.display_name)).toEqual(['Ben'])

  // Changing your mind means starting over, but you can.
  await seal(page, shot, 'Ana', 'ana-l@example.com', slug)
  await page.goto('/vault')
  await page.getByRole('button', { name: 'Leave Vault' }).click()
  await page.getByRole('button', { name: 'Delete and Leave' }).click()
  await expect(page.getByText('Nothing sealed yet.')).toBeVisible()

  await ben.goto('/vault')
  await ben.getByRole('button', { name: 'Leave Vault' }).click()
  await expect(ben.getByText("You're the only one in here, so the vault and its link go too.")).toBeVisible()
  await ben.getByRole('button', { name: 'Delete and Leave' }).click()
  await expect(ben.getByText('Nothing sealed yet.')).toBeVisible()
  await ben.goto(`/g/${slug}`)
  await expect(ben.getByRole('heading', { name: 'No vault lives at this link.' })).toBeVisible()
  expect(benKeys.map(fileExists)).toEqual([false, false])
  expect(sql(`SELECT id FROM groups WHERE slug='${slug}'`)).toEqual([])
})

test('leaving on reveal day, while others watch', async ({ page, browser }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  const shot = (await makeShot(page, 'Boat', 200, 300)).buffer
  const watcher = await (await browser.newContext()).newPage()
  const slug = await newVault(page.request, 'Big Day', 3000)
  const [cleo] = [await seal(page, shot, 'Cleo', 'cleo-l@example.com', slug), await seal(watcher, shot, 'Dev', 'dev-l@example.com', slug)]
  await page.waitForTimeout(3000)
  expect((await page.request.post(`/api/submissions/${cleo}/open`)).status()).toBe(200)
  await Promise.all([page.goto(`/g/${slug}`), watcher.goto(`/g/${slug}`)])
  await expect(watcher.getByRole('button', { name: /^Cleo's open envelope/ })).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Leave Vault' }).click()
  await page.getByRole('button', { name: 'Delete and Leave' }).click()
  await expect(page).toHaveURL(/\/vault$/)
  await expect(watcher.getByRole('button', { name: /^Cleo's open envelope/ })).toHaveCount(0, { timeout: 10_000 })

  // Someone with only the link sees it close when the last person goes.
  await page.goto(`/g/${slug}`)
  await expect(page.getByText('Did you seal something here?')).toBeVisible({ timeout: 10_000 })
  await watcher.getByRole('button', { name: 'Leave Vault' }).click()
  await watcher.getByRole('button', { name: 'Delete and Leave' }).click()
  await expect(page.getByRole('heading', { name: 'No vault lives at this link.' })).toBeVisible({ timeout: 15_000 })
})

test('a vault of your own is deleted, and leaving is no way around the limits', async ({ page, browser }) => {
  await page.goto('/')
  const shot = (await makeShot(page, 'Solo', 200, 300)).buffer
  await seal(page, shot, 'Eli', 'eli-l@example.com')
  await page.goto('/vault')
  await page.getByRole('button', { name: 'Delete Vault' }).click()
  await page.getByRole('button', { name: 'Delete for Good' }).click()
  await expect(page.getByText('Nothing sealed yet.')).toBeVisible()

  // Sealing and leaving over and over still only sends ten emails an hour.
  const sent = await emailCount('eli-l@example.com')
  const statuses: number[] = []
  for (let i = 0; i < 11; i++) {
    const res = await page.request.post('/api/submissions', { multipart: sealing(shot, 'Eli', 'eli-l@example.com') })
    statuses.push(res.status())
    if (res.ok()) await page.request.delete(`/api/submissions/${(await res.json()).id}`)
  }
  expect(statuses).toEqual([...Array(9).fill(201), 429, 429])
  await expect.poll(() => emailCount('eli-l@example.com')).toBe(sent + 9)

  // Leaving as a friend seals: the vault survives with them in it, or they hear it's gone.
  const friend = (await browser.newContext()).request
  for (let i = 0; i < 6; i++) {
    const slug = await newVault(page.request, `Race ${i}`)
    const mine = await seal(page, shot, 'Fay', `fay${i}-l@example.com`, slug)
    const [left, joined] = await Promise.all([
      page.request.delete(`/api/submissions/${mine}`),
      friend.post('/api/submissions', { multipart: sealing(shot, 'Gus', `gus${i}-l@example.com`, slug) }),
    ])
    const { vault_deleted } = await left.json()
    const wall = await friend.get(`/api/groups/${slug}`)
    expect([joined.status(), wall.status(), vault_deleted]).toEqual(joined.ok() ? [201, 200, false] : [404, 404, true])
  }
})
