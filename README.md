# Mitus AI×eSteps Health: nutrition intake + clinician view

**New here? Read [START_HERE.md](START_HERE.md) first.**

An exercise built on fictional data. It covers:
- a digital version of the Zero Family Clinic outpatient nutrition form;
- a one-screen clinician view with flag rules and smart-insole charts;
- a decision on what to do with a consumer DNA report (see [DECISIONS.md](DECISIONS.md));
- a **Spot the mistakes** page that corrects a flawed answer about Hédi (see [below](#spot-the-mistakes)).

**Stack:** React 18 + Vite + TypeScript, Tailwind + shadcn/ui (Radix), Recharts, motion, react-hook-form + zod, React Router · FastAPI + SQLite (stdlib `sqlite3`) + pandas.

## What's new in the final round, and why it matters

| What | Why it matters |
|---|---|
| **Hédi's journey, simulated** ([`/simulation/hedi`](docs/simulation_hedi.md)): a Playwright walkthrough of the form on a tablet at 150% zoom plus a keyboard-only pass, the 3 biggest slow-downs ranked with measurements, and before/after screenshots. | The form is for 71-year-olds with reduced vision and less precise taps. Measured problems (14 px text, 46 of 49 targets under 44 px, nothing kept after a reload) became fixes. |
| **Comfortable mode** for the patient form (the default): one short step at a time, 18–20 px text, targets ≥ 48 px, plain-language help, steppers with pictures, Day/Month/Year boxes, plain errors next to the field, Read aloud, "Filled in by", and a draft kept on the device. | Re-measured after the fixes: 0 targets under 44 px, the longest screen 2.6 screens (was 4.3), answers survive a reload, every keyboard stop shows focus. |
| **Triage roster** (`/patients`, the landing page) with **5 synthetic personas** (healthy, borderline, low intake, insole rarely worn, frail) plus Hédi. | Shows the rules on more than one case: each persona is a test fixture with known expected flags. Everything synthetic is labelled *Synthetic persona – fictional data* and lives in `data/synthetic/`, never in `input/`. |
| **Near-threshold margins** on every rule: "steps −33.9% (threshold −30%, margin 3.9 pts)". | The dietitian sees *how* close a result is, so borderline cases (fired or not) are not hidden by a yes/no. Display only. |
| **Recovery since the fall**: weekly slope, recovering/stalled/declining, an indicative date back to baseline. | Answers "is he getting better?" without changing any rule. |
| **Protein gap helper** (ESPEN 1.2–1.5 g/kg/day vs a rough count from the form) with soft, easy-to-chew options. | Turns R2 into a concrete starting point. Labelled *estimate – for the dietitian to adjust*; never uses the DNA report. |
| **Printable patient handout**, only from the signed-off section 5 and the accepted flags, with fixed wording. | The patient leaves with plain next steps; nothing is generated and nothing unapproved is printed. |
| **Visual upgrade**: patient hero with a rule summary ring (not a risk score), chart bands and richer tooltips, motion, toasts, skeletons; light by default with an optional **dark mode** that is remembered. | Faster to scan; AA contrast in both themes; every animation follows *prefers-reduced-motion*. |
| **Checks**: 52 tests, axe-core on every page (light, dark, reduced motion), layout shift, image budget, a 90 s [demo video](docs/demo.webm). | See [Final checks](#final-checks). |

## How to run

**Tested on:**
- **Python 3.11.9 and 3.14.5.** 3.11 is the minimum (pandas 3 needs it).
- **Node 24.16.0 / npm 11.13.0.** This is the only Node version tested.
- **Windows 11.** macOS and Linux use the same scripts, but I haven't run them there.

The full clean install below was run from a fresh `git clone` with both Python versions.

```bash
git clone <repo> MitusXEsteps && cd MitusXEsteps
npm run setup   # npm ci (root + frontend, from the lockfiles), backend venv + pinned pip install, seed DB
npm run dev     # API on http://localhost:8000, app on http://localhost:5173
```
`npm run setup` creates the venv with `python` (Windows) or `python3`. To use another interpreter, set `MITUS_PYTHON`, e.g. `MITUS_PYTHON=/usr/bin/python3.11 npm run setup`.

Then open:
- Patient form: http://localhost:5173/intake
- Clinician view: http://localhost:5173/clinician/ZFC-0417

Other scripts: `npm test` (pytest), `npm run typecheck`, `npm run build`, `npm run seed` (resets the demo data).

### Manual alternative
```bash
cd backend
python -m venv .venv
.venv/Scripts/activate            # Windows;  source .venv/bin/activate on macOS/Linux
pip install -r requirements.txt   # pinned versions
python seed.py
uvicorn main:app --port 8000      # API docs at http://localhost:8000/docs
pytest                            # 52 tests

cd ../frontend                    # in a second terminal
npm ci
npm run dev                       # http://localhost:5173 (proxies /api → :8000)
```

### Browser check and screenshots
```bash
npm run setup:browser   # once: Playwright (pinned) + Chromium into the backend venv
npm run check:browser   # no need for `npm run dev`; ports 8000/5173 may be in use
npm run check:a11y      # axe-core on every page (light, dark, reduced motion) + layout shift + image sizes
npm run personas        # regenerate data/synthetic/*.csv (deterministic; `npm run setup` does it too)
backend/.venv/Scripts/python scripts/record_demo.py      # docs/demo.webm (macOS/Linux: .venv/bin/python)
backend/.venv/Scripts/python scripts/walkthrough_hedi.py after   # re-measure the simulation
```
The script never touches the demo database. It:
1. seeds a **temporary** database;
2. starts its own API and Vite server on free ports;
3. takes the screenshots below from that clean seeded state, at 820 px and 1366 px;
4. checks for console errors, warnings and failed requests;
5. blocks a decision without a note, then records a real one;
6. stops the servers and deletes the temporary database.

## Screenshots

**Demo video (90 s):** [docs/demo.webm](docs/demo.webm). It shows the roster → Hédi → flags and near-threshold → trend → accept with a note → handout → simulation → comfortable intake.

| Roster | Clinician view |
|---|---|
| ![Roster](docs/screenshots/roster.webp) | ![Clinician view](docs/screenshots/clinician-desktop.webp) |
| **Comfortable patient form (820 px)** | **Dark mode** |
| ![Comfortable intake](docs/screenshots/intake-comfortable.webp) | ![Dark mode](docs/screenshots/clinician-dark.webp) |

More screenshots (all WebP, ≤ 100 KB):
- [profile drawer](docs/screenshots/roster-profile.webp)
- [expanded evidence and tooltip](docs/screenshots/clinician-expanded.webp)
- [printed handout](docs/screenshots/handout-print.webp)
- [classic form](docs/screenshots/intake-desktop.webp)
- tablet: [clinician](docs/screenshots/clinician-tablet.webp) · [form](docs/screenshots/intake-tablet.webp)

## Using the interface

The app opens on **Patients**. The header holds the logo (a heart crossed by a step trace: nutrition plus the eSteps insole), four links and the light/dark switch. Light is the default; dark mode is only used when chosen, and the choice is remembered.

**Patients (`/patients`)**
- Four counters at the top: patients with a strong flag, review only, not enough data only, no flags.
- **Hédi first**, as the exercise case, with a card beside him that opens *Hédi's Journey Simulation*.
- **Check other personas** below: the five synthetic personas, sorted for triage (strong → review → not enough data). Each is labelled *Synthetic persona – fictional data*.
- Every card shows the story in one line, habit chips from the form, a steps sparkline with fall markers, and the flag badges. Two buttons: **Profile** (a side panel with background, goals and worries; Esc closes it and focus returns) and **Open clinician view**.

**Clinician view (`/clinician/:id`)**
- **Patient header:** avatar, key numbers that count up, and a rule ring with one segment per rule (R1–R3). Each segment links to its flag card. It is a summary of rule results, not a risk score.
- **Flag cards**, strongest first: the reason with the real numbers, a *near threshold* badge when a result is close to its cut-off, an expandable table of numbers, and **Accept / Dismiss** with a required note and name. A toast confirms each decision, which is kept as history.
- **Smart insole panel:** steps per day with a 7-day median band, gait speed with the 0.8 m/s line, the fall and visit markers, gaps for days not worn, and a tooltip with exact values.
- **Recovery since the fall** and **Protein gap** cards: display-only helpers that never change a flag.
- **Section 5 (for the dietitian):** notes, next steps for the patient, name and sign-off. After sign-off, a **Patient handout** link opens a printable page with only the accepted advice.
- Form answers and the DNA report card are collapsed by default. The DNA card says the report is stored but not used, and has a delete button.

**Patient form (`/intake`)**
- A switch at the top chooses **Step by step, larger text** (default) or **All on one page**. It stays in the same place in both modes.
- Step by step: a progress bar, one short section per screen, 18–20 px text, buttons at least 48 px, +/− steppers with pictures, Day/Month/Year boxes, **Read aloud** on each question, and errors written next to the field. Answers are kept on the device, so a reload does not lose them.
- Age, BMI and weight change are worked out live and shown in plain words.

**Hédi's Journey Simulation (`/simulation/hedi`)**
- Hédi's persona and assumptions, then his journey through the original form step by step, with what was measured at each step.
- **Hover (or tap) any screenshot** to see it large above the page; Esc or a click closes it.
- The 3 things that slowed him down, each with its fix and before/after numbers, then side-by-side **Before / After** screenshots.
- **Try it as Hédi** opens the form pre-filled in step-by-step mode; nothing is sent.

**Accessibility and motion:** keyboard-operable everywhere with visible focus, AA contrast in both themes, and every animation turned off when the system asks for reduced motion.

## Spot the mistakes

Page: **`/spot-the-mistakes`** (in the header). The brief gives a flawed answer about Hédi and says it has 3 to 5 mistakes; we found 6.

> Hédi has the ACTN3 XX result, so his muscles need 30% more protein: set his target to 1.6 g per kg per day automatically. Keep his name, birth date and file number in the same table as his DNA data, so the dietitian finds his file quickly. The app should send him the new diet plan directly, to save the dietitian's time. His weight went from 74 to 68 kg in 6 months, which is normal at his age.

How the page works: the answer is shown first with nothing marked, so the reader can try. **Reveal the 6 mistakes** underlines and numbers them; clicking one jumps to its card. Each card has a red *Wrong* box, a green *Fix* box and a *See it in the app* link.

| # | Mistake | Why it is wrong | Fix (and where the app does it) |
|---|---|---|---|
| 1 | "ACTN3 XX → 30% more protein" | A common variant (~18% of Europeans) linked to sprint performance, not protein needs; "30% more" has no baseline. | Base protein on his clinical picture. The DNA report is stored, not used (DNA card). |
| 2 | "1.6 g/kg/day" | Comes from mistake 1, and is above the usual range for older adults without a kidney check. | Suggest 1.2–1.5 g/kg/day (≈ 82–102 g at 68 kg; he eats ≈ 32 g) (Protein gap card). |
| 3 | "…automatically" | No professional review; nobody accountable. | The app suggests; the dietitian confirms with a note (Accept / Dismiss). |
| 4 | Identity in the same table as DNA | Genetic data is special-category under GDPR Art. 9; mixing it with identity widens access and blocks separate deletion. | Separate table linked by patient ID, logged access, consent, delete on its own (DNA card). |
| 5 | "Send him the plan directly" | Unreviewed errors; his preferences and dentures ignored; nobody to explain it. | Dietitian reviews and signs off first; only then the handout (Handout page). |
| 6 | "74 → 68 kg is normal" | −8.1% in 6 months; over 5% is a malnutrition criterion (GLIM / MUST). | Flag for review (rule R1) and look for causes: dentures, appetite, less walking since the fall. |

## What it does

**Patient form (`/intake`)**
- The paper sections 1–4, with structured inputs and validation (plausible ranges, no future dates).
- Age, BMI and % weight change are calculated live and shown read-only.
- Section 5 is shown as "completed by the clinic".

**Clinician view (`/clinician/:patientId`)**
- **Header:** age, file, visit date, BMI and 6-month weight change.
- **Flags panel**, titled "Suggested for dietitian review". Each card shows the reason with the actual numbers, the source (form / insole), and an expandable table of the numbers. To record a decision, the dietitian clicks **Accept / Dismiss**, with a required note and their name. Every decision is stored with a UTC timestamp, append-only, and shown as history.
- **Insole panel:**
  - summary tiles (September baseline vs the 7 days up to the visit, and missing days);
  - steps per day with a 7-day rolling median;
  - gait speed with a 0.8 m/s line;
  - a fall marker, the visit marker, and gaps for missing days;
  - tooltips with the exact values and the event text, and a full data table.
- **Section 5:** notes, dietitian name, sign-off. The server stamps the sign-off time.
- **Collapsed by default:** the form answers and the DNA report card.

**Results for Hedi** (the brief's expected results are tested in `backend/tests/test_rules.py`):

| Rule | Result |
|---|---|
| R1 weight loss | **Review**: 74 kg (patient-recalled) → 68 kg, **−8.1%**, unplanned box ticked |
| R2 low intake | **Review**: **4/4** criteria (2 meals, appetite less, 6 protein servings/wk, chewing problems) |
| R3 mobility | **Strong**, raised by the 1 Oct fall. Over 19–25 Nov vs the September baseline: **gait 1.03 → 0.825 m/s (−0.205 m/s)** ✓ and **steps 4,614.5 → 3,052 (−33.9%)** ✓. EWGSOP2 ≤ 0.8 m/s ✗ (0.825) |

R3 now fires for Hedi under each of the three windows compared in [DECISIONS.md](DECISIONS.md#r3-mobility-decline-and-why-it-no-longer-hinges-on-one-window), on the personal gait drop. Steps alone are only past −30% with the calendar window. Medians are used throughout; the brief's "~3,160 vs ~4,660 (−32%)" came from means.

## Design choices (summary; details in DECISIONS.md)

**Rules**
- The rules live only in `backend/rules.py`. They are pure functions with one commented `THRESHOLDS` dict.
- The front end never computes a flag; it only shows what the API returns.
- Every rule returns fired / "not enough data" / not fired, so it can't stay silent.
- **R3's primary gait criterion** is a drop against the patient's own baseline. EWGSOP2's 0.8 m/s cut-off is for a standardised 4 m test, not free-living insole speed, so it is kept as a supporting criterion only.

**Data**
- Missing insole days are missing, not zero.
- Short-wear days (<8 h) are excluded from the statistics but still visible.

**DNA report**
- Stored in a separate table and loaded only when the card is opened, with every access logged.
- Consent is recorded, and the report can be deleted in one click.
- It is never used by the rules.

**UI**
- Amber = review, red = strong, always with an icon and a label.
- No dual-axis charts.
- Labels on every input, keyboard-operable controls, AA contrast, and a layout that works at tablet width.

## Data notes: what is not in the inputs

Nothing on the paper form was unreadable. These points were not in the inputs, or needed interpretation:
- **Patient sex** is not on the form. The final-round brief describes Hédi as a man, so his roster profile says "Male", with that source noted. No rule uses sex.
- **Hédi's profile** holds only facts from the inputs. His background, goals and worries are shown as *Not recorded*: they are never invented. The five personas are fictional on purpose, and labelled as such.
- **Consent to share the DNA report** is not stated anywhere. It is stored as *Not recorded*.
- **The DNA report names "Hedi M."**, not the full name or file number. It is linked to ZFC-0417 on the assumption that the patient brought it in.
- **Paper free text mapped to structured fields:**
  - "1 yogurt" → dairy 1/day + "yogurt";
  - "rarely goes out" → daylight *rarely*;
  - "1 time" → falls 1;
  - "eggs 2, meat 1, fish 0, lentils/beans 3" → four numbers.
- **The paper signature line** became a sign-off checkbox with the dietitian's name and a server timestamp.
- **Medicines:** "for blood pressure" is kept as written. No drug names are given.
- **The insole data runs to 29 Nov**, 4 days after the visit (25 Nov). Those days are charted but not used by R3.

## Limitations
- **One real exercise case** (ZFC-0417) plus 5 synthetic personas. CSV paths are stored on the patient record; there is no upload or device integration.
- **The simulation is heuristic.** A script cannot feel confusion or fatigue, and real tablets, screen readers and native pickers were not tested. Test with real older patients and their families before relying on the fixes.
- **Display-only helpers are rough.** The "near" bands, the recovery slope and ETA, and the protein portion assumptions are not validated. None of them feeds a rule.
- **FHIR export: skipped** (lowest priority). The data maps naturally onto a QuestionnaireResponse plus Observations (weight, steps, gait speed).
- **Layout shift is measured, not assumed.** The worst page now scores 0.0012 CLS (Core Web Vitals "good" is ≤ 0.1).
- **No authentication or roles.** Anyone who can reach the app can see the DNA report and record decisions. The dietitian name is typed, not taken from a login.
- **The DNA access log can't identify the user.** It records *that* the report was read, consent changed or the report deleted, and *when*, but not *who*, because there is no login.
- **Thresholds are not clinically validated for this clinic.** They come from GLIM / MUST / MNA / EWGSOP2 / Perera 2006, plus one clinic heuristic (−30% steps). The 0.10 m/s meaningful change was established on standardised walk tests; applying it to free-living insole speed is an assumption.
- **R1 relies on a recalled weight.** The 6-month weight is what the patient remembers, not a measurement.
- **No migrations, no backups.** SQLite file in `backend/data/`.
- **No i18n;** the copy is English only.
- `uvicorn` runs without `--reload`: its file watcher hung on Windows during testing.

## What I'd do next
1. **Auth and roles.** A dietitian login (the decision name comes from the session), with DNA access restricted to the treating clinician and an access-log viewer.
2. **Validate the thresholds** with the clinic's dietitians on past cases. In particular, check the R3 window and the −30% cut-off, and whether R2 should have a strong level.
3. **Multiple visits per patient.** Store weight history so R1 uses measured weights, not recalled ones, and show flag trends across visits.
4. **Insole ingestion.** Upload or device sync, with data-quality alerts (e.g. many days not worn).
5. **Usability sessions with 5–8 older patients** (and a family member) on a real tablet, to confirm or overturn the simulation.
6. **Translations** (French / Arabic) for the patient form and handout; a FHIR R4 export; CI running the browser and axe checks.

## Layout
```
backend/   main.py (routes) · models.py · db.py · rules.py · insole.py · nutrition.py · personas.py · seed.py · tests/
frontend/  src/pages/{Roster,ClinicianView,IntakeForm,SimulationHedi,Handout,SpotMistakes}.tsx · src/components/ · src/data/simulation_hedi.json
scripts/   py.mjs · harness.py · screenshots.py · a11y_check.py · walkthrough_hedi.py · generate_personas.py · record_demo.py
input/     given files (never modified)
data/      synthetic/ (generated persona CSVs, labelled; never mixed with input/)
docs/      simulation_hedi.md · screenshots/ · demo.webm
```

## Final checks

Run on branch `feature/final-polish` (Windows 11, Python 3.14 venv, Node 24).

| Check | Result |
|---|---|
| `npm test` (pytest) | **52 passed**: the 32 earlier tests unchanged, plus 8 persona/roster, 9 insight and 3 deployment tests |
| `tsc --noEmit`, `npm run build` | clean; Recharts lazy-loaded in its own chunk (≈ 119 kB gzip), loaded only by the clinician view |
| `npm run check:browser` | roster order, profile drawer (Esc, focus return), every persona's flags, dark mode, comfortable mode, decision flow plus toast, handout; **no console errors, warnings or failed requests** |
| `npm run check:a11y` | axe-core (WCAG 2.x A/AA) on 12 pages plus every comfortable step, light and dark, plus reduced motion: **0 serious/critical** |
| Reduced motion | cards do not move and numbers are final at first paint (tested) |
| Layout shift | max CLS 0.0012 across all pages (limit 0.1) |
| Images | every image served on the checked pages ≤ 100 KB (largest 47 KB); simulation and README screenshots ≤ 100 KB (largest 98 KB) |
| Clean clone | `git clone --branch feature/final-polish` → `npm run setup` (≈ 3 min) → `git status` clean (persona CSVs regenerated byte-for-byte) → `npm test` 49 passed → `npm run dev` serves the roster in triage order. `npm ci` reports 3 advisories in front-end dev dependencies (not fixed: `npm audit fix --force` would make breaking upgrades) |

