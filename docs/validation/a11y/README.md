# Accessibility evidence (2026-12-04)

What the claims in [Accessibility](../../ACCESSIBILITY.md) rest on, as of 4 December 2026.

## Automated checks: `v7-check-2026-12-04.txt`

The accessibility lines from one run of `tests/v7/v7-check.mjs` (headless Chrome, 390 × 844, reduced motion), 261 of 261 checks passing.

- **axe-core**, WCAG 2.0/2.1/2.2 A and AA rules: 0 serious or critical issues on each of 33 screens. axe's `target-size` rule is replaced by the 44 px check below ([why](../../ACCESSIBILITY.md#how-we-test)).
- **Contrast**, in light and dark system settings on each screen: axe's verdict, plus contrast measured from the pixels under the glyphs for text axe cannot judge. Lowest measured: 5.37:1 (the requirement is 4.5:1).
- **Layout**, on each screen: no sideways scroll at 390 px, every pressable area 44 px or larger, no text under 12 px, fixed bars covering nothing at 390 × 664.
- **Focus**, after moving between screens: on the question box (Ask) and on the title (a talk).

To run it yourself: `npm run build && node --experimental-websocket tests/v7/v7-check.mjs`.

## 200% zoom: `zoom200-*.png`

Welcome, Home, a talk and My CHI at 200% browser zoom (390 × 844). None scrolls sideways. At this size the question on Home is cut to three lines, and the bottom of a long talk title sits under the fixed buttons until you scroll.

| Welcome | Home | Talk | My CHI |
| :-: | :-: | :-: | :-: |
| <img src="zoom200-welcome.png" width="160" alt="Welcome at 200% zoom"> | <img src="zoom200-home.png" width="160" alt="Home at 200% zoom"> | <img src="zoom200-talk.png" width="160" alt="A talk at 200% zoom"> | <img src="zoom200-mychi.png" width="160" alt="My CHI at 200% zoom"> |

## Screen reader

The team tested ARC with VoiceOver on an iPhone on 4 December 2026. That pass is manual and has no file here.
