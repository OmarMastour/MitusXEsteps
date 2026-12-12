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

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from harness import ROOT, app_servers, save_webp

OUT = ROOT / "docs" / "screenshots"
ROSTER_ORDER = ["ZFC-0417", "ZFC-0569", "ZFC-0548", "ZFC-0552", "ZFC-0521", "ZFC-0533"]
EXPECTED = {  # flags each persona's clinician view must show (badge text), from backend/personas.py
    "ZFC-0521": [], "ZFC-0533": [], "ZFC-0548": ["Review"], "ZFC-0552": ["Not enough data"],
    "ZFC-0569": ["Strong", "Strong", "Review"],
}


def check_roster(browser, watch, base: str) -> None:
    ctx = browser.new_context(viewport={"width": 1366, "height": 900}, device_scale_factor=1)
    page = ctx.new_page()
    watch(page, "roster")
    page.goto(f"{base}/")  # the landing page is the roster
    page.locator("[data-patient]").nth(5).wait_for()
    order = page.locator("[data-patient]").evaluate_all("els => els.map(e => e.dataset.patient)")
    assert order == ROSTER_ORDER, f"roster order {order}"
    assert page.get_by_text("Synthetic persona – fictional data", exact=True).count() >= 5
    save_webp(page.screenshot(full_page=True), OUT / "roster.webp")
    # Profile drawer: opens as a dialog, Esc closes it and focus returns to the button.
    page.get_by_role("button", name="Profile of Fatma Jlassi").click()
    dialog = page.get_by_role("dialog", name="Fatma Jlassi")
    dialog.get_by_text("Goals, in their words").wait_for()
    page.wait_for_timeout(400)
    save_webp(page.screenshot(), OUT / "roster-profile.webp")
    page.keyboard.press("Escape")
    dialog.wait_for(state="hidden")
    assert page.evaluate("document.activeElement.textContent").startswith("Profile"), "focus did not return"
    # Each persona's clinician view shows exactly its expected flags.
    for pid, levels in EXPECTED.items():
        page.goto(f"{base}/clinician/{pid}")
        page.get_by_role("heading", name="Suggested for dietitian review").wait_for()
        page.get_by_text("Synthetic persona – fictional data").first.wait_for()
        got = page.locator("article [data-level]").evaluate_all("els => els.map(e => e.textContent.trim())")
        assert sorted(got) == sorted(levels), f"{pid}: flags {got}, expected {levels}"
    print("Roster, profile drawer and persona views OK.")
    ctx.close()

    # Light by default, even when the OS prefers dark; the toggle switches to dark and is remembered.
    ctx = browser.new_context(viewport={"width": 1366, "height": 900}, color_scheme="dark", device_scale_factor=1)
    page = ctx.new_page()
    watch(page, "dark")
    page.goto(f"{base}/clinician/ZFC-0417")
    page.locator(".recharts-surface").first.wait_for()
    assert not page.evaluate("document.documentElement.classList.contains('dark')"), "light is not the default"
    page.get_by_role("button", name="Dark mode").click()
    page.reload()
    page.locator(".recharts-surface").first.wait_for()
    assert page.evaluate("document.documentElement.classList.contains('dark')"), "dark choice not remembered"
    page.wait_for_timeout(1200)
    save_webp(page.screenshot(full_page=True), OUT / "clinician-dark.webp")
    ctx.close()
    ctx = browser.new_context(viewport={"width": 820, "height": 1180}, device_scale_factor=1)
    page = ctx.new_page()
    watch(page, "comfortable")
    page.goto(f"{base}/intake?mode=comfortable&fresh=1")
    page.get_by_text("Step 1 of 6").wait_for()
    page.add_style_tag(content="[data-stepbar]{position:static!important}")
    save_webp(page.screenshot(full_page=True), OUT / "intake-comfortable.webp")
    print("Dark mode and comfortable intake OK.")
    ctx.close()


def run_checks(base: str) -> list[str]:
    problems: list[str] = []

    def watch(page, label):
        page.on("console", lambda m: m.type in ("error", "warning") and problems.append(f"[{label}] console: {m.text}"))
        page.on("pageerror", lambda e: problems.append(f"[{label}] pageerror: {e}"))
        page.on("response", lambda r: r.status >= 400 and problems.append(f"[{label}] HTTP {r.status} {r.url}"))

    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        check_roster(browser, watch, base)
        for width, tag in [(820, "tablet"), (1366, "desktop")]:  # the decision test runs last
            ctx = browser.new_context(viewport={"width": width, "height": 900}, device_scale_factor=1)
            page = ctx.new_page()
            watch(page, f"intake/{tag}")
            page.goto(f"{base}/intake?mode=classic&fresh=1")
            page.get_by_role("textbox", name="Full name *").wait_for()
            assert page.get_by_role("textbox", name="Full name *").input_value() == "Hedi Mansour"
            assert page.get_by_label("BMI, kg/m² (calculated)").input_value() == "23.0"
            # The save bar is sticky; un-stick it so the full-page capture shows it once, at the end.
            page.add_style_tag(content="[data-savebar]{position:static!important}")
            save_webp(page.screenshot(full_page=True), OUT / f"intake-{tag}.webp")

            page = ctx.new_page()
            watch(page, f"clinician/{tag}")
            page.goto(f"{base}/clinician/ZFC-0417")
            page.get_by_role("heading", name="Suggested for dietitian review").wait_for()
            page.locator(".recharts-surface").first.wait_for()
            assert page.locator("article").count() == 3, "expected 3 flag cards"
            assert page.get_by_text("Accepted by").count() == 0, "screenshots must start from a clean seed"
            save_webp(page.screenshot(full_page=True), OUT / f"clinician-{tag}.webp")

            if tag == "desktop":
                # Expanded state: R3 evidence, tooltip on the fall day, DNA card.
                page.get_by_role("button", name="Show the numbers").first.click()  # R3, the strongest, is first
                page.get_by_role("button", name="Patient-supplied DNA wellness report (not used)").click()
                page.get_by_text("If the patient asks about it").wait_for()
                box = page.locator(".recharts-surface").first.bounding_box()
                page.mouse.move(box["x"] + box["width"] * 0.36, box["y"] + box["height"] * 0.5)
                page.wait_for_timeout(300)
                save_webp(page.screenshot(full_page=True), OUT / "clinician-expanded.webp")

                # A decision without a note is blocked on the client ...
                card = page.locator("article").first
                card.get_by_role("button", name="Accept").click()
                card.get_by_text("A short note is required").wait_for()
                # ... and a complete one is stored and shown (audit trail). Temporary DB only.
                card.get_by_label("Note (required)").fill("Weight checked on clinic scale today")
                card.get_by_label("Dietitian").fill("Test Dietitian")
                card.get_by_role("button", name="Accept").click()
                card.get_by_text("Accepted by Test Dietitian", exact=True).wait_for()
                page.locator("[data-toast]").first.wait_for()  # confirmation toast
                print("Decision flow OK.")

                # Handout: locked until sign-off, then built from section 5 + the accepted flag (R3).
                page.get_by_label("Next steps for the patient").fill("Walk for 10 minutes after lunch.")
                page.get_by_label("Dietitian name").fill("Test Dietitian")
                page.get_by_label("Sign off as Test Dietitian").check()
                page.get_by_role("button", name="Save and sign").click()
                page.get_by_text("Signed off by Test Dietitian").wait_for()
                page.get_by_role("link", name="Patient handout").click()
                page.get_by_role("heading", name="Your plan after today's visit").wait_for()
                assert page.get_by_role("heading", name="Staying active").count() == 1
                assert page.get_by_text("Walk for 10 minutes after lunch.").count() == 1
                assert page.get_by_text("Your weight").count() == 0, "R1 was not accepted"
                page.emulate_media(media="print")
                save_webp(page.screenshot(full_page=True), OUT / "handout-print.webp")
                print("Handout OK.")
            ctx.close()
        browser.close()
    return problems


def main() -> int:
    with app_servers() as base:
        problems = run_checks(base)
    print("\n".join(problems) or "No console errors/warnings or failed requests.")
    print(f"Screenshots in {OUT} (demo DB untouched)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
