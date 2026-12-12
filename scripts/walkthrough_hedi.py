"""Scripted, heuristic usability walkthrough of /intake "as Hédi" (and of the clinician view).

NOT a substitute for testing with real older patients. It measures what a script can
measure (font sizes, target sizes, steps, keyboard stops, what happens to typed dates,
whether progress survives a reload) and saves screenshots for the simulation page.

Emulation: a tablet (820 x 1180 device px) at 150% browser zoom = a 547 x 787 CSS-px
viewport at devicePixelRatio 1.5, with touch.

Usage: python scripts/walkthrough_hedi.py before|after
  before -> the original single-page form (run once, on the commit before the fixes)
  after  -> the comfortable mode that fixes the top 3 issues
Writes docs/simulation/measurements_<phase>.json and frontend/public/simulation/<phase>-*.webp
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

from harness import ROOT, app_servers, contrast_ratio, save_webp

PHASE = sys.argv[1] if len(sys.argv) > 1 else "after"
IMG = ROOT / "frontend" / "public" / "simulation"
OUT = ROOT / "docs" / "simulation"
TABLET = {"viewport": {"width": 547, "height": 787}, "device_scale_factor": 1.5, "has_touch": True}
JARGON = ["did not plan", "unplanned", "Protein foods", "Supplements", "daylight", "BMI", "kg/m²", "gait", "portions"]

MEASURE_JS = """
() => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const sel = 'input:not([type=hidden]):not([readonly]),button,[role=radio],[role=checkbox],a[href],select,textarea';
  const targets = [...document.querySelectorAll('main ' + sel.split(',').join(',main '))]
    .filter(vis).filter(e => !e.closest('[role=radio]') || e.getAttribute('role') === 'radio')
    .map(e => { const r = e.getBoundingClientRect();
      return { what: (e.getAttribute('aria-label') || e.innerText || e.id || e.tagName).trim().slice(0, 40),
               w: Math.round(r.width), h: Math.round(r.height) }; });
  const font = s => { const e = document.querySelector(s); return e ? parseFloat(getComputedStyle(e).fontSize) : null; };
  const muted = document.querySelector('main p.text-muted-foreground, main .text-muted-foreground');
  return {
    targets,
    font_label_px: font('main label'),
    font_input_px: font('main input:not([readonly])'),
    font_hint_px: font('main [id$="-hint"]'),
    font_body_px: font('main p'),
    muted_color: muted ? getComputedStyle(muted).color : null,
    page_bg: getComputedStyle(document.body).backgroundColor,
    scroll_height: document.documentElement.scrollHeight,
    viewport_height: innerHeight,
    text: document.querySelector('main').innerText,
  };
}
"""


def summarise_targets(targets: list[dict]) -> dict:
    sizes = [min(t["w"], t["h"]) for t in targets]
    small = sorted(targets, key=lambda t: min(t["w"], t["h"]))[:5]
    return {
        "count": len(sizes),
        "min_px": min(sizes) if sizes else None,
        "below_24": sum(s < 24 for s in sizes),
        "below_44": sum(s < 44 for s in sizes),
        "smallest": [f"{t['what']} ({t['w']}×{t['h']})" for t in small],
    }


def page_metrics(page: Page) -> dict:
    m = page.evaluate(MEASURE_JS)
    text = m.pop("text")
    m["targets"] = summarise_targets(m["targets"])
    m["screens_to_scroll"] = round(m["scroll_height"] / m["viewport_height"], 1)
    m["muted_contrast"] = contrast_ratio(m.pop("muted_color"), m["page_bg"]) if m.get("muted_color") else None
    m["jargon_found"] = [j for j in JARGON if j.lower() in text.lower()]
    return m


def shot(page: Page, name: str, full: bool = False) -> str:
    size = save_webp(page.screenshot(full_page=full), IMG / f"{PHASE}-{name}.webp")
    return f"/simulation/{PHASE}-{name}.webp ({size // 1024} KB)"


def keyboard_stops(page: Page, stop_text: str, limit: int = 120) -> dict:
    """Tab from the top until the element whose text contains stop_text; count stops without a visible focus style."""
    page.keyboard.press("Escape")
    page.evaluate("() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); }")
    no_ring, missing = 0, []
    for i in range(1, limit + 1):
        page.keyboard.press("Tab")
        info = page.evaluate("""() => { const e = document.activeElement; const s = getComputedStyle(e);
            return { text: (e.innerText || e.getAttribute('aria-label') || e.id || '').trim(),
                     ring: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none' }; }""")
        if not info["ring"]:
            no_ring += 1
            missing.append(info["text"][:40] or "(no text)")
        if stop_text.lower() in info["text"].lower():
            return {"tab_presses": i, "stops_without_visible_focus": no_ring, "without_focus": missing}
    return {"tab_presses": None, "stops_without_visible_focus": no_ring, "without_focus": missing}


def type_date(browser, base: str, locale: str, label: str) -> str:
    """Type Hédi's way of writing his birth date into the date field, in a given browser language."""
    ctx = browser.new_context(**TABLET, locale=locale)
    page = ctx.new_page()
    page.goto(f"{base}/intake")
    field = page.get_by_label(label).first
    field.wait_for()
    field.click()
    page.keyboard.press("Control+a")
    page.keyboard.press("Backspace")
    page.keyboard.type("14/03/1955", delay=40)
    page.wait_for_timeout(200)
    value = field.input_value()
    ctx.close()
    return value


# ---------------------------------------------------------------- before

def run_before(browser, base: str) -> dict:
    r: dict = {"phase": "before", "ui": "original single-page form"}
    ctx = browser.new_context(**TABLET, locale="fr-FR")
    page = ctx.new_page()
    t0 = time.time()
    page.goto(f"{base}/intake")
    page.get_by_label("Full name *").wait_for()
    r["load_s"] = round(time.time() - t0, 2)
    r["page"] = page_metrics(page)
    r["shots"] = {"top": shot(page, "1-top")}

    page.get_by_text("Weight loss you did not plan?").scroll_into_view_if_needed()
    page.mouse.wheel(0, -120)
    r["shots"]["body"] = shot(page, "2-body")
    page.get_by_text("Protein foods per week").scroll_into_view_if_needed()
    page.mouse.wheel(0, -60)
    r["shots"]["protein"] = shot(page, "3-protein")
    r["protein_inputs"] = page.locator("[id^='eating.protein_per_week.']").count()

    # Unsaved progress: change an answer, reload, see if it survived.
    water = page.get_by_label("Water per day (glasses)")
    water.fill("5")
    page.reload()
    page.get_by_label("Water per day (glasses)").wait_for()
    r["progress_kept_after_reload"] = page.get_by_label("Water per day (glasses)").input_value() == "5"

    # Error: empty the name, press Save at the bottom.
    page.get_by_label("Full name *").fill("")
    save = page.get_by_role("button", name="Save form")
    save.scroll_into_view_if_needed()
    save_y = save.bounding_box()["y"] + page.evaluate("scrollY")
    save.click()
    err = page.get_by_text("Full name is required")
    err.wait_for()
    page.wait_for_timeout(300)
    err_y = err.bounding_box()["y"] + page.evaluate("scrollY")
    r["error"] = {
        "message": "Full name is required",
        "bottom_bar_says": page.get_by_text("Please check the highlighted fields.").count() > 0,
        "distance_from_save_button_px": round(save_y - err_y),
        "font_px": float(err.evaluate("e => getComputedStyle(e).fontSize").rstrip("px")),
    }
    r["shots"]["error"] = shot(page, "5-error")
    ctx.close()

    r["date_typed_14/03/1955"] = {
        "fr-FR": type_date(browser, base, "fr-FR", "Date of birth *"),
        "en-US": type_date(browser, base, "en-US", "Date of birth *"),
    }
    # Show what an en-US tablet does with his typing.
    ctx = browser.new_context(**TABLET, locale="en-US")
    page = ctx.new_page()
    page.goto(f"{base}/intake")
    f = page.get_by_label("Date of birth *")
    f.click(); page.keyboard.press("Control+a"); page.keyboard.press("Backspace")
    page.keyboard.type("14/03/1955", delay=40)
    f.scroll_into_view_if_needed()
    r["shots"]["date"] = shot(page, "4-date")
    r["keyboard"] = keyboard_stops(page, "Save form")
    ctx.close()
    return r


# ---------------------------------------------------------------- after

def run_after(browser, base: str) -> dict:
    r: dict = {"phase": "after", "ui": "comfortable mode (one section per screen)"}
    ctx = browser.new_context(**TABLET, locale="fr-FR")
    page = ctx.new_page()
    t0 = time.time()
    page.goto(f"{base}/intake?mode=comfortable&fresh=1")
    page.get_by_role("heading", name="About you").wait_for()
    r["load_s"] = round(time.time() - t0, 2)
    r["page"] = page_metrics(page)
    r["steps_total"] = int(page.locator("[data-step-total]").get_attribute("data-step-total"))
    r["shots"] = {"top": shot(page, "1-top")}

    # Date: three boxes, typed the way he writes it.
    day = page.get_by_label("Day", exact=True).first
    day.fill("")
    day.click()
    page.keyboard.type("14031955", delay=40)
    r["date_typed_14/03/1955"] = {
        "fields": [page.get_by_label(n, exact=True).first.input_value() for n in ("Day", "Month", "Year")],
    }
    page.get_by_label("Day", exact=True).first.scroll_into_view_if_needed()
    r["shots"]["date"] = shot(page, "4-date")

    # Plain error, next to the field: clear the name and press Next.
    name = page.get_by_role("textbox", name="Your full name")
    name.fill("")
    page.get_by_role("button", name="Next").click()
    err = page.get_by_text("Please write your full name")
    err.wait_for()
    r["error"] = {
        "message": err.inner_text(),
        "font_px": float(err.evaluate("e => getComputedStyle(e).fontSize").rstrip("px")),
        "distance_from_field_px": round(err.bounding_box()["y"] - name.bounding_box()["y"]),
    }
    r["shots"]["error"] = shot(page, "5-error")
    name.fill("Hedi Mansour")
    page.get_by_role("button", name="Next").click()

    page.get_by_role("heading", name="Your body").wait_for()
    r["shots"]["body"] = shot(page, "2-body")
    r["body_page"] = page_metrics(page)
    page.get_by_role("button", name="Next").click()

    page.get_by_role("heading", name="What you eat").wait_for()
    page.get_by_text("Eggs", exact=True).first.scroll_into_view_if_needed()
    r["shots"]["protein"] = shot(page, "3-protein")
    r["eating_page"] = page_metrics(page)
    plus = page.get_by_role("button", name="One more: Eggs")
    r["stepper_target_px"] = min(plus.bounding_box()["width"], plus.bounding_box()["height"])

    # Progress survives a reload (draft saved on this device).
    page.get_by_role("button", name="One more: Eggs").click()
    page.reload()
    page.get_by_role("heading", name="What you eat").wait_for()
    r["progress_kept_after_reload"] = page.get_by_text("Draft restored", exact=False).count() > 0

    r["keyboard_step_1"] = None
    page.goto(f"{base}/intake?mode=comfortable&fresh=1")
    page.get_by_role("heading", name="About you").wait_for()
    r["keyboard_step_1"] = keyboard_stops(page, "Next")
    r["read_aloud_buttons_step_1"] = page.get_by_role("button", name="Read aloud").count()
    ctx.close()
    return r


# ---------------------------------------------------------------- clinician (both phases)

def run_clinician(browser, base: str) -> dict:
    """A busy dietitian on a 1366 x 768 laptop, between appointments."""
    ctx = browser.new_context(viewport={"width": 1366, "height": 768})
    page = ctx.new_page()
    page.goto(f"{base}/clinician/ZFC-0417")
    page.locator("article").first.wait_for()
    page.wait_for_timeout(800)
    cards = page.locator("article")
    tops = [cards.nth(i).bounding_box() for i in range(cards.count())]
    reasons = " ".join(cards.nth(i).locator("p").nth(1).inner_text() for i in range(cards.count()))
    r = {
        "first_flag_top_px": round(tops[0]["y"]),
        "flags_fully_above_fold": sum(b["y"] + b["height"] <= 768 for b in tops),
        "flag_count": len(tops),
        "words_in_flag_reasons": len(reasons.split()),
        "reading_time_s_at_200wpm": round(len(reasons.split()) / 200 * 60),
        "actions_to_decide_one_flag": "type note, type name, click Accept (3)",
    }
    r["shot"] = shot(page, "6-clinician")
    ctx.close()
    return r


def main() -> None:
    with app_servers() as base, sync_playwright() as p:
        browser = p.chromium.launch()
        result = run_before(browser, base) if PHASE == "before" else run_after(browser, base)
        result["clinician"] = run_clinician(browser, base)
        browser.close()
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"measurements_{PHASE}.json").write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
