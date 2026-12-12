# Decisions

## Part 4: the GeneStep DNA report

**Decision: store it, do not use it.** I agree with the recommended approach. After reading the report, I see no reason to use any of it clinically.

The report stays on the patient record as an attached document, labelled
*"Consumer wellness test – not a clinical test – not used in flags or advice."*
It never feeds the rules: `rules.py` has no access to it, and `test_dna_report_store_and_delete` checks that the flags are unchanged after the report is deleted.

### Why not adopt "Increase your protein by 30%" (ACTN3 XX)
- **The vendor itself rates the evidence as "limited".**
- **ACTN3 XX is common.** Around 18% of Europeans carry it. Its known association is with sprint and power performance in athletes, not with dietary protein needs.
- **"+30%" cannot be acted on.** It has no baseline (30% of what? of current intake, of a reference intake, per kg?), so it can't be turned into an instruction.
- **The clinical reason is stronger and already on file.** Hedi likely does need more protein. The grounds are his age (71), −8.1% weight in 6 months, 2 meals/day, about 6 protein servings a week, chewing pain and reduced mobility after a fall. That is what R1, R2 and R3 surface, and it is what the DNA card shows under *"Clinical reasons to act on instead"*.

### VDR (Ff) and MTHFR (CT)
The suggested actions are reasonable, but for clinical reasons, not genetic ones:
- **Vitamin D:** he rarely goes outside in daylight, is 71, fell in October and eats little dairy (1 yogurt/day). These are sufficient grounds for a 25(OH)D test without the genotype.
- **Folate:** a blood test is a clinical choice when intake is poor. MTHFR CT carriers are very common, and on its own the variant has little clinical significance.

The card lists these reasons. They are built from the form answers (`dna_guidance()` in `main.py`), never from the genotypes.

### Privacy (GDPR Art. 9: genetic data is special-category data)
- **Separate table** (`dna_reports`), reached only through `/patients/{id}/dna-report`. It is not part of the form, the flags or the form-answers card.
- **Loaded on demand:** the clinician view fetches it only when the card is opened, and **every read is logged** in `dna_access_log`.
- **Consent to share is recorded** (`consent_to_share`). The inputs don't say whether Hedi consented, so it is stored as *Not recorded* (NULL) rather than guessed. The clinician can set it on the card.
- **Easy to delete:** a button with a confirmation dialog runs `DELETE /patients/{id}/dna-report`, which is a hard delete.
- *Not done (no auth in this exercise):* real role-based access control. See the README limitations.

### What the clinician sees
A collapsed card titled **"Patient-supplied DNA wellness report (not used)"**, with a one-line explanation. When opened, it shows:
- a suggested plain-language answer if the patient asks;
- the clinical reasons to act on instead;
- the vendor's results, for reference;
- the consent field and the delete button.

## R3: mobility decline, and why it no longer hinges on one window

R3 fires if **any** of these is true for the median over the recent window, compared with the patient's own baseline (the first 28 valid days):

| | Criterion | Source | Role |
|---|---|---|---|
| (a) | Gait speed **≥ 0.10 m/s below** the baseline median | Perera et al. 2006: substantial meaningful change | **Primary gait criterion** |
| (b) | Steps **≥ 30% below** the baseline median | Clinic heuristic, not a guideline | Activity |
| (c) | Gait speed **≤ 0.8 m/s** | EWGSOP2 | Supporting only |

**Why (a) is the primary gait criterion:** EWGSOP2's 0.8 m/s cut-off was defined for a standardised 4 m walk test. Free-living insole speed is a different measurement, usually slower and noisier, so an absolute cut-off isn't directly comparable. A drop against the patient's *own* insole baseline compares the measurement with itself.

**Hedi, under each window considered** (baseline 1–30 Sept: 4,614.5 steps, 1.03 m/s; all values are medians):

| Window | Steps | (b) | Gait | (a) Δ gait | (c) | R3 |
|---|---|---|---|---|---|---|
| **7 calendar days ending on the visit date** (19–25 Nov, 6 valid days) **← used** | 3,052 (−33.9%) | ✓ | 0.825 | **−0.205** ✓ | ✗ | **fires** |
| Last 7 valid days up to the visit (18–25 Nov) | 3,261 (−29.3%) | ✗ | 0.83 | **−0.20** ✓ | ✗ | **fires** |
| Last 7 valid days up to the end of the data (22–29 Nov) | 3,386 (−26.6%) | ✗ | 0.82 | **−0.21** ✓ | ✗ | **fires** |

`test_hedi_r3_fires_under_every_window` checks all three rows. The fall on 1 October raises the level to "strong" in each case.

**Before the gait-drop criterion was added,** R3 relied on steps alone for Hedi, and it fired only with the first window, close to the −30% line. The brief's "~3,160 vs ~4,660 (−32%)" came from *means*, not medians. With criterion (a) added, the result no longer depends on the window. The gait drop (about −0.2 m/s) is twice the meaningful-change threshold under all three windows.

**The window the app uses is still the 7 calendar days ending on the visit date,** with only days worn ≥ 8 h counted and at least 4 needed. A visit is assessed on data up to that visit: the 26–29 Nov days are charted but don't change it.

## Rule design
- **Thresholds are in one dict** at the top of `rules.py`, each with its source. The −30% step drop is a clinic heuristic, not a guideline, and is labelled as such.
- **Three outcomes per rule:** `Flag(level=review|strong)`, `Flag(level=insufficient_data)` or `None` (checked, not fired). A rule never fails silently:
  - R1 needs both weights.
  - R2 says "not enough data" when the unanswered items could still bring it to 2 criteria.
  - R3 needs at least 4 valid days in the window. Criteria (a) and (b) also need a 28-valid-day baseline *before* the window. Without a baseline, R3 can still fire on (c); otherwise it says "not enough data".
- **Fall raises R3 to "strong".** The fall can come from the form (fall in the last 6 months) or the insole event log. Both sources are listed in the evidence.
- **R2 is always "review".** The brief gives no strong level for R2, and I didn't invent one.
- **Flags are evaluated on every request,** never stored. Decisions are stored append-only, with a snapshot of the flag as it was when decided. A flag id is `patient:rule:visit_date`, so a new visit starts a fresh decision history.

- **R1's 6-month weight is patient-recalled.** The evidence and the reason text say so, because a recalled weight is less reliable than a measured one.

## Why no AI/LLM in the app
- **Deterministic:** the same inputs always give the same flags, and `pytest` pins them down.
- **Explainable:** every flag shows its numbers, threshold and source, so a dietitian can check it in seconds.
- **The dietitian decides:** the app only suggests, and a model would add plausible-sounding text that nobody asked for to a clinical record.

## Where AI could help next
- **OCR of scanned paper forms** into the digital form, with every field shown for human verification before saving.
- **Drafting the dietitian note** from the accepted flags, as an editable draft that the dietitian reviews and signs.

## Insole cleaning
- `insole_worn_h = 0` → **missing**. Values are NaN, the chart shows a gap, and the day is never counted as zero.
- `0 < worn < 8 h` (the two "Short wear day" rows, 3 h) → **excluded** from all statistics. The raw values still show in the tooltip and table, in brackets and marked as unreliable.
- **Baseline** = the first 28 valid days. For Hedi that is exactly 1–30 Sept (13 and 28 Sept not worn). Median: 4,614.5 steps, 1.03 m/s.
- **7-day rolling median** = calendar window over valid days only, needing at least 4 points.

## Form design
- Same 5 sections and fields as the paper form. Structured inputs where the paper allows them:
  - yes/no radios;
  - appetite and daylight as choices;
  - 4 numbers for protein foods;
  - number + type for dairy ("1 yogurt" → 1, "yogurt");
  - number of falls.
- Free text is kept where the paper has it: lives with, walking, medicines, supplements, chewing details.
- No new clinical questions. The only additions are read-only computed fields: age at the visit, BMI, and % weight change.
- **Validation in two places:** zod gives instant feedback, and Pydantic in the API is authoritative. It checks plausible ranges, that dates are not in the future, and that the date of birth is before the visit.
- **Section 5 appears only in the clinician view.** The sign-off time is stamped by the server.

## UI
- **Calm slate/teal palette.** Amber means *Review* and red means *Strong*. Each is always paired with an icon and a word, plus a coloured left border, so colour is never the only signal.
- **Two stacked charts share one time axis** (steps, gait speed) instead of a dual-axis chart. The chart colours were checked with a palette validator (lightness, chroma, colour-blind separation). The light bar colour is below 3:1 contrast, so the full data table is one click away.
- **Accessibility:** a label on every input, `aria-describedby` for errors, legends on radio groups, a skip link, visible focus rings and keyboard-operable Radix primitives.
- **Layout:** two columns on desktop, one column on tablet (checked at 820 px).

## Synthetic personas (final round)
- **Why:** one patient cannot show that the rules behave. Five fictional personas cover the cases that matter: healthy (no flags), borderline (just under R1 and R3), low intake without weight loss (R2 only), insole rarely worn (R3 "not enough data") and frail with two falls (R1 strong, R2, R3 strong). Each is a pytest fixture with its expected flags.
- **Deterministic:** `backend/personas.py` holds the profiles, forms and generator specs. `scripts/generate_personas.py` writes the 90-day CSVs with seeded NumPy, adding noise, non-worn and short-wear days, and events. A test regenerates them and compares bytes. The borderline week is calibrated to exactly −25% steps and −0.08 m/s, so it sits under the cut-offs by design rather than by luck.
- **Never mixed with the inputs:** the files live in `data/synthetic/` (with a README), never in `input/`. Profiles carry a `synthetic` flag, and the UI labels them *Synthetic persona – fictional data* on the roster, in the drawer and in the clinician view.
- **Hédi's profile stays factual:** only what the inputs say. Background, goals and worries show *Not recorded*.
- **Profiles are context, not data for rules.** Story, habits, goals and worries never feed a rule. The habit chips on the roster are built from the patient's own form answers.

## Image policy
- No image-generation key was available, so no portraits were generated. Every patient gets a **locally drawn initials avatar** (SVG, deterministic colours) tagged *Avatar · fictional*.
- No stock photos and no faces from the web, so a real person cannot be mistaken for a patient. Nothing is fetched at runtime: fonts are self-hosted with @fontsource, and images are local.
- `docs/persona_image_prompts.md` has one prompt per person, Hédi included, if portraits are added later. The app picks up `public/personas/<id>.webp` automatically and changes the tag to *AI-generated · fictional*. Hédi's prompt only states what the inputs say (age, sex).

## Motion and accessibility
- Motion is there to explain, not to decorate:
  - flag cards arrive strongest first;
  - numbers count up once;
  - charts draw in;
  - a saved decision "pops" and a toast confirms it.
- `MotionConfig reducedMotion="user"` plus CSS media queries turn movement off for people who ask for less. A check verifies it: cards have no transform and numbers are final at first paint.
- Content never depends on an animation to appear. The simulation page first used scroll-triggered reveals, which left content invisible when printed or captured, so it now animates on mount.
- **Dark mode** has its own token steps, not an inversion. Every text pair was computed at ≥ 4.5:1 (lowest 5.7:1). The choice is remembered and applied before first paint. It defaults to light; dark is the user's choice from the header toggle.
- Status is never shown by colour alone: badges carry an icon and a word, the rule ring has a word legend, and fall markers are named in the caption.
- axe-core runs on every page in both themes. It found one real bug, an unlabelled stepper input on a later step, now fixed.

## Display-only helpers: near threshold, recovery trend, protein gap, handout
- **None of them feeds a rule or a flag.** The rules are unchanged, and tests assert that flags are the same with or without them.
- **Near threshold** is defined in one place (`THRESHOLDS["near"]`): within about 1/5 to 1/3 of each cut-off, the size of ordinary week-to-week noise or a 1 kg scale difference. It is shown for fired and not-fired rules alike, because "just under" deserves as much attention as "just over".
- **Recovery trend:** a straight line through weekly medians since the last fall. It needs ≥ 3 weeks with ≥ 3 valid days each, and the date back to baseline is labelled *indicative*.
- **Protein gap:** the ESPEN 1.2–1.5 g/kg/day target against a rough count from the form. Every assumption is printed next to the number, and it is labelled *estimate – for the dietitian to adjust*.
- **Handout:** fixed, human-written sentences for each accepted flag, plus the dietitian's own "next steps for the patient". It only appears after sign-off. Clinical notes, dismissed flags and the DNA report are never printed.

## Limits of the simulation
- It is a **heuristic walkthrough by script**, not user research. The measurements are real (text size, target size, scroll length, focus, what survives a reload); the thoughts are illustrations.
- Chromium emulated a tablet, so real touch, the native date pickers, screen readers and fatigue were not tested. One expected problem, typing "14/03/1955", did not reproduce, and that is reported rather than hidden.
- One fix has a measured cost. The new header pushes the first flag card lower on a laptop (550 px against 387 px); the rule summary above it, with links to each card, is the trade.
- Next step: short sessions with 5–8 older patients and a family member on a real tablet.
