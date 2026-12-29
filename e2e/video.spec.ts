import { expect, test } from '@playwright/test'

test('homepage video: nothing loads from YouTube until asked, and closing stops it', async ({ page }) => {
  const asked: { url: string; referer?: string }[] = []
  await page.route(/youtube/, async (route) => {
    asked.push({ url: route.request().url(), referer: (await route.request().allHeaders()).referer })
    await route.fulfill({ contentType: 'text/html', body: '<p>player</p>' })
  })
  await page.goto('/')
  const watch = page.getByRole('button', { name: 'Watch Video' })
  await expect(watch).toBeVisible()
  expect(asked).toEqual([])

  await watch.click()
  // Only renders if the Content-Security-Policy lets the frame in.
  await expect(page.frameLocator('iframe[title="How Timevault works"]').getByText('player')).toBeVisible()
  expect(asked[0]!.url).toContain('/embed/iwxBsd_Brb4')
  expect(asked[0]!.referer, 'YouTube refuses to play without one').toBeTruthy()

  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('iframe')).toHaveCount(0)
})
