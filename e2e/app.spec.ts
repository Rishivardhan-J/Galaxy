import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('galaxy-booted', '1'))
})

const settle = (page: import('@playwright/test').Page) => page.waitForTimeout(800)

test('arrow keys, digits and hash stay in sync', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1[data-heading]')).toContainText('Rishivardhan J')
  await page.keyboard.press('ArrowRight'); await settle(page)
  await expect(page).toHaveURL(/#origin$/)
  await expect(page.locator('h2[data-heading]')).toBeFocused()
  await page.keyboard.press('4'); await settle(page)
  await expect(page).toHaveURL(/#constellations$/)
  await page.goBack(); await settle(page)
  await expect(page).toHaveURL(/#origin$/)
  await expect(page).toHaveTitle(/Origin/)
})

test('case study deep link, paging and Esc', async ({ page }) => {
  await page.goto('/#star-systems/crime-analytics/architecture')
  const dlg = page.getByRole('dialog', { name: /Crime Analytics.*case study/ })
  await expect(dlg).toBeVisible()
  await expect(dlg.getByRole('img', { name: /Architecture diagram/ })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\/outcome$/)
  await expect(dlg.getByRole('link', { name: /Repo/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dlg).toBeHidden()
  await expect(page).toHaveURL(/#star-systems$/)
})

test('palette jumps to a project', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1[data-heading]')).toBeVisible()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('combobox')).toBeFocused()
  await page.keyboard.type('harvest')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: /HarvestPro/ })).toBeVisible()
})

for (const vp of [{ width: 375, height: 667 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
  test(`no page scroll and no axe violations at ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp)
    for (const hash of ['launchpad', 'origin', 'star-systems', 'constellations', 'transmission']) {
      await page.goto(`/#${hash}`); await settle(page)
      const overflow = await page.evaluate(() => {
        const e = document.scrollingElement!
        return { x: e.scrollWidth - e.clientWidth, y: e.scrollHeight - e.clientHeight }
      })
      expect(overflow, hash).toEqual({ x: 0, y: 0 })
      const res = await new AxeBuilder({ page }).analyze()
      expect(res.violations.map((v) => `${v.id}: ${v.nodes[0].target}`), hash).toEqual([])
    }
  })
}

test('reduced motion still navigates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('h1[data-heading]')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/#origin$/)
})

test('works with WebGL disabled', async ({ page }) => {
  await page.goto('/?gl=0#star-systems'); await settle(page)
  await expect(page.locator('.css-planet').first()).toBeVisible()
})

test('Esc from a case study returns to Star Systems, not a blank page', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#star-systems')
  await page.getByRole('button', { name: /Open mission/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('button', { name: /Open mission/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('front gate: enter orbit warps to the Launchpad', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem('galaxy-booted'))
  await page.goto('/')
  const enter = page.getByRole('button', { name: /Enter orbit/ })
  await expect(enter).toBeVisible()
  const res = await new AxeBuilder({ page }).analyze()
  expect(res.violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([])
  await enter.click()
  await expect(page.locator('h1[data-heading]')).toContainText('Rishivardhan J', { timeout: 8000 })
  await expect(page).toHaveURL(/#launchpad$/)
  await expect(enter).toBeHidden()
})

test('star systems: selecting planets updates the dossier every time', async ({ page }) => {
  await page.goto('/#star-systems')
  const h = page.locator('.dossier h2')
  await expect(h).toContainText('Crime Analytics')
  for (const [name, title, repo] of [['Transit', 'Transit', false], ['HarvestPro', 'HarvestPro', false], ['Bench', 'Bench', true], ['Crime Analytics', 'Crime Analytics', true]] as const) {
    await page.getByRole('radio', { name: new RegExp(name) }).click({ force: true })
    await expect(h).toContainText(title)
    await expect(page.locator('.dossier .chip').first()).toBeVisible()
    await expect(page.locator('.dossier .actions')).toBeVisible()
    if (repo) await expect(page.getByRole('link', { name: /Repo/ })).toBeVisible()
    await settle(page) // let the orbit finish rotating so the next click lands on a stationary planet
  }
})

test('star systems: arrow keys rotate the orbit without leaving the stop; Enter opens the mission', async ({ page }) => {
  await page.goto('/#star-systems')
  // the app moves focus to the heading once the entry transition ends; focusing the orbit earlier gets overridden
  await expect(page.locator('h2[data-heading]')).toBeFocused()
  await page.getByRole('radio', { name: /Crime Analytics/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.dossier h2')).toContainText('Transit')
  await expect(page).toHaveURL(/#star-systems$/)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: /Crime Analytics.*case study/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('star systems: brief steps open the matching case-study page', async ({ page }) => {
  await page.goto('/#star-systems')
  await page.locator('.steps button', { hasText: 'architecture' }).click()
  await expect(page).toHaveURL(/crime-analytics\/architecture$/)
})

test('star systems: rail tick selects a project', async ({ page }) => {
  await page.goto('/#star-systems')
  await page.getByRole('button', { name: /^03 HarvestPro/ }).click()
  await expect(page.locator('.dossier h2')).toContainText('HarvestPro')
})

test('star systems: dragging the orbit selects another project', async ({ page }) => {
  await page.goto('/#star-systems')
  await settle(page)
  const box = (await page.locator('.orbit3').boundingBox())!
  const y = box.y + box.height * 0.2
  await page.mouse.move(box.x + box.width * 0.3, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.55, y, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('.dossier h2')).not.toContainText('Crime Analytics')
})

test('star systems: Side filter skips flagships on arrow keys', async ({ page }) => {
  await page.goto('/#star-systems')
  await expect(page.locator('h2[data-heading]')).toBeFocused()
  await page.getByRole('button', { name: 'Side', exact: true }).click()
  await expect(page.locator('.dossier h2')).toContainText('TrackIt')
  await page.getByRole('radio', { name: /TrackIt/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.dossier h2')).toContainText('Bench')
})

test('star systems: hovering a flight-plan step previews that page', async ({ page }) => {
  await page.goto('/#star-systems')
  await page.locator('.steps button', { hasText: 'approach' }).hover()
  await expect(page.locator('.brief-label')).toContainText('approach')
})

test('constellations link lands on the right planet', async ({ page }) => {
  await page.goto('/#constellations')
  await page.getByRole('button', { name: /MongoDB/ }).click()
  await page.locator('.proj-list li button', { hasText: 'Bench' }).click()
  await expect(page.locator('.dossier h2')).toContainText('Bench', { timeout: 5000 })
})

test.describe('launchpad 10x', () => {
  test('mission index opens the matching case study', async ({ page }) => {
    await page.goto('/#launchpad')
    const rows = page.getByRole('list', { name: 'Flagship projects' }).getByRole('button')
    await expect(rows).toHaveCount(3)
    await rows.first().click()
    await expect(page.getByRole('dialog', { name: /Crime Analytics.*case study/ })).toBeVisible()
    await expect(page).toHaveURL(/#star-systems\/crime-analytics/)
  })

  test('focusing a mission chip shows its dossier peek', async ({ page }) => {
    await page.goto('/#launchpad')
    await expect(page.locator('h1[data-heading]')).toBeFocused()
    const chip = page.getByRole('list', { name: 'Flagship projects' }).getByRole('button').first()
    await chip.focus()
    const peek = page.locator('.peek-card')
    await expect(peek).toBeVisible()
    await expect(peek).toContainText(/crime intelligence/i)
    await expect(chip).toHaveAccessibleDescription(/crime intelligence/i)
  })

  test('target lock draws a tether to the hot moon on wide screens', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/#launchpad')
    await expect(page.locator('h1[data-heading]')).toBeFocused()
    await page.getByRole('list', { name: 'Flagship projects' }).getByRole('button').nth(1).focus()
    await expect(page.locator('.tether.on')).toBeVisible()
    await expect(page.locator('.moon.hot')).toHaveCount(1)
    const x2 = await page.locator('.tether line').getAttribute('x2')
    expect(Number(x2)).toBeGreaterThan(400)
  })

  test('locking a project swings its moon to the front, and hides labels behind the planet', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/#launchpad')
    await expect(page.locator('h1[data-heading]')).toBeFocused()
    await page.getByRole('list', { name: 'Flagship projects' }).getByRole('button').first().focus()
    const moon = page.locator('.moon.hot')
    await expect(moon).toHaveCount(1)
    await expect(page.locator('.peek-card')).toContainText('LOCK 01/03')
    await expect.poll(async () => {
      const m = await moon.boundingBox()
      const c = await page.locator('.hero-core').boundingBox()
      return m && c ? m.y + m.height / 2 > c.y + c.height / 2 : false
    }, { timeout: 4000 }).toBe(true)
  })

  test('phone: resume sits on the status row and chips share one row', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#launchpad')
    await expect(page.locator('h1[data-heading]')).toBeFocused()
    await expect(page.locator('.id-row').getByRole('link', { name: /resume/i })).toBeVisible()
    await expect(page.getByRole('link', { name: /resume/i })).toHaveCount(1)
    const tops = await page.getByRole('list', { name: 'Flagship projects' }).getByRole('button').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)
  })

  test('1280 wide: topbar counter stays on one line', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/#launchpad')
    const box = await page.locator('.count').boundingBox()
    expect(box!.height).toBeLessThan(24)
  })

  test('status beacon: focus opens the comms strip, copy confirms, transmit travels', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/#launchpad')
    await expect(page.locator('h1[data-heading]')).toBeFocused()
    const chip = page.locator('.beacon-chip')
    await expect(chip).toHaveAttribute('aria-expanded', 'false')
    await chip.focus()
    await expect(chip).toHaveAttribute('aria-expanded', 'true')
    const copy = page.getByRole('button', { name: 'Copy email' })
    await page.keyboard.press('Tab')
    await expect(copy).toBeFocused()
    await copy.click()
    await expect(page.locator('.beacon [role=status]')).toHaveText('Email copied to clipboard')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('@')
    await page.getByRole('button', { name: /^Transmit/ }).click()
    await expect(page).toHaveURL(/#transmission/)
  })

  test('status beacon: the strip does not change the row height, Esc closes it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/#launchpad')
    await expect(page.locator('h1[data-heading]')).toBeFocused()
    const row = page.locator('.id-row')
    const h0 = (await row.boundingBox())!.height
    await page.locator('.beacon-chip').focus()
    await expect(page.locator('.beacon.open')).toHaveCount(1)
    await page.waitForTimeout(400)
    expect(Math.abs((await row.boundingBox())!.height - h0)).toBeLessThan(1)
    await page.keyboard.press('Escape')
    await expect(page.locator('.beacon-chip')).toHaveAttribute('aria-expanded', 'false')
    await page.waitForTimeout(300)
    await expect(page.locator('.beacon.open')).toHaveCount(0) // refocusing the chip must not reopen it
    await expect(page.locator('.beacon-chip')).toBeFocused()
  })

  test('status beacon: phone tap swaps the chip for the actions', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#launchpad')
    await expect(page.locator('h1[data-heading]')).toBeFocused()
    const h0 = (await page.locator('.id-row').boundingBox())!.height
    await page.locator('.beacon-chip').click()
    await expect(page.getByRole('button', { name: 'Copy email' })).toBeVisible()
    expect(Math.abs((await page.locator('.id-row').boundingBox())!.height - h0)).toBeLessThan(1)
    await page.mouse.click(200, 700)
    await expect(page.locator('.beacon-chip')).toHaveAttribute('aria-expanded', 'false')
  })

  test('stats link to their stops', async ({ page }) => {
    await page.goto('/#launchpad')
    await expect(page.locator('h1[data-heading]')).toBeFocused()
    await page.getByRole('button', { name: /Flagship projects/ }).click()
    await expect(page).toHaveURL(/#star-systems$/)
  })

  test('reduced motion shows final stat values immediately', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#launchpad')
    await expect(page.locator('.stat-val').nth(2)).toHaveText('600+')
  })

  for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const) {
    test(`axe passes on ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('/#launchpad')
      await page.waitForTimeout(2200)
      const r = await new AxeBuilder({ page }).analyze()
      expect(r.violations).toEqual([])
    })
  }
})

test('3D planets load lazily on Star Systems and can be turned off', async ({ page }) => {
  const chunk: string[] = []
  page.on('response', (r) => { if (/planet3d/.test(r.url())) chunk.push(r.url()) })
  await page.goto('/?3d=0#star-systems')
  await expect(page.locator('.orb canvas')).toHaveCount(6)
  await page.waitForTimeout(2500)
  expect(chunk).toHaveLength(0)

  await page.goto('/?3d=keep#star-systems')
  await expect(page.locator('.orb canvas')).toHaveCount(6)
  await expect.poll(() => chunk.length, { timeout: 8000 }).toBeGreaterThan(0)
  await expect(page.locator('[data-planets]')).toHaveText('Planets 3D')
  // still a radiogroup of labelled radios: 3D adds no accessible content
  await expect(page.getByRole('radio')).toHaveCount(6)
  // dragging the orbit rolls the planets and sweeps their lighting
  const shot = () => page.locator('.orb[aria-checked="true"] canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const before = await shot()
  const b = (await page.locator('.orbit3').boundingBox())!
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.45); await page.mouse.down()
  await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.45, { steps: 12 }); await page.mouse.up()
  await page.waitForTimeout(1500)
  expect(await shot()).not.toBe(before)
})

test('Launchpad hero planet goes 3D and leans with the pointer without changing the page', async ({ page }) => {
  await page.goto('/?3d=keep#launchpad')
  await expect(page.locator('.hero-core canvas')).toHaveCount(1)
  await page.waitForTimeout(3500) // lazy 3D swap, then idle
  const shot = () => page.locator('.hero-core canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  await page.mouse.move(20, 20, { steps: 5 }); await page.waitForTimeout(1500)
  const a = await shot()
  await page.mouse.move(1400, 880, { steps: 5 }); await page.waitForTimeout(1500)
  expect(await shot()).not.toBe(a)
  // decorative: moons stay the only interactive children of the hero system
  await expect(page.locator('.hero-core canvas')).toHaveAttribute('style', /./)
  await expect(page.locator('.hero-sys button.moon')).toHaveCount(3)
  // grab and fling the planet
  const g = (await page.locator('.hero-grab').boundingBox())!
  const b2 = await shot()
  await page.mouse.move(g.x + g.width * 0.3, g.y + g.height / 2); await page.mouse.down()
  await page.mouse.move(g.x + g.width * 0.7, g.y + g.height / 2, { steps: 6 }); await page.mouse.up()
  await page.waitForTimeout(800)
  expect(await shot()).not.toBe(b2)
})

test('2D fallback: no 3D chunk, HUD says 2D, grab area inert', async ({ page }) => {
  await page.goto('/?3d=0#launchpad')
  await expect(page.locator('[data-planets]')).toHaveText('Planets 2D')
  await expect(page.locator('.hero-grab')).not.toHaveAttribute('data-on', /.*/)
})
