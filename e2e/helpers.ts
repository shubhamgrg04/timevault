import { readFileSync } from 'node:fs'
import { expect, type Locator, type Page } from '@playwright/test'

/** Draws a stand-in photo in the page so tests need no fixtures on disk. */
export async function makeShot(page: Page, text: string, width = 590, height = 1278) {
  const base64 = await page.evaluate(
    ([text, width, height]) => {
      const c = document.createElement('canvas')
      c.width = width
      c.height = height
      const x = c.getContext('2d')!
      const k = width / 590
      x.fillStyle = '#e9e4da'
      x.fillRect(0, 0, width, height)
      for (let i = 0; i < 9; i++) {
        const mine = i % 3 === 1
        x.fillStyle = mine ? '#2f5d50' : '#ffffff'
        x.beginPath()
        x.roundRect((mine ? 170 : 24) * k, (60 + i * 130) * k, 396 * k, 100 * k, 22 * k)
        x.fill()
        x.fillStyle = mine ? '#ffffff' : '#222222'
        x.font = `${26 * k}px sans-serif`
        x.fillText(`${text} ${i + 1}`, (mine ? 194 : 48) * k, (118 + i * 130) * k)
      }
      return c.toDataURL('image/png').split(',')[1]!
    },
    [text, width, height] as const,
  )
  return { name: `${text}.png`, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}

export async function hold(page: Page, target: Locator, ms: number) {
  await target.scrollIntoViewIfNeeded()
  const box = (await target.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(ms)
  await page.mouse.up()
}

export async function fillSeal(page: Page, name: string, email: string, texts = ['I will run a marathon']) {
  const files = []
  for (const t of texts) files.push(await makeShot(page, t))
  await page.locator('input[type=file]').setInputFiles(files)
  await page.getByLabel('Name on the envelope').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Ready to Seal' }).click()
  await expect(page.getByRole('button', { name: 'Press and hold to seal' })).toBeVisible()
}

export const sealButton = (page: Page) => page.getByRole('button', { name: 'Press and hold to seal' })

export async function createGroup(page: Page, name: string) {
  await page.goto('/')
  await page.getByRole('link', { name: 'Create a Vault' }).click()
  await page.getByRole('button', { name: 'Invite friends first' }).click()
  await page.getByLabel('Vault name').fill(name)
  await page.getByRole('button', { name: 'Get the Link' }).click()
  await page.waitForURL(/\/g\//)
  return new URL(page.url()).pathname
}

/** Emails print to the server log when RESEND_API_KEY is unset. */
export async function lastEmail(to: string): Promise<string> {
  let found: string | undefined
  await expect(() => {
    found = readFileSync('e2e/server.log', 'utf8')
      .split('--- email (RESEND_API_KEY unset) ---')
      .filter((m) => m.includes(`To: ${to}\n`))
      .at(-1)
    expect(found).toBeTruthy()
  }).toPass({ timeout: 5000 })
  return found!.split('--- end email ---')[0]!
}

export const emailCount = async (to: string) => readFileSync('e2e/server.log', 'utf8').split(`To: ${to}\n`).length - 1

/** The newest sign-in code sent to an inbox, once there are more than `after` emails in it. */
export async function loginCode(to: string, after = 0): Promise<string> {
  await expect.poll(() => emailCount(to)).toBeGreaterThan(after)
  const mail = await lastEmail(to)
  expect(mail).toContain('Subject: Your Timevault code')
  return /Your code: (\d{6})/.exec(mail)![1]!
}

/** From any page showing the email field. */
export async function signIn(page: Page, email: string) {
  const before = await emailCount(email)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await page.getByLabel('6-digit code').pressSequentially(await loginCode(email, before))
}
