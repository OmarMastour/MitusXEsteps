# Patient journey simulation: Hédi fills in the form

> **Simulated heuristic walkthrough – not a substitute for testing with real older patients.**
> The numbers are measured by a script; the thoughts in quotes are ours, written to illustrate.

The same content is in the app at **`/simulation/hedi`**, driven by `frontend/src/data/simulation_hedi.json`.
Raw measurements: [`docs/simulation/measurements_before.json`](simulation/measurements_before.json) and
[`measurements_after.json`](simulation/measurements_after.json), produced by `scripts/walkthrough_hedi.py`.

## Persona

Hédi Mansour is 71 and lives with his daughter. In six months he went from 74 to 68 kg. His dentures hurt
when he chews, he fell at home on 1 October and has walked less since, and he rarely goes out.
For this walkthrough we assume:
- **Vision:** reduced near vision, so he zooms the tablet to 150%.
- **Hands:** slower, less precise taps.
- **Device:** he uses a tablet, in the waiting room or at home.
- **Help:** his daughter may sit with him.
- **Tech:** he isn't tech-savvy.

## Method

- **Emulated device:** Playwright on Chromium, a tablet of 820 × 1180 px at 150% zoom. That is a 547 × 787 CSS-px viewport at device-pixel ratio 1.5, with touch, and the language set to fr-FR.
- **Keyboard-only pass:** Tab from the top of the page to the Save button, recording which focused elements have no visible focus style.
- **Measured:**
  - font sizes;
  - every interactive target's size (WCAG 2.2 asks for at least 24 px; we aim for 44 px);
  - page length in screens;
  - clinic words on the page;
  - what happens when "14/03/1955" is typed;
  - whether an answer survives a reload;
  - where an error appears.
- **Clinician pass:** the clinician view on a 1366 × 768 laptop.

## Walkthrough (original form)

| # | Step | What Hédi does / might think | Measured | Friction |
|---|---|---|---|---|
| 1 | Opens the form ![](../frontend/public/simulation/before-1-top.webp) | Zooms in. *"The letters are tiny. And it goes on and on."* | 14 px labels and answers · 4.3 screens at 150% · 46 of 49 targets < 44 px | **Major** |
| 2 | Weight questions ![](../frontend/public/simulation/before-2-body.webp) | *"Did not plan? I never planned anything."* | 7 clinic words, no helper text | Minor |
| 3 | Protein foods per week ![](../frontend/public/simulation/before-3-protein.webp) | *"Eggs in a week… Monday, Tuesday… Two?"* | 4 weekly counts typed into 40 px number boxes | **Major** |
| 4 | Date of birth ![](../frontend/public/simulation/before-4-date.webp) | Types 14/03/1955. *"Good."* | Accepted by Chromium (fr-FR and en-US). Native date fields have no visible keyboard focus. Tablet picker not testable | Minor |
| 5 | Takes a break | *"Where did my answers go?"* | An answer is **not** kept after a reload. No "continue later" | **Major** |
| 6 | Presses Save, a name is missing ![](../frontend/public/simulation/before-5-error.webp) | *"Which ones? I can't see anything highlighted."* | 12 px error, 348 px above the Save button · 29 Tab presses to reach Save | **Major** |

**The dietitian, between two appointments** ![](../frontend/public/simulation/before-6-clinician.webp)
- The first flag starts 387 px down, and only 1 of the 3 flags is fully visible on a 1366 × 768 laptop.
- After the visual upgrade, the header shows all three rule results at a glance, each linked to its card, and the strongest card comes first.
  - Measured trade-off: the first full card now starts lower (550 px; 0 of 3 fully visible), because the summary takes that space.
- The three flag reasons are 99 words long, about 30 s to read.
- Deciding one flag takes 3 actions.
- Verdict: workable. The new hero header and the near-threshold badges help her see where to look first.

## The 3 things that slow Hédi down most (ranked by impact)

### 1. One long page that forgets him
- **What happens:** all four sections are on one page, and nothing is kept until he presses Save at the very end.
- **Why:** he is likely to stop half-way, for a break or a call. If he loses his answers, he has to start again or he gives up.
- **Evidence:**
  - 4.3 screens to scroll at 150% zoom;
  - 29 Tab presses to reach Save;
  - an answer is lost after a reload.
- **Fix: comfortable mode.**
  - One short screen at a time with a progress bar (step 1 of 6).
  - Big Back/Next buttons.
  - Answers kept on the tablet as he goes. The next time he opens the form, it says "Draft restored".
- **After:** 6 short steps (the longest is 2.6 screens at 150% zoom, down from 4.3); the answer is kept after a reload; every keyboard stop shows focus.

### 2. Text and buttons too small for his eyes and hands
- **What happens:** labels and answers are 14 px and errors are 12 px. Most targets are under 44 px; the smallest is 20 px.
- **Why:** with reduced near vision and less precise taps, he misreads small text and misses small targets. A tiny error far from the button goes unnoticed.
- **Evidence:**
  - 46 of 49 targets under 44 px;
  - the error appears 348 px away from the Save button.
- **Fix:**
  - 18 px answers and 20 px questions;
  - every control at least 48 px;
  - errors in plain words, at 17 px, right under the question (e.g. "Please write your full name").
- **After:** 0 targets under 44 px (smallest 48 px); the error sits 60 px under its question.

### 3. Clinic words, and counting in his head
- **What happens:** the form says "did not plan", "protein foods" and "portions", and asks for four weekly counts.
- **Why:** unfamiliar words make him hesitate or guess. Weekly counts are mental arithmetic, and typing on a tablet keyboard is slow.
- **Evidence:** 7 clinic words with no helper text; 4 weekly counts to work out and type.
- **Fix:**
  - a plain-language line under every question (e.g. "Did you lose weight without trying to?");
  - − / + buttons with a picture for each food ("a guess is fine");
  - "Read aloud" on every question, using the browser's speech, offline;
  - "Who is filling in this form?", so his daughter's help is recorded.
- **After:** helper text under every question and no clinic words left on any screen; 52 px − / + buttons with no typing; a Read aloud button on each question.

### Also changed: dates
The walkthrough **did not confirm** a date-typing problem: Chromium accepted "14/03/1955". We still replaced the date picker with three labelled boxes (Day / Month / Year):
- the picker differs by device (on a tablet it is a wheel or a calendar, 71 years back);
- the native fields showed no keyboard focus.

Typing 14031955 now fills the three boxes.

## Before / after

| Fix | Before | After |
|---|---|---|
| 1. One screen at a time | ![](../frontend/public/simulation/before-1-top.webp) | ![](../frontend/public/simulation/after-1-top.webp) |
| 2. Size and errors | ![](../frontend/public/simulation/before-5-error.webp) | ![](../frontend/public/simulation/after-5-error.webp) |
| 3. Plain words, steppers | ![](../frontend/public/simulation/before-3-protein.webp) | ![](../frontend/public/simulation/after-3-protein.webp) |
| Dates | ![](../frontend/public/simulation/before-4-date.webp) | ![](../frontend/public/simulation/after-4-date.webp) |

The before screenshots were taken once, on the original form (commit `1a10181`). Running `python scripts/walkthrough_hedi.py after` retakes the after screenshots.

## Limits

- A script can't feel confusion, fatigue or embarrassment. The quotes are illustrations.
- Everything was measured in desktop Chromium emulating a tablet. Real tablets, screen readers and native pickers were not tested.
- **Nothing replaces watching a few real older patients, and their families, fill the form in.** That is the next step.
