// Star Systems before/after screenshots for the 3D planets. Needs `npx vite preview --port 4180`.
import { chromium } from '@playwright/test'
const base = 'http://localhost:4180'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
for (const [w, h, tag] of [[1440, 900, 'desktop'], [390, 844, 'mobile']]) {
  for (const [q, name] of [['?3d=0', '2d'], ['?3d=keep', '3d']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    const page = await ctx.newPage()
    const loaded = []
    page.on('response', (r) => { if (/planet3d/.test(r.url())) loaded.push(r.url()) })
    const errs = []
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
    await page.addInitScript(() => sessionStorage.setItem('galaxy-booted', '1'))
    await page.goto(`${base}/${q}#star-systems`)
    await page.waitForTimeout(4000)
    await page.screenshot({ path: `docs/mockups/3d-planets/${tag}-star-systems-${name}.png` })
    console.log(tag, name, 'planet3d chunk:', loaded.length ? 'loaded' : 'not loaded', 'errors:', errs.length)
    await ctx.close()
  }
}
await browser.close()
