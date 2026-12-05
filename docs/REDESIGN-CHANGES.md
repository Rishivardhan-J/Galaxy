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
