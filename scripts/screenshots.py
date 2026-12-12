"""Headless browser check of both pages + the README screenshots.

Self-contained and side-effect free for the demo data:
  1. seeds a fresh SQLite DB in a temporary folder (never touches backend/data/app.db),
  2. starts its own API and Vite dev server on free ports, pointed at that DB,
  3. checks both pages at tablet and desktop width, saves screenshots from the clean
     seeded state, then exercises the decision flow,
  4. stops both servers and deletes the temporary DB.

Run:  npm run check:browser   (after `npm run setup:browser` once)
Exits non-zero on any console error/warning, failed request or failed check.
"""
from __future__ import annotations

import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
BACKEND, FRONTEND = ROOT / "backend", ROOT / "frontend"
VENV_PY = BACKEND / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
OUT = ROOT / "docs" / "screenshots"


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_for(url: str, proc: subprocess.Popen, timeout: float = 60) -> None:
    end = time.time() + timeout
    while time.time() < end:
        if proc.poll() is not None:
            raise RuntimeError(f"server exited early while waiting for {url}")
        try:
            urllib.request.urlopen(url, timeout=2)
            return
        except Exception:
            time.sleep(0.5)
    raise TimeoutError(url)


def run_checks(base: str) -> list[str]:
    problems: list[str] = []

    def watch(page, label):
        page.on("console", lambda m: m.type in ("error", "warning") and problems.append(f"[{label}] console: {m.text}"))
        page.on("pageerror", lambda e: problems.append(f"[{label}] pageerror: {e}"))
        page.on("response", lambda r: r.status >= 400 and problems.append(f"[{label}] HTTP {r.status} {r.url}"))

    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width, tag in [(820, "tablet"), (1366, "desktop")]:  # the decision test runs last
            ctx = browser.new_context(viewport={"width": width, "height": 900}, device_scale_factor=1)
            page = ctx.new_page()
            watch(page, f"intake/{tag}")
            page.goto(f"{base}/intake")
            page.get_by_label("Full name *").wait_for()
            assert page.get_by_label("Full name *").input_value() == "Hedi Mansour"
            assert page.get_by_label("BMI, kg/m² (calculated)").input_value() == "23.0"
            # The save bar is sticky; un-stick it so the full-page capture shows it once, at the end.
            page.add_style_tag(content="[data-savebar]{position:static!important}")
            page.screenshot(path=OUT / f"intake-{tag}.png", full_page=True)

            page = ctx.new_page()
            watch(page, f"clinician/{tag}")
            page.goto(f"{base}/clinician/ZFC-0417")
            page.get_by_role("heading", name="Suggested for dietitian review").wait_for()
            page.locator(".recharts-surface").first.wait_for()
            assert page.locator("article").count() == 3, "expected 3 flag cards"
            assert page.get_by_text("Accepted by").count() == 0, "screenshots must start from a clean seed"
            page.screenshot(path=OUT / f"clinician-{tag}.png", full_page=True)

            if tag == "desktop":
                # Expanded state: R3 evidence, tooltip on the fall day, DNA card.
                page.get_by_role("button", name="Show the numbers").nth(2).click()
                page.get_by_role("button", name="Patient-supplied DNA wellness report (not used)").click()
                page.get_by_text("If the patient asks about it").wait_for()
                box = page.locator(".recharts-surface").first.bounding_box()
                page.mouse.move(box["x"] + box["width"] * 0.36, box["y"] + box["height"] * 0.5)
                page.wait_for_timeout(300)
                page.screenshot(path=OUT / "clinician-expanded.png", full_page=True)

                # A decision without a note is blocked on the client ...
                card = page.locator("article").first
                card.get_by_role("button", name="Accept").click()
                card.get_by_text("A short note is required").wait_for()
                # ... and a complete one is stored and shown (audit trail). Temporary DB only.
                card.get_by_label("Note (required)").fill("Weight checked on clinic scale today")
                card.get_by_label("Dietitian").fill("Test Dietitian")
                card.get_by_role("button", name="Accept").click()
                card.get_by_text("Accepted by Test Dietitian", exact=True).wait_for()
                print("Decision flow OK.")
            ctx.close()
        browser.close()
    return problems


def main() -> int:
    if not VENV_PY.exists():
        print("Backend venv missing: run `npm run setup` first.")
        return 2
    api_port, web_port = free_port(), free_port()
    procs: list[subprocess.Popen] = []
    with tempfile.TemporaryDirectory() as tmp:
        env = {**os.environ, "MITUS_DB": str(Path(tmp) / "check.db"), "API_PROXY_TARGET": f"http://127.0.0.1:{api_port}"}
        try:
            subprocess.run([str(VENV_PY), "seed.py"], cwd=BACKEND, env=env, check=True, stdout=subprocess.DEVNULL)
            procs.append(subprocess.Popen(
                [str(VENV_PY), "-m", "uvicorn", "main:app", "--port", str(api_port), "--log-level", "warning"],
                cwd=BACKEND, env=env))
            procs.append(subprocess.Popen(
                ["node", str(FRONTEND / "node_modules" / "vite" / "bin" / "vite.js"),
                 "--port", str(web_port), "--strictPort", "--logLevel", "warn"],
                cwd=FRONTEND, env=env))
            wait_for(f"http://127.0.0.1:{api_port}/patients", procs[0])
            wait_for(f"http://localhost:{web_port}/", procs[1])
            problems = run_checks(f"http://localhost:{web_port}")
        finally:
            for p in procs:
                p.terminate()
            for p in procs:
                try:
                    p.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    p.kill()
    print("\n".join(problems) or "No console errors/warnings or failed requests.")
    print(f"Screenshots in {OUT} (demo DB untouched)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
