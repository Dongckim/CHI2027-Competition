# Accessibility

[← README](../README.md)

Built and checked to WCAG 2.2 AA on every screen, in light and dark system settings.

- **axe-core: 0 serious or critical issues** on each screen of the main flows. One rule, `target-size`, is checked by our own stricter 44 px test instead, because axe counts a row scrolled under the sticky tab bar as covered.
- **Contrast measured from pixels** under the glyphs, not just declared colours: every text ≥ 4.5:1 (3:1 for large text).
- **Touch targets ≥ 44 px** (the area you can press, measured on every checked screen), nothing under 12 px.
- **200 % text** keeps buttons on one line and hides the mini player so the content keeps the screen.
- **Reduced motion** is respected everywhere. Every swipe and hold also has a menu and a keyboard / screen-reader path.
- **Beyond the screen:** step-free walking routes, live translation across languages, offline use, and no login to get past.

## How the checks run

Headless Chrome and WebKit at 390 × 844. See [`tests/v7/`](../tests/v7/) and [Development](DEVELOPMENT.md).
