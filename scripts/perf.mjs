// Frame rate and JS heap on Star Systems. Usage: node scripts/perf.mjs <label> [baseUrl] [query]
// Runs unthrottled and with a 6x CPU slowdown. Needs `npx vite preview --port 4180` running.
import { chromium } from '@playwright/test'

const label = process.argv[2] ?? 'run'
const base = process.argv[3] ?? 'http://localhost:4180'
const query = process.argv[4] ?? ''
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const out = []
for (const slow of [1, 6]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addInitScript(() => sessionStorage.setItem('galaxy-booted', '1'))
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Performance.enable')
  await page.goto(`${base}/${query}#${process.argv[5] ?? 'star-systems'}`)
  await page.waitForTimeout(3500)
  if (slow > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow })
  const fps = await page.evaluate(() => new Promise((res) => {
    let n = 0, t0 = performance.now()
    const f = () => { n++; if (performance.now() - t0 < 8000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)) }
    requestAnimationFrame(f)
  }))
  await cdp.send('HeapProfiler.collectGarbage').catch(() => {})
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]))
  const info = await page.evaluate(() => ({ canvases: document.querySelectorAll('.orb canvas, .hero-core canvas').length, hud: document.querySelector('.hud')?.textContent ?? '' }))
  out.push({ cpu: `${slow}x`, fps: +fps.toFixed(1), heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, errors: errors.length, ...info })
  await ctx.close()
}
console.log(label, JSON.stringify(out, null, 1))
await browser.close()
