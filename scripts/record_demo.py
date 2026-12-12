"""Record a ~90 s demo video (docs/demo.webm) with Playwright, against a temporary seeded DB.

roster -> Hedi -> flags and near-threshold -> recovery trend -> accept with a note -> handout
-> patient journey simulation -> comfortable intake. A caption at the bottom says what is shown.
Run:  backend/.venv python scripts/record_demo.py   (after `npm run setup:browser`)
"""
from __future__ import annotations

import shutil
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

from harness import ROOT, app_servers

OUT = ROOT / "docs" / "demo.webm"
SIZE = {"width": 1280, "height": 800}
CAPTION_JS = """t => { let el = document.getElementById('demo-caption');
  if (!el) { el = document.createElement('div'); el.id = 'demo-caption'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9999;max-width:80%;' +
      'background:rgba(9,20,28,.88);color:#fff;font:600 17px/1.4 Inter Variable,system-ui,sans-serif;' +
      'padding:10px 18px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.25);text-align:center';
    document.body.appendChild(el); }
  el.textContent = t; }"""


def main() -> None:
    tmp = Path(tempfile.mkdtemp(prefix="mitus-video-"))
    with app_servers() as base, sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport=SIZE, record_video_dir=str(tmp), record_video_size=SIZE)
        page = ctx.new_page()

        def say(text: str, wait: int = 0) -> None:
            page.evaluate(CAPTION_JS, text)
            page.wait_for_timeout(wait)

        def scroll_to(locator, wait: int = 2500) -> None:
            locator.scroll_into_view_if_needed()
            page.evaluate("window.scrollBy({top: -90})")
            page.wait_for_timeout(wait)

        page.goto(f"{base}/patients")
        page.locator("[data-patient]").nth(5).wait_for()
        say("Triage roster: strongest flags first. Five synthetic personas (fictional) + Hédi, the exercise case.", 5000)
        page.mouse.wheel(0, 650)
        say("Cards: habits from the form, 90-day steps with falls marked, flag badges with icon + word.", 5000)
        page.mouse.wheel(0, -650)
        page.get_by_role("button", name="Profile of Ingrid Halvorsen").click()
        say("Profile drawer: story, goals and worries in their own words. Context only, never used by a rule.", 4500)
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)

        page.get_by_role("link", name="Hedi Mansour").click()
        page.locator(".recharts-surface").first.wait_for()
        say("Hédi: rule summary at the top (not a risk score). The dietitian decides.", 4500)
        scroll_to(page.locator("article").first)
        say("R3 strong: steps −33.9% (threshold −30%, margin 3.9 pts) → 'Near threshold' badge.", 6000)
        scroll_to(page.locator("[data-recovery]"))
        say("Recovery since the fall on 1 Oct: recovering, with an indicative date back to baseline. Display only.", 6000)
        page.locator(".recharts-surface").first.scroll_into_view_if_needed()
        box = page.locator(".recharts-surface").first.bounding_box()
        page.mouse.move(box["x"] + box["width"] * 0.36, box["y"] + box["height"] * 0.55)
        say("Charts: baseline and visit-week bands, fall marker, tooltip compared with the baseline.", 4500)

        card = page.locator("article").first
        scroll_to(card, 800)
        card.get_by_label("Note (required)").press_sequentially("Walks less since the fall; agree to refer", delay=35)
        card.get_by_label("Dietitian").press_sequentially("A. Dietitian", delay=35)
        say("Accept with a note and a name: stored in the append-only audit trail.", 800)
        card.get_by_role("button", name="Accept").click()
        page.get_by_text("Accepted by A. Dietitian", exact=True).wait_for()
        say("Decision saved: toast + badge. Nothing happens automatically.", 3500)

        page.get_by_label("Next steps for the patient").scroll_into_view_if_needed()
        page.get_by_label("Next steps for the patient").press_sequentially("Walk for 10 minutes after lunch.", delay=30)
        page.get_by_label("Dietitian name").fill("A. Dietitian")
        page.get_by_label("Sign off as A. Dietitian").check()
        page.get_by_role("button", name="Save and sign").click()
        page.get_by_text("Signed off by A. Dietitian").wait_for()
        say("Section 5 signed off, with next steps written for the patient.", 3000)
        page.get_by_role("link", name="Patient handout").click()
        page.get_by_role("heading", name="Your plan after today's visit").wait_for()
        say("Printable handout: only the signed-off section 5 and the accepted flag. Fixed wording, no AI.", 6000)

        page.goto(f"{base}/simulation/hedi")
        page.get_by_text("Before and after").first.wait_for()
        say("Patient journey simulation: Hédi on a tablet at 150% zoom. Not a substitute for real patient testing.", 5000)
        page.mouse.wheel(0, 2400)
        page.wait_for_timeout(1500)
        page.get_by_text("Before and after").first.scroll_into_view_if_needed()
        say("The 3 slow-downs, ranked, and before/after screenshots of each fix.", 5000)

        page.goto(f"{base}/intake?mode=comfortable&simulation=hedi&fresh=1")
        page.get_by_text("Step 1 of 6").wait_for()
        say("Comfortable mode: one short step at a time, 18–20 px text, large targets, read aloud, saved on the device.", 5500)
        page.get_by_role("button", name="Next").click()
        page.get_by_text("Step 2 of 6").wait_for()
        page.wait_for_timeout(1200)
        page.get_by_role("button", name="Next").click()
        page.get_by_text("Step 3 of 6").wait_for()
        say("Steppers with pictures instead of counting and typing. The app suggests; the dietitian decides.", 5000)

        video = page.video
        ctx.close()
        browser.close()
        OUT.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(video.path(), OUT)
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"Saved {OUT.relative_to(ROOT).as_posix()} ({OUT.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
