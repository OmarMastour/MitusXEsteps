# Start here

Mitus AI×eSteps Health: a nutrition intake form and clinician view, built as an exercise on fictional data.

## Links

| What | Link |
|---|---|
| Live app (Vercel) | **https://YOUR-APP.vercel.app** ← replace with the deployed URL |
| Source code (GitHub) | https://github.com/OmarMastour/MitusXEsteps |
| Full write-up | [README.md](README.md) |
| Decisions and reasoning | [DECISIONS.md](DECISIONS.md) |
| Hédi's simulation write-up | [docs/simulation_hedi.md](docs/simulation_hedi.md) |
| Demo video (90 s) | [docs/demo.webm](docs/demo.webm) |
| Screenshots | [docs/screenshots/](docs/screenshots/) |
| Given input files | [input/](input/) |

## Pages to open in the live app

| Page | Path | What to look at |
|---|---|---|
| Patients | `/patients` | Hédi first, then 5 synthetic personas sorted for triage |
| Hédi's clinician view | `/clinician/ZFC-0417` | The 3 flags, insole charts, accept / dismiss with a note |
| Patient form | `/intake` | Step-by-step mode with large text, or all on one page |
| Hédi's Journey Simulation | `/simulation/hedi` | How a 71-year-old gets through the form, and the 3 fixes |
| Spot the mistakes | `/spot-the-mistakes` | A flawed answer about Hédi, with 6 mistakes explained |
| Patient handout | `/handout/ZFC-0417` | Available after the dietitian signs off |

## Suggested 5-minute tour

1. Open **Patients**, then **Open clinician view** on Hédi.
2. Read the flags, expand **Show the numbers**, accept one with a short note.
3. Sign off in section 5, then open the **Patient handout**.
4. Visit **Hédi's Journey Simulation** and hover a screenshot.
5. Finish with **Spot the mistakes** and press **Reveal the 6 mistakes**.

## Run it locally

```bash
npm run setup   # Python venv, packages, demo data
npm run dev     # app on http://localhost:5173
npm test        # backend tests
```

## Notes on the live demo

- The data is fictional. The five personas besides Hédi are synthetic and labelled as such.
- The online database is a demo copy that resets when the server restarts, so decisions you record may disappear.
