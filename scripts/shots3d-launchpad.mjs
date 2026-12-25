// Launchpad 2D vs 3D screenshots, plus the pointer tilt at two corners. Needs `npx vite preview --port 4180`.
import { chromium } from '@playwright/test'
const base = 'http://localhost:4180'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const out = 'docs/mockups/3d-planets'
for (const [w, h, tag] of [[1440, 900, 'desktop'], [390, 844, 'mobile']]) {
  for (const [q, name] of [['?3d=0', '2d'], ['?3d=keep', '3d']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    const page = await ctx.newPage()
    const errs = []
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
    await page.addInitScript(() => sessionStorage.setItem('galaxy-booted', '1'))
    await page.goto(`${base}/${q}#launchpad`)
    await page.waitForTimeout(4500)
    await page.screenshot({ path: `${out}/${tag}-launchpad-${name}.png` })
    if (name === '3d' && tag === 'desktop') {
      for (const [x, y, n] of [[40, 40, 'tilt-top-left'], [w - 40, h - 40, 'tilt-bottom-right']]) {
        await page.mouse.move(x, y, { steps: 8 }); await page.waitForTimeout(2500)
        await page.screenshot({ path: `${out}/${tag}-launchpad-${n}.png`, clip: { x: 760, y: 200, width: 680, height: 400 } })
      }
    }
    console.log(tag, name, 'errors', errs.length)
    await ctx.close()
  }
}
await browser.close()
