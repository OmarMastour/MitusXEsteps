"""Accessibility and performance check of every page, with axe-core run locally (no network).

- axe-core (WCAG 2.0/2.1/2.2 A + AA rules) on every page, light and dark: fails on any
  serious or critical violation;
- once more with prefers-reduced-motion: reduce, checking that no card moves (transform none)
  and that numbers show their final value at once;
- cumulative layout shift (CLS) per page, and the size of every served image (≤ 100 KB).

Uses a temporary seeded DB (harness.app_servers), so the demo data is untouched.
Run:  npm run check:a11y   (after `npm run setup:browser` once)
"""
from __future__ import annotations

import json
import sys

from playwright.sync_api import sync_playwright

from harness import ROOT, app_servers

AXE = (ROOT / "frontend" / "node_modules" / "axe-core" / "axe.min.js").read_text(encoding="utf-8")
PAGES = [
    ("/patients", "[data-patient]"),
    ("/clinician/ZFC-0417", ".recharts-surface"),
    ("/clinician/ZFC-0521", ".recharts-surface"),
    ("/clinician/ZFC-0533", ".recharts-surface"),
    ("/clinician/ZFC-0548", ".recharts-surface"),
    ("/clinician/ZFC-0552", ".recharts-surface"),
    ("/clinician/ZFC-0569", ".recharts-surface"),
    ("/intake?mode=comfortable&fresh=1", "[role=progressbar]"),
    ("/intake?mode=classic&fresh=1", "[data-savebar]"),
    ("/simulation/hedi", "text=Before and after"),
    ("/handout/ZFC-0417", "h1"),
    ("/spot-the-mistakes", "h1"),
]
CLS_JS = """() => new Promise(res => { let v = 0;
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) v += e.value; })
    .observe({ type: 'layout-shift', buffered: true });
  setTimeout(() => res(v), 600); })"""


def run_axe(page) -> list[dict]:
    page.add_script_tag(content=AXE)
    res = page.evaluate("""async () => (await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
        resultTypes: ['violations'] })).violations""")
    return [v for v in res if v["impact"] in ("serious", "critical")]


def main() -> int:
    problems, report = [], {"axe": {}, "cls": {}, "images": {}, "reduced_motion": {}}
    with app_servers() as base, sync_playwright() as p:
        browser = p.chromium.launch()
        for scheme in ("light", "dark"):
            ctx = browser.new_context(viewport={"width": 1366, "height": 900}, color_scheme=scheme)
            # Light is the default; dark is the user's stored choice (the theme toggle).
            ctx.add_init_script(f"localStorage.setItem('mitus.theme', '{scheme}')")
            page = ctx.new_page()
            images: dict[str, int] = {}
            page.on("response", lambda r: r.request.resource_type == "image" and images.__setitem__(r.url.split("/", 3)[-1], len(r.body())))
            for path, ready in PAGES:
                page.goto(base + path)
                page.locator(ready).first.wait_for(timeout=30000)
                page.wait_for_timeout(1200)   # let entrance animations finish before checking contrast
                if scheme == "light":
                    report["cls"][path] = round(page.evaluate(CLS_JS), 4)
                bad = run_axe(page)
                report["axe"][f"{scheme} {path}"] = [f"{v['id']} ({v['impact']}, {len(v['nodes'])})" for v in bad]
                problems += [f"axe {scheme} {path}: {v['id']} [{v['impact']}] {v['help']} -> "
                             f"{v['nodes'][0]['target']}" for v in bad]
            # Comfortable intake: every step, not just the first (Hedi's seeded answers are valid).
            page.goto(base + "/intake?mode=comfortable&fresh=1")
            page.locator("[role=progressbar]").wait_for()
            total = int(page.locator("[data-step-total]").get_attribute("data-step-total"))
            for step in range(2, total + 1):
                page.get_by_role("button", name="Next").click()
                page.get_by_text(f"Step {step} of {total}").wait_for()
                page.wait_for_timeout(500)
                bad = run_axe(page)
                report["axe"][f"{scheme} /intake comfortable step {step}"] = [v["id"] for v in bad]
                problems += [f"axe {scheme} comfortable step {step}: {v['id']} [{v['impact']}] {v['help']} -> "
                             f"{v['nodes'][0]['target']}" for v in bad]
            report["images"].update({k: round(v / 1024, 1) for k, v in images.items()})
            ctx.close()

        # Reduced motion: nothing slides, numbers are final immediately.
        ctx = browser.new_context(viewport={"width": 1366, "height": 900}, reduced_motion="reduce")
        page = ctx.new_page()
        page.goto(base + "/patients")
        page.locator("[data-patient]").first.wait_for()
        transform = page.locator("[data-patient]").first.evaluate("e => getComputedStyle(e).transform")
        first_count = page.locator("dl dd").first.inner_text()
        page.wait_for_timeout(1000)
        report["reduced_motion"] = {"card_transform_at_first_paint": transform,
                                    "count_at_first_paint": first_count,
                                    "count_after_1s": page.locator("dl dd").first.inner_text()}
        if transform not in ("none", "matrix(1, 0, 0, 1, 0, 0)"):
            problems.append(f"reduced motion: roster card still moves ({transform})")
        if first_count != report["reduced_motion"]["count_after_1s"]:
            problems.append("reduced motion: count-up still animates")
        bad = run_axe(page)
        report["axe"]["reduced-motion /patients"] = [v["id"] for v in bad]
        problems += [f"axe reduced-motion: {v['id']}" for v in bad]
        ctx.close()
        browser.close()

    for path, cls in report["cls"].items():
        if cls > 0.1:
            problems.append(f"CLS {cls} on {path} (> 0.1)")
    for name, kb in report["images"].items():
        if kb > 100:
            problems.append(f"image {name} is {kb} KB (> 100 KB)")
    out = ROOT / "docs" / "checks" / "a11y_perf.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"axe: {len(report['axe'])} page/theme runs; max CLS {max(report['cls'].values())}; "
          f"{len(report['images'])} images, largest {max(report['images'].values(), default=0)} KB")
    print("\n".join(problems) or "No serious/critical axe violations, CLS <= 0.1, images <= 100 KB, reduced motion OK.")
    print(f"Report: {out.relative_to(ROOT).as_posix()}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
