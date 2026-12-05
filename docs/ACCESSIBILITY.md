<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="/docs/brand/app-icon-readme-dark.png">
  <img src="/docs/brand/app-icon-readme.png" width="88" alt="ARC">
</picture>

<h2>Accessibility</h2>

<p>A conference this diverse needs a tool that works for everyone in the room.</p>

<a href="#at-a-glance">At a glance</a> · <a href="#how-we-test">How we test</a> · <a href="#known-gaps">Known gaps</a> · <a href="#feedback">Feedback</a> · <a href="/README.md">README</a>

</div>

<br>

ARC targets **WCAG 2.2 AA** on its main screens, in light and dark mode. Automated checks report **zero serious or critical issues** on the main flows, and our team has tested the app with **VoiceOver on iPhone**.

We also treat access as more than the screen. CHI brings first-timers, people reading in a second language, and attendees on slow Wi-Fi or roaming data. ARC is designed for them too.

## At a glance

| Area | What ARC does | Status |
| :-- | :-- | :-: |
| **Screen readers** | Focus moves to each new screen's title, and to the text box on the question screen. Icon buttons have accessible names. | Built |
| **Keyboard** | Every swipe and long-press has a button or menu equivalent. Sheets take focus when they open and return it when they close. | Built |
| **Contrast** | All text at 4.5:1 or higher, measured from rendered pixels, not declared colours. | Built |
| **Text size** | Nothing below 12 px. At 200% text, button labels stay on one line and the mini player steps aside. | Built |
| **Touch targets** | Every pressable area is 44 px or larger. | Built |
| **Colour independence** | Each research area and each mix has a name and a shape, not just a colour. | Built |
| **Reduced motion** | Follows the system setting on every screen. | Built |
| **Language** | English interface and matching, a prompt to try English for other languages, and live translation for conversations across languages. | Built |
| **Low bandwidth** | Nothing heavy downloads until you start a question or open a shared one. The one-time size (about 27 MB) is shown while it loads, and your schedule then works offline. | Built |
| **Step-free routes** | Elevator-only walking routes are already computed from the venue plans; showing them in My CHI is next. | Planned |
| **System and browser text size** | Respect both settings, not only in-app scaling. | Planned |
| **Android** | Testing with TalkBack. | Planned |
| **Other languages** | Matching questions written in languages other than English. | Planned |

## How we test

| Check | How |
| :-- | :-- |
| Automated audit | axe-core on every screen of the main flows, light and dark |
| Contrast | Measured from the pixels under each glyph |
| Touch targets | Our own 44 px test of the pressable area |
| Text and motion | Main flows checked at 200% text, and with motion both on and reduced |
| Devices | Headless Chrome and WebKit at 390 × 844 |
| Screen reader | Manual pass with VoiceOver on iPhone |

<details>
<summary>Why one axe rule is replaced</summary>
<br>
axe's <code>target-size</code> rule counts a row scrolled under the sticky tab bar as covered. We check touch targets with our own, stricter 44 px test instead. The checks live in <a href="/tests/v7/"><code>tests/v7/</code></a>; commands are in <a href="/docs/DEVELOPMENT.md">Development</a>.
</details>

## Known gaps

We would rather tell you than have you find out.

- Our checks run in headless browsers; real-device testing so far is a VoiceOver pass on iPhone.
- We have not yet tested ARC with disabled attendees. Screen-reader users come first.
- ARC does not yet fully follow the system's and the browser's text-size settings.
- Questions in languages other than English return few or no results.

## Feedback

Found a barrier? Please [open an issue](https://github.com/Dongckim/CHI2027-Competition/issues/new?labels=accessibility&title=Accessibility%3A%20) and tell us the screen, the device and the assistive technology you use. Accessibility issues are fixed first.

<br>

<div align="center">
<sub>ARC is an independent entry to the CHI 2027 Digital Experience Competition. <a href="/README.md">Back to README</a></sub>
</div>
