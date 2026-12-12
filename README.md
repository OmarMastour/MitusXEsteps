# MitusXEsteps: nutrition intake + clinician view

A hiring exercise with fictional data. It covers:
- a digital version of the Zero Family Clinic outpatient nutrition form;
- a one-screen clinician view with flag rules and smart-insole charts;
- a decision on what to do with a consumer DNA report (see [DECISIONS.md](DECISIONS.md)).

**Stack:** React 18 + Vite + TypeScript, Tailwind + shadcn/ui, Recharts, react-hook-form + zod, React Router · FastAPI + SQLite (stdlib `sqlite3`) + pandas.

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
pytest                            # 31 tests

cd ../frontend                    # in a second terminal
npm ci
npm run dev                       # http://localhost:5173 (proxies /api → :8000)
```

### Browser check and screenshots
```bash
npm run setup:browser   # once: Playwright (pinned) + Chromium into the backend venv
npm run check:browser   # no need for `npm run dev`; ports 8000/5173 may be in use
```
The script never touches the demo database. It:
1. seeds a **temporary** database;
2. starts its own API and Vite server on free ports;
3. takes the screenshots below from that clean seeded state, at 820 px and 1366 px;
4. checks for console errors, warnings and failed requests;
5. blocks a decision without a note, then records a real one;
6. stops the servers and deletes the temporary database.

## Screenshots

| Clinician view | Patient form |
|---|---|
| ![Clinician view](docs/screenshots/clinician-desktop.png) | ![Intake form](docs/screenshots/intake-desktop.png) |

- **Expanded:** evidence, chart tooltip on the fall day, DNA card. See [clinician-expanded.png](docs/screenshots/clinician-expanded.png).
- **Tablet (820 px):** [clinician-tablet.png](docs/screenshots/clinician-tablet.png) · [intake-tablet.png](docs/screenshots/intake-tablet.png).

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
- **Patient sex** is not on the form, so it is not stored and not used. Some guidelines use sex-specific cut-offs; none of the three rules here does.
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
- **One patient** (ZFC-0417). The CSV path is stored on the patient record, and there is no upload or device integration.
- **No authentication or roles.** Anyone who can reach the app can see the DNA report and record decisions. The dietitian name is typed, not taken from a login.
- **The DNA access log can't identify the user.** It records *that* the report was read, consent changed or the report deleted, and *when*, but not *who*, because there is no login.
- **Thresholds are not clinically validated for this clinic.** They come from GLIM / MUST / MNA / EWGSOP2 / Perera 2006, plus one clinic heuristic (−30% steps). The 0.10 m/s meaningful change was established on standardised walk tests; applying it to free-living insole speed is an assumption.
- **R1 relies on a recalled weight.** The 6-month weight is what the patient remembers, not a measurement.
- **No migrations, no backups.** SQLite file in `backend/data/`.
- **Light theme only.** No i18n; the copy is English only.
- `uvicorn` runs without `--reload`: its file watcher hung on Windows during testing.

## What I'd do next
1. **Auth and roles.** A dietitian login (the decision name comes from the session), with DNA access restricted to the treating clinician and an access-log viewer.
2. **Validate the thresholds** with the clinic's dietitians on past cases. In particular, check the R3 window and the −30% cut-off, and whether R2 should have a strong level.
3. **Multiple visits per patient.** Store weight history so R1 uses measured weights, not recalled ones, and show flag trends across visits.
4. **Insole ingestion.** Upload or device sync, with data-quality alerts (e.g. many days not worn).
5. **Front-end tests.** Playwright in CI on top of the screenshot script, plus axe-core accessibility checks.
6. **Translations** (French / Arabic) for the patient form, and a print view of the clinician summary.

## Layout
```
backend/   main.py (routes) · models.py · db.py · rules.py · insole.py · seed.py · tests/ · requirements*.txt (pinned)
frontend/  src/pages/{IntakeForm,ClinicianView}.tsx · src/components/ · src/api.ts · src/types.ts
scripts/   py.mjs (cross-platform venv runner) · screenshots.py
input/     given files (never modified)
docs/      screenshots/ (generated by scripts/screenshots.py)
```
