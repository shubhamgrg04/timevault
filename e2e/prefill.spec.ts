import { expect, test } from '@playwright/test'
import { fillSeal, hold, makeShot, sealButton } from './helpers'

test('sealing again starts with who you are, and every detail can still be changed', async ({ page }) => {
  const name = page.getByLabel('Name on the envelope')
  const email = page.getByLabel('Email')
  const addPhoto = async () => page.locator('input[type=file]').setInputFiles([await makeShot(page, 'Learn to surf')])

  await page.goto('/new')
  await addPhoto()
  await expect(name, 'nobody is signed in yet').toHaveValue('')
  await expect(email).toHaveValue('')
  await fillSeal(page, 'Nia', 'nia@example.com')
  await hold(page, sealButton(page), 1400)
  await expect(page.getByRole('heading', { name: /Sealed until/ })).toBeVisible()

  await page.goto('/new')
  await addPhoto()
  await expect(name).toHaveValue('Nia')
  await expect(email).toHaveValue('nia@example.com')
  await email.fill('')
  await expect(email, 'clearing it must not bring it back').toHaveValue('')
  await email.fill('nia-work@example.com')

  // Prefilled details seal as they stand; changed ones win.
  await page.getByRole('button', { name: 'Ready to Seal' }).click()
  await hold(page, sealButton(page), 1400)
  await expect(page.getByRole('heading', { name: /Sealed until/ })).toBeVisible()
  expect((await (await page.request.get('/api/me')).json()).user).toEqual({ email: 'nia-work@example.com', name: 'Nia' })

  // A slow answer about who's signed in fills only what hasn't been touched.
  let answer = () => {}
  const held = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/api/me', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/new')
  await addPhoto()
  await name.fill('Nia B')
  await expect(email).toHaveValue('')
  answer()
  await expect(email).toHaveValue('nia-work@example.com')
  await expect(name).toHaveValue('Nia B')
})
