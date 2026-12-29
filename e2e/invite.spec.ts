import { expect, test, type Page } from '@playwright/test'
import { emailCount, fillSeal, hold, lastEmail, sealButton } from './helpers'

async function sealAlone(page: Page, name: string, email: string) {
  await page.goto('/')
  await page.getByRole('link', { name: 'Create a Vault' }).click()
  await expect(page.getByRole('button', { name: 'Invite friends first' })).toBeVisible()
  await fillSeal(page, name, email)
  await hold(page, sealButton(page), 1400)
  await expect(page.getByRole('heading', { name: /Sealed until/ })).toBeVisible()
}

test('one vault: seal alone, then let friends in', async ({ page, browser }) => {
  await sealAlone(page, 'Ines', 'ines@example.com')
  const { id } = (await (await page.request.get('/api/vault')).json()).submissions[0]
  const invite = { data: { name: 'Hijack', reveal_at: new Date(Date.now() + 9e9).toISOString() } }

  // Only whoever sealed it can open it up to others.
  const friend = await (await browser.newContext()).newPage()
  expect((await friend.request.post(`/api/submissions/${id}/invite`, invite)).status()).toBe(401)
  await sealAlone(friend, 'Jo', 'jo@example.com')
  expect((await friend.request.post(`/api/submissions/${id}/invite`, invite)).status()).toBe(404)
  // Not even someone who typed the same email.
  await sealAlone(friend, 'Fake', 'ines@example.com')
  expect((await friend.request.post(`/api/submissions/${id}/invite`, invite)).status()).toBe(404)
  const mails = await emailCount('ines@example.com')

  await page.getByRole('button', { name: 'Invite Friends' }).click()
  await expect(page.getByText(/what's inside only after you open it/)).toBeVisible()
  await page.getByRole('button', { name: 'Get the Link' }).click()
  await expect(page.getByRole('alert')).toHaveText('Give your vault a name.')
  await page.getByLabel('Vault name').fill('The Lisbon Crew')
  await page.getByRole('button', { name: 'Get the Link' }).click()
  await page.waitForURL(/\/g\/the-lisbon-crew-/)
  await expect(page.getByText('Friends can join now')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Ines, 1 manifestation,.*Open your vault/ })).toBeVisible()
  expect(await emailCount('ines@example.com'), 'same date, so the calendar invite still holds').toBe(mails)

  // Friends join as they always have, and see no contents.
  const path = new URL(page.url()).pathname
  await friend.goto(path)
  await friend.getByRole('button', { name: 'Add Yours' }).click()
  await fillSeal(friend, 'Jo', 'jo@example.com')
  await hold(friend, sealButton(friend), 1400)
  await expect(friend.getByText('Your envelope is in')).toBeVisible()
  await expect(friend.getByRole('button', { name: /^Ines,.*Locked/ })).toBeVisible()

  // Asking twice leads to the same vault.
  const again = await (await page.request.post(`/api/submissions/${id}/invite`, invite)).json()
  expect(`/g/${again.slug}`).toBe(path)
  await page.goto('/vault')
  await expect(page.getByRole('link', { name: 'The Lisbon Crew' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Invite Friends' })).toHaveCount(0)
})

test('inviting later from the vault with a new date replaces the calendar invite', async ({ page }) => {
  await sealAlone(page, 'Kit', 'kit@example.com')
  const first = await lastEmail('kit@example.com')
  await page.getByRole('link', { name: 'Keep It to Myself' }).click()
  await page.getByRole('button', { name: 'Invite Friends' }).click()
  await page.getByLabel('Vault name').fill('Summer Check')
  await page.getByLabel('Reveal date').fill('2028-06-01T18:30')
  await page.getByRole('button', { name: 'Get the Link' }).click()
  await expect(page.getByText(/new calendar invite for the new date/)).toBeVisible()
  await expect(page.getByText('Opens Jun 1, 2028, 6:30 PM')).toBeVisible()

  const mail = await lastEmail('kit@example.com')
  expect(mail).toContain('Subject: New date: Summer Check on Timevault')
  expect(mail).toContain('June 1, 2028')
  expect(mail).toContain('SEQUENCE:1')
  const uid = /UID:(\S+)/
  expect(uid.exec(mail)![1]).toBe(uid.exec(first)![1])
})

test('two taps at once make one vault', async ({ page }) => {
  await sealAlone(page, 'Lu', 'lu@example.com')
  const { id } = (await (await page.request.get('/api/vault')).json()).submissions[0]
  const data = { name: 'Twice', reveal_at: new Date(Date.now() + 9e9).toISOString(), timezone: 'UTC' }
  const all = await Promise.all([1, 2, 3].map(async () => (await page.request.post(`/api/submissions/${id}/invite`, { data })).json()))
  expect(new Set(all.map((g: { slug: string }) => g.slug)).size).toBe(1)
  await page.goto('/solo')
  await expect(page).toHaveURL(/\/new$/)
})
