// Screenshot every stop (+ palette, brief, case study) at four viewports.
// Usage: npm run build && npx vite preview --port 4180 &  node scripts/shots.mjs <label> [baseUrl]
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const label = process.argv[2] ?? 'after'
const base = process.argv[3] ?? 'http://localhost:4180'
const sizes = [[1440, 900], [1280, 720], [768, 1024], [390, 844]]
const stops = ['launchpad', 'origin', 'star-systems', 'constellations', 'transmission', 'star-systems/crime-analytics/architecture']
const dir = `shots/${label}`
mkdirSync(dir, { recursive: true })

const browser = await chromium.launch()
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await ctx.newPage()
  await page.addInitScript(() => sessionStorage.setItem('galaxy-booted', '1'))
  for (const s of stops) {
    await page.goto(`${base}/#${s}`)
    await page.waitForTimeout(1600)
    await page.screenshot({ path: `${dir}/${w}x${h}-${s.replaceAll('/', '_')}.png` })
  }
  await page.goto(`${base}/#launchpad`); await page.waitForTimeout(1200)
  await page.keyboard.press('Control+k'); await page.waitForTimeout(600)
  await page.screenshot({ path: `${dir}/${w}x${h}-palette.png` })
  await ctx.close()
}
await browser.close()
