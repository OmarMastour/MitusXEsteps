"""Protein gap helper: a rough, transparent estimate for the dietitian to adjust. Never a flag.

Target: 1.2-1.5 g protein per kg body weight per day for older adults with, or at risk of,
malnutrition (ESPEN expert group, Deutz et al. 2014; ESPEN geriatric guideline, Volkert et al. 2019).
Intake: counted from the form's weekly servings and daily dairy portions, with the assumptions
below stated next to the result. The DNA report is never read here.
"""
from __future__ import annotations

from models import IntakeForm

TARGET_G_PER_KG = (1.2, 1.5)

# Grams of protein per serving: rounded typical values for a cooked portion (food-composition tables).
GRAMS_PER_SERVING = {
    "eggs": (6, "1 egg"),
    "meat": (25, "1 portion of meat, about 100 g cooked"),
    "fish": (20, "1 portion of fish, about 100 g cooked"),
    "legumes": (12, "1 portion of beans or lentils, about 150 g cooked"),
}
GRAMS_PER_DAIRY = (6, "1 dairy portion: a yogurt, a glass of milk or 30 g cheese")
GRAMS_PER_MEAL_OTHER = (8, "other foods per meal (bread, cereals, vegetables)")

# Soft or easy-to-chew options with typical protein content (check the label).
OPTIONS = [
    ("Greek yogurt, 150 g", 15, True),
    ("Cottage cheese, 100 g", 11, True),
    ("2 eggs, scrambled or soft-boiled", 12, True),
    ("Flaked fish (salmon, tuna), 80 g", 18, True),
    ("Lentil or split-pea soup, 300 ml", 10, True),
    ("Milk or soya drink, 250 ml", 8, True),
    ("Silken tofu, 150 g", 8, True),
    ("Hummus, 60 g", 5, True),
]


def protein_gap(form: IntakeForm) -> dict:
    weight = form.body.weight_kg
    e = form.eating
    label = "Estimate – for the dietitian to adjust"
    if weight is None:
        return {"available": False, "reason": "Weight today is missing on the form.", "label": label, "uses_dna": False}

    target = [round(weight * g, 1) for g in TARGET_G_PER_KG]
    weekly = e.protein_per_week.model_dump()
    breakdown, missing = [], []
    for food, (grams, what) in GRAMS_PER_SERVING.items():
        n = weekly.get(food)
        if n is None:
            missing.append(food)
            continue
        breakdown.append({"source": food, "servings": f"{n}/week", "g_per_day": round(n * grams / 7, 1),
                          "assumption": f"{grams} g per {what}"})
    if e.dairy_per_day is not None:
        breakdown.append({"source": "dairy", "servings": f"{e.dairy_per_day:g}/day",
                          "g_per_day": round(e.dairy_per_day * GRAMS_PER_DAIRY[0], 1),
                          "assumption": f"{GRAMS_PER_DAIRY[0]} g per {GRAMS_PER_DAIRY[1]}"})
    else:
        missing.append("dairy")
    if e.meals_per_day is not None:
        breakdown.append({"source": "other foods", "servings": f"{e.meals_per_day} meals/day",
                          "g_per_day": round(e.meals_per_day * GRAMS_PER_MEAL_OTHER[0], 1),
                          "assumption": f"about {GRAMS_PER_MEAL_OTHER[0]} g from {GRAMS_PER_MEAL_OTHER[1]}"})
    else:
        missing.append("meals per day")

    estimate = round(sum(b["g_per_day"] for b in breakdown), 1)
    gap = [round(max(0.0, t - estimate), 1) for t in target]
    soft = bool(e.chewing_problems)
    return {
        "available": True,
        "label": label,
        "uses_dna": False,
        "weight_kg": weight,
        "target_g_per_kg": list(TARGET_G_PER_KG),
        "target_g_per_day": target,
        "estimate_g_per_day": estimate,
        "gap_g_per_day": gap,
        "breakdown": breakdown,
        "missing": missing,
        "texture": "soft, easy to chew" if soft else None,
        "options": [{"food": f, "protein_g": g} for f, g, is_soft in OPTIONS if is_soft or not soft],
        "source": "Source: ESPEN (Deutz 2014; Volkert 2019). Intake: a rough count from the form.",
        "caveat": "A rough count from a short questionnaire: portion sizes and other foods are assumed. "
                  "It is not a flag and does not change any rule.",
    }
