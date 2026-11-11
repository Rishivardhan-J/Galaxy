# Redesign log ("3x" UI pass)

Plan: iterative, identity kept (5 stops, monochrome, no-scroll).

## How to go back
- Everything before the redesign is tagged `baseline-pre-redesign` (branch `main`).
- Full restore:            `git checkout main` (or `git reset --hard baseline-pre-redesign` on the branch)
- One file from baseline:  `git checkout baseline-pre-redesign -- <path>`
- One iteration:           each iteration is its own commit, so `git revert <sha>`

## Old values (baseline) that the redesign changes
### Motion (`src/components/Motion.tsx`, `globals.css`)
| What | Old |
| --- | --- |
| Screen enter | 0.16s, ease [0.22,1,0.36,1], staggerChildren 0.025, y 10*dir |
| Screen exit | 0.1s, y -10*dir |
| Item enter | 0.2s, y 8 |
| Reduced motion | 0.1s fades |
| `.split > span` headline rise | 380ms, 12ms per-letter stagger (+ --d 90ms) |
| `.progress` width transition | 260ms cubic-bezier(0.22,1,0.36,1) |

### Hardcoded colours (replaced by tokens)
- `Bars.tsx` Minimap: `#fff`, `#4d4d4d`, `#8a8a8a`
- `Constellations.tsx` star core fill: `#fff` / `#8a8a8a`
- `globals.css`: `.chan-link:hover` text `#333`; `.panel` bg `#050505`; `.pal-list` selected bg `#141414`; `.nav.open` / `.boot` bg `#000`
- Starfield engine strokes (`#fff`, `#cfcfcf`) are left alone (canvas).

### Sizes
- Smallest text: `.hud` 10.5px, `.legend` 10.5px, `.group .label` 10.5px, `.proj-list small` 10px (floor raised to 11px)

### Tokens (baseline `src/styles/tokens.css`)
`--bg #000, --fg #fff, --muted #a3a3a3, --line #333, --line-soft #262626, --map-line #4d4d4d, --chip-border #666, --star-dim #8a8a8a, --pad clamp(16px,4vw,64px), --ease cubic-bezier(.65,0,.35,1)`. All of these still exist; the redesign only adds tokens.

## Iterations
### Iteration 1: foundation (tokens, surfaces, motion retime)
- `tokens.css`: added surface/type/radius/space/motion tokens (additive; nothing removed).
- `globals.css`: hex colours -> tokens; 10/10.5px text -> `--fs-micro` (11px) on HUD, legend, group labels, proj-list small; new override block at the end of the file (delete it to undo the surface/button/grain additions).
- `Motion.tsx`: screen enter 0.35s/stagger 0.06/y 24, exit 0.25s/y 24 (was 0.16/0.025/10 and 0.1/10); Item adds 4px blur-in, 0.35s (was 0.2s, y 8).
- `Bars.tsx`, `Constellations.tsx`: SVG fills/strokes use CSS vars.
- `store.ts`: `TRANSITION_MS` 260 -> 420 (input lock + starfield warp length; must outlast screen exit 250ms so the new heading exists when focus moves). Restore to 260 only together with the old Motion.tsx timings.
