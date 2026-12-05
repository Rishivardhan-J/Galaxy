# Galaxy 3x UI pass: summary of changes

Branch: `redesign/3x` (not merged into `main`). Baseline tag: `baseline-pre-redesign`.
Commits: `5399760` log, `3d31c4c` iteration 1, `70c1481` iterations 2-5.
Old values and rollback steps: see `docs/REDESIGN-LOG.md`.

Verified: lint, tsc, 15 unit tests, 14 e2e tests (axe included), build (initial JS 160.4 KB gzip, budget 200). Lighthouse not run.
Deliberately untouched: top nav, minimap, bottom bar (`src/components/Bars.tsx` only has colour-token swaps).

## Iteration 1: foundation
- `tokens.css`: added surface, type-scale, radius, spacing and motion tokens (nothing removed).
- `globals.css`: hardcoded hex values replaced by tokens; 10/10.5px text raised to 11px; new `.surface` utility, button press + sheen, key-cap look, focus glow, static film grain.
- `Motion.tsx`: screen enter 0.35s, exit 0.25s, 24px travel, 60ms stagger (PRD values); items also scale 0.98 -> 1.
- `store.ts`: `TRANSITION_MS` 260 -> 420 so focus lands after the new heading mounts.

## Iterations 2-5: screens and overlays
- HUD: blinking clock colon, "Holding / In transit" readout.
- Cursor: optional `data-cursor` label ring (no element uses it yet).
- Launchpad: keyboard hint is key-cap chips.
- Origin: timeline dots pop in sequence; current one has a pulsing ring.
- Star Systems: dossier is a framed surface; tighter layout at heights <= 780px.
- Constellations: skill panel cross-fades; pinned star halo pulses.
- Case study: progress line, directional page slide, staggered diagram edges, wider page bars.
- Disabled actions ("Repo private", "Live demo soon"): dashed with tooltip.
- Command palette: groups, highlighted matches (`matchIndices` in `fuzzy.ts`), key-cap hints, help footer.
- Brief: "Copy email" button. Gate: press any key to enter.
- Touch: 44px targets on coarse pointers. Reduced-motion rules cover all new animation.
- New `scripts/shots.mjs` (screenshots at four sizes into gitignored `shots/`).

## Problems found and fixed during the work
- Blur-in on items left a permanent filter that broke hero-planet stacking and failed axe contrast on mobile: blur removed.
- Visual review: boxed focus glow on headings, blank HUD clock, dossier clipping its buttons at 1280x720: all fixed.

## Not done
Starfield/warp re-sync, shared-layout title morph, planet hover tooltips, Copy-button `calc()` replacement, unknown-hash toast, two-column brief, Lighthouse run.

## Launchpad 10x pass
- **Mission index:** a row of three chips under the CTAs opens each flagship case study. Hovering or focusing a chip highlights its moon, and the reverse. This is also the one-tap entry on mobile, where moon labels are hidden.
- **Hero system:** moon labels are always visible on desktop (dimmed when behind the planet). The orbit eases to a stop on hover or focus. The orbit line is split into back and front arcs so it passes behind and in front of the planet. Entrance is choreographed: planet, orbit draws, moons pop in turn.
- **Cursor light:** the hero planet's shader light follows the pointer (`lp` uniform, `setPlanetLight` in `glPlanet.ts`). Off for coarse pointers and reduced motion.
- **Stats:** each is a button linking to Star Systems or Origin, with a meter that fills during the count-up. Count-up waits for the screen transition to finish and uses tabular numbers.
- **Role line:** resolves from noise when it cycles. Plain text under reduced motion.
- **Mobile fixes:** Resume no longer overlaps the stats, the status chip is one line (`availabilityShort`), the planet is smaller, the tagline is hidden at <=767px, and stats are hidden on phones shorter than 720px.
- **Cleanup:** removed the duplicate "Commands" key hint, which the bottom bar already shows. The key hint hides at heights <=820px.
- Tests: 5 new e2e tests (mission index, stat links, reduced-motion stats, axe at desktop and mobile). Initial JS 162.5 KB gzip.

## Hero console (Launchpad text column) — branch `feat/hero-console`, awaiting approval
Mockups: `docs/mockups/launchpad-hero/` (desktop at rest, desktop with name gravity + dossier peek, 1280x720, 390x844).
All additions are height-neutral (the h1 stays one line, nothing new in the flow).
- **Identity row:** `B.E. CSE · SECE · '28` beside the status chip (hidden under 1200px).
- **Name:** letters near the pointer lift (`gravity` prop on `SplitText`, rAF loop using the `translate` property, fine pointers only). A hairline orbit arc draws under the name, with a satellite dot travelling along it.
- **Role line:** terminal prompt `~/rj ❯` plus a blinking block caret; the decode effect is kept.
- **Tagline:** "data model" and "last pixel" (`taglineMarks` in `profile.ts`) get underlines that draw in sequence.
- **CTAs:** arrow thrust with trail on View work, a dial icon that sweeps on 60-second brief, a download-drop arrow and PDF tag on Resume. `data-cursor` labels ("Launch", "60s") use the existing cursor label feature.
- **Mission chips:** mini banded-planet glyphs; hover, focus or moon-hover opens a dossier peek (name, summary, stack, Enter hint) linked with `aria-describedby`. Hidden on coarse pointers and phones.
- Reduced motion shows every final state. Initial JS 163.4 KB gzip.

### Hero console v2: target lock (same branch, awaiting approval)
Mockups: `docs/mockups/launchpad-hero/v2-*.png` (v1 files kept for comparison).
- **One shared dossier card** replaces the per-chip peeks. At >=1200px wide it sits in the empty band to the right of the chips (compact on viewports <=820px tall); below 1200px it opens above the chips. Chips keep an `aria-describedby` summary (sr-only), so the card itself is `aria-hidden`.
- **Tether:** a dashed hairline from the card to the hot moon, tracked per frame by a rAF loop while a project is hot (the moon is found through `data-slug`). Desktop fine pointers only.
- **Reticle:** the hot moon gets four corner brackets that snap in, replacing the circular ring. The expanded moon label (`.moon-more`) is removed, which also fixes its right-edge clipping.
- **Stat meters** settle to a quiet hairline after the count-up and light up again on hover or focus.
- **Role line:** prompt vertically centred with the role text; the caret is now a 2px beam.
- Fix: `translate` is merged into `transform` by the CSS build, so offsets that combine with a `transform` must use `transform` only.
- Tests: peek test updated for the shared card, new tether test. 21 e2e tests pass. Initial JS 163.7 KB gzip.

### Hero console v3: bring to front, attract mode, phone tightening (same branch, awaiting approval)
Mockups: `docs/mockups/launchpad-hero/v3-*.png` (v1 and v2 files kept for comparison).
- **Bring to front:** locking a project swings its moon (spring, shortest path) to the front-left of the orbit, so the reticle is always on a visible moon and the tether is short and never crosses the planet. Reduced motion jumps instantly. Orbit rotation is suspended while locked.
- **Occlusion-aware labels:** labels of moons behind the planet fade across the planet's disc instead of peeking out beside it. A hot moon's label moves below the reticle and drops its connector tick.
- **Lock choreography:** tether draws in on each new target; the card plays a 1px scan sweep and content cross-fade; its header reads `LOCK 01/03 · 2026`.
- **Attract mode** (`src/screens/useAttract.ts`): after 6s idle on desktop (>=1200px, fine pointer, no reduced motion, no overlay, not `navigator.webdriver`) it cycles the lock through the flagships every 3.4s. The first pointer, key, wheel or touch input stops it for the session; hover on a chip or moon is never cleared. `focusin` is deliberately not an input (App focuses the heading programmatically).
- **Top bar at 1280px:** `Brief` and `01 / 05` no longer wrap (nowrap, tighter nav padding under 1360px). CSS only.
- **Phones (<=767px):** Resume moves into the status row (the CTA copy is `display:none`, so one link in the a11y tree); mission chips share one row; stat labels use `short` names (Flagships, LeetCode, Solved, Hackathons; `launchStats[].short`); the name-orbit is hidden; planet may use 38vh.
- Tests: `useAttract.test.ts` (3), e2e for lock-to-front, phone layout and topbar fit. 24 e2e and 18 unit tests pass. Initial JS 164.2 KB gzip.
- Known: at 1440px the far-right moon's label can clip at the viewport edge while it passes there.

## Status beacon (Launchpad status row) — branch `feat/status-beacon`, awaiting approval
Mockups: `docs/mockups/status-beacon/` (desktop rest, expanded, copied, identity hover, 1280x720, phone rest and tapped, away state).
- **Live state:** the pill gets an `ONLINE` / `AWAY` word. Online is 09:00-23:00 IST (`state/presence.ts`, pure and tested); the dot has two radar rings while online and is a hollow breathing dot while away. A highlight sweeps the border every 7s (`@property --sweep`, online only).
- **Comms strip:** hover, focus or a tap opens it inline at the same height: `IST 12:12` (plus "5h 30m ahead of you" from 1500px, only when the visitor is not in IST), **Copy email** and **Transmit →**. The long label swaps to "Open to roles" while open so the strip fits. Copy decodes the label to "Email copied ✓" and announces it in a `role="status"`.
- **Phones:** a tap swaps the chip for the two actions in place (44px targets, no reflow); tap outside or Esc closes it.
- **Identity row:** `B.E. CSE · SECE · '28` is now `identityParts` in `profile.ts`; hovering a token shows its full form (CSS caption, no layout shift). Full forms are in one sr-only sentence.
- **A11y:** the chip is a `button` with `aria-expanded`/`aria-controls`, the drawer is `inert` while closed, Esc closes and refocuses the chip without reopening it. Reduced motion: no sweep, rings or decode; instant open.
- **Refactor (no behaviour change):** `useNow` (from the HUD), `useCopyEmail` (from Transmission and the Brief), `useDecode` (from the Launchpad role line).
- Bug caught in review: Esc refocused the chip and the focus handler reopened it; fixed with a `quiet` flag and covered by an e2e wait.
- Tests: `presence.test.ts` (4), identity content test, 3 beacon e2e. Initial JS 165.3 KB gzip.
