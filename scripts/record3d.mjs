// Records the 3D planet motion to webm: Launchpad sunrise + grab-spin, Star Systems orbit drag + selection.
// Needs `npx vite preview --port 4180`. Output: docs/mockups/3d-planets/*.webm
import { chromium } from '@playwright/test'
import { renameSync } from 'node:fs'
const base = 'http://localhost:4180'
const out = 'docs/mockups/3d-planets'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
async function rec(name, fn) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: out, size: { width: 1280, height: 720 } } })
  const page = await ctx.newPage()
  await page.addInitScript(() => sessionStorage.setItem('galaxy-booted', '1'))
  await fn(page)
  const v = page.video()
  await ctx.close()
  renameSync(await v.path(), `${out}/${name}.webm`)
}
await rec('launchpad-sunrise-grab', async (page) => {
  await page.goto(`${base}/?3d=keep#launchpad`)
  await page.waitForTimeout(3500)
  const b = await page.locator('.hero-grab').boundingBox()
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2
  await page.mouse.move(cx - 60, cy); await page.mouse.down()
  await page.mouse.move(cx + 90, cy, { steps: 6 }); await page.mouse.up()
  await page.waitForTimeout(2500)
  await page.mouse.move(60, 60, { steps: 10 }); await page.waitForTimeout(1200)
  await page.mouse.move(1220, 680, { steps: 10 }); await page.waitForTimeout(1500)
})
await rec('star-systems-drag-select', async (page) => {
  await page.goto(`${base}/?3d=keep#star-systems`)
  await page.waitForTimeout(3000)
  const b = await page.locator('.orbit3').boundingBox()
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.45); await page.mouse.down()
  await page.mouse.move(b.x + b.width * 0.75, b.y + b.height * 0.45, { steps: 25 }); await page.mouse.up()
  await page.waitForTimeout(2500)
  await page.locator('.orb[aria-checked="true"]').focus()
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(2000)
})
await browser.close()
