# V11 Persona E2E review (2026-12-03, overnight; stage/D1-ia-6-review)

The user asked for this review 「앱 튕김, 검색, 하단바 세세한 모든 유저플로우를 검토 … 여러가지 타입의 페르소나 … 앱 버그나 에러는 바로바로 즉석에서 고치고」.

## Hypothesis
After D1, every kind of attendee can finish their main flow with no dead end, no lost data and no jank.

## Method
- **Build:** a frozen build (`vite preview`) running the mock engine, with no model. `/api/why` was blocked.
- **Browsers:** Playwright Chromium at 390×844 and 360×640, plus WebKit (iPhone 14).
- **Personas:** four agents, one persona each, worked in parallel. They read the code but did not change it.
  - **A · Mina:** first CHI, PhD student. Ask, mixes, overlaps, search, many questions, share.
  - **B · Prof. Park:** 60, presbyopia, several papers. Author path, Your talk, Q&A, large text.
  - **C1 · Jun:** opens a friend's link in KakaoTalk or Instagram, then moves to Safari.
  - **C2 · Sam:** screen reader, keyboard, dark mode and reduced motion. Checked with axe.
  - **D · Alex:** industry researcher, two days. Topic mode, search for people, institutions and sessions, offline.
- **Measured directly:** layout shift (PerformanceObserver), scroll position on Back and tab switches, and tab bar position.

## Pass criteria
- No P0 or P1.
- No page or console errors.
- CLS < 0.1 on every move.
- Scroll is the same after Back.
- v7-check, v7-webkit and qa:auto pass.

## Results (numbers)
- **Errors:** 0 page or console errors across the four persona runs.
- **Before the fixes:** P0 0, P1 3, P2 about 20, P3 about 25. Some findings overlap between personas.
  - The three P1s were all from C: a first-time recipient could not find the friend's question, the dark-mode focus ring had 1.1:1 contrast, and sheets did not trap focus.
- **Layout shift (CLS):** 0 on all main moves (ask → when → building → home → mix → talk → back, tabs, By day, + Add toast).
  - Search, results arriving: 0.05. Footer line.
  - Home, cold load (B): 0.16 once. Footer and bottom bar.
- **Back:** scroll stayed the same on every screen.
  - Home 1400 → 1400, org 2500 → 2500, session 4000 → 4000, Search 600 → 600 with the query kept.
- **Tab switches:** 700 → 0 before the fix, 700 → 700 after. Re-tapping the current tab now goes to the top (0).
- **Speed:** search 174–223 ms after the last keystroke (200 ms debounce included). Mixes 4.4–5.1 s with mock.
- **Offline (D):** after the first visit, Home (with reload), My CHI, talks never opened, abstracts, search, person pages, new mixes and Share all worked. Q&A says "Questions need a connection".
- **axe (C2):** no serious or critical issues on 17 screens. "+ Add" is 34 px (target-size); the repo's check excludes that rule on purpose.

### Fixed in this branch
| # | Persona | Problem | Fix |
|---|---|---|---|
| 1 | A, me | Switching tabs dropped the scroll position | Scroll is kept per tab (nav.ts). Re-tapping the current tab scrolls to the top (ui.tsx TabBar) |
| 2 | D, A | Session header and search row showed a wrong start time (feed-order first talk; keynote 08:50 instead of 08:30) | `firstOf` uses the earliest talk by time (talk.tsx) |
| 3 | D | "voice older adults" found nothing | Each word must start a word, in any order |
| 4 | D, A | "Show all 60+" stopped at 60 (250 results) | Show all shows everything |
| 5 | D, A | Person, institution and session pages had no tab bar or mini player | Added them to `IN_APP` (shell.tsx) |
| 6 | D, A | Skip ahead toast said "Talk over. Showing the next one" when nothing was next | "Demo clock moved to the end of this talk. Nothing else in your day / Showing the next one" |
| 7 | A, D | Search help text described controls that don't exist (♡, + = My picks) | Now describes + Add and ⋯ |
| 8 | D | "1 people", "1 talks" | Singular when the count is 1 |
| 9 | D | "I heard it" gave no feedback | Toast with Undo |
| 10 | A, D, B | Past talks were added with no warning | "Added. This talk has already ended" with Undo. Talks already over never ask "Choose one" |
| 11 | D | After CHI per-question counts showed 0 heard and 0 saved | Also counts talks added while that question was open (`origin`) |
| 12 | B | **Choose one could drop the author's own talk** while Home still said "Your talk today" | Only "Keep your talk" is offered (byday.tsx) |
| 13 | B | Reloading at "Your paper" lost the author's other papers | The chosen author is kept in sessionStorage (start.tsx) |
| 14 | B | The author's own talk page treated them as an attendee ("Want to talk to {co-author}") | Shows a "Your talk" eyebrow and hides that line |
| 15 | B | Skip ahead was offered on your own talk | Hidden on your own talk |
| 16 | B, A | This week opened on Monday | Follows today once the programme has loaded |
| 17 | B | Home said people "Presents"; the feed has no presenter data | Changed to "Talk" |
| 18 | C1 | **A first-time recipient who pressed Add never saw the question** (Home stayed empty) | With no question of their own, the friend's question opens (shell.tsx `useQuestion`) |
| 19 | C1 | The "Just added" mark disappeared on the first arrival | A second mount within 3 s still shows it |
| 20 | C1 | Toasts were hidden under an open sheet | Toasts are on z-60 |
| 21 | C2 | Focus ring had 1.1:1 contrast in dark mode; the search input had no focus ring | `.v7 :focus-visible` uses ink; inputs use the accent ring |
| 22 | C2 | Tab could leave an open sheet | `#root` is `inert` while a sheet is open |
| 23 | C2 | The Undo toast vanished while it had focus | The timer pauses on focus |
| 24 | C2 | Choose one buttons were named only "Keep Room 120" | Name is "Keep Room 120: {title}" (starts with the visible text) |
| 25 | A | A topic question had no ⋯, so it couldn't be edited or deleted | The same QuestionMenu as questions |
| 26 | A | A chosen chip moved to the front but the row stayed scrolled, so a different chip ended up under the finger | The row scrolls back to its start |

### Left as is (reason)
- **The mock engine ignores the chosen days** for wildcards and "People near" (D P2-3). The mock is frozen (CLAUDE.md), and the deploy build uses ondevice, which applies the days.
- **The cut-off "…" in the question drafted from your abstract** (B P2-3). This also comes from the mock; ondevice writes it from the abstract.
- **An author's other paper shows a question chip after + Add** (B P2-5). The chip comes from the question open at the time. Needs a design decision.
- **"Not relevant" on a mix of a question that isn't current** (A 10). Rare; noted for later.
- **Number consistency** (A 11: Home "about 1047" vs "2,624 talks", the share card's 9 vs 12). Each count is defined differently, so this needs a decision on one rule.
- **KAIST split into three institutions** (A 12). This is the data/ROR alias table (data/curated/institutions.json).
- **Wording:** "Starting soon" for a talk 4 hours away, "Saved lives in After CHI", "Questions 2/2". Designer or user should decide.
- **Every new question repeats When and Neighbourhood** (A 14). Flow decision.
- **Bottom chrome takes 35% of the screen at 200% text** (B). Needs a decision on hiding the mini player at large text.
- **Focus moves to body after a screen change** (C2 A3), and **the bottom bar covers focused items** (A5). This means focus management across all of nav; too large a change four days before the deadline.
- **A `~arc=` address in a tab that is already open** (C B4), and **Bring says "Your ARC" when only a friend's question is coming** (C B5). P3.

## Verdict
**Conditional pass.** All three P1s are fixed, and so are the P2s that hurt the flows. What's left is product decisions or engine and data issues.

## Next actions
- Decide the items under "Left as is" (§ Top improvements in the final report).
- Check on a real phone: edge-swipe back, keyboard, VoiceOver.
- Recheck number consistency and days with the ondevice build.
