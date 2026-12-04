"""Compute reference answers for the graded questions Q1-Q10 (Website Project Part 2).

The site computes its own numbers in the browser from data/sales_compact.json.
This script computes the same answers independently with pandas, so the two can be
checked against each other. It writes data/answers_reference.json.

Rules (from the assignment, also stated on the site):
- Valid price: sale_price from $10,000 to $5,000,000 inclusive. Q2 and Q3 use all rows where
  they say so; Q9 uses all rows with a sale date.
- City = city + state ("Champaign, IL"). Campus area = the university column.
- Days on market = contract_date - list_date, only rows with both dates.
- Year and month come from sale_date. Median unless a question asks for the mean.
- Rows are keyed by listing_id; nothing is removed because of a shared address.

Run from the repository root:  python scripts/compute_answers.py
"""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "college_town_home_sales.csv"
OUT = ROOT / "data" / "answers_reference.json"

PRICE_MIN, PRICE_MAX = 10_000, 5_000_000

df = pd.read_csv(SRC, dtype={"zipcode": str, "county_fips": str, "parcel_number": str})
df["city_state"] = df.city + ", " + df.state
sale = pd.to_datetime(df.sale_date)
df["year"] = sale.dt.year
df["month"] = sale.dt.month
df["dom"] = (pd.to_datetime(df.contract_date) - pd.to_datetime(df.list_date)).dt.days
valid = df[(df.sale_price >= PRICE_MIN) & (df.sale_price <= PRICE_MAX)]


def ties(series, best):
    """All index labels whose value equals the best value (max or min)."""
    target = series.max() if best == "max" else series.min()
    return sorted(series[series == target].index.tolist())


out = {"rows_total": int(len(df)), "rows_valid_price": int(len(valid))}

# Q1. Highest median sale price by city (valid price)
q1 = valid.groupby("city_state").sale_price.median().sort_values(ascending=False)
out["Q1"] = {"answer": ties(q1, "max"), "median_by_city": q1.to_dict()}

# Q2. All rows: (mean - median) / median by city
g = df.groupby("city_state").sale_price
q2 = pd.DataFrame({"mean": g.mean(), "median": g.median(), "max": g.max()})
q2["gap_pct"] = (q2["mean"] - q2["median"]) / q2["median"] * 100
q2 = q2.sort_values("gap_pct", ascending=False)
out["Q2"] = {"answer": ties(q2.gap_pct.round(10), "max"), "by_city": q2.to_dict(orient="index")}

# Q3. Rank by mean price, all rows vs valid price (rank 1 = highest mean)
mean_all = df.groupby("city_state").sale_price.mean()
mean_valid = valid.groupby("city_state").sale_price.mean()
q3 = pd.DataFrame({
    "mean_all": mean_all, "rank_all": mean_all.rank(ascending=False, method="min").astype(int),
    "mean_valid": mean_valid, "rank_valid": mean_valid.rank(ascending=False, method="min").astype(int),
})
q3["change"] = q3.rank_all - q3.rank_valid  # positive = moved up when the rule is applied
q3 = q3.sort_values("rank_all")
out["Q3"] = {"changed": q3[q3.change != 0].to_dict(orient="index"), "by_city": q3.to_dict(orient="index")}

# Q4. Campus area median price 2024 -> 2025 percent change (valid price)
m = valid[valid.year.isin([2024, 2025])].groupby(["university", "year"]).sale_price.median().unstack()
m["pct_change"] = (m[2025] - m[2024]) / m[2024] * 100
m = m.sort_values("pct_change", ascending=False)
out["Q4"] = {
    "largest_increase": ties(m["pct_change"].round(10), "max"),
    "decreases": sorted(m[m["pct_change"] < 0].index.tolist()),
    "by_campus": {k: {"2024": v[2024], "2025": v[2025], "pct_change": v["pct_change"]}
                  for k, v in m.to_dict(orient="index").items()},
}

# Q5. Campus area median days on market (valid price, both dates)
d = valid.dropna(subset=["dom"]).groupby("university").dom.agg(["median", "size"])
out["Q5"] = {"slowest": ties(d["median"], "max"), "fastest": ties(d["median"], "min"),
             "by_campus": d.sort_values("median").to_dict(orient="index")}

# Q6. Tax burden = sum(tax) / sum(price), valid price, 0 < tax < 10% of price
t = valid[(valid.tax_annual_amount > 0) & (valid.tax_annual_amount < 0.10 * valid.sale_price)]
tb = t.groupby("university").agg(tax=("tax_annual_amount", "sum"), price=("sale_price", "sum"),
                                  sales=("listing_id", "size"))
tb["burden_pct"] = tb.tax / tb.price * 100
tb = tb.sort_values("burden_pct", ascending=False)
out["Q6"] = {"highest": ties(tb.burden_pct.round(10), "max"), "lowest": ties(tb.burden_pct.round(10), "min"),
             "by_campus": tb.to_dict(orient="index")}


# P1. Days on market: blank dates left out (the site's rule) vs counted as 0 days
pv = valid.assign(dom0=valid.dom.fillna(0))
p1 = pv.groupby("university").agg(n=("listing_id", "size"), both=("dom", "count"), med=("dom", "median"), med0=("dom0", "median"))
p1["missing_pct"] = (1 - p1.both / p1.n) * 100
p1["rank"] = p1.med.rank(ascending=False, method="min").astype(int)
p1["rank0"] = p1.med0.rank(ascending=False, method="min").astype(int)
out["P1"] = {
    "overall": {"n": int(len(pv)), "both": int(pv.dom.count()), "med": float(pv.dom.median()), "med0": float(pv.dom0.median()),
                "mean": float(pv.dom.mean()), "mean0": float(pv.dom0.mean())},
    "fastest": ties(p1.med, "min"), "fastest0": ties(p1.med0, "min"),
    "by_campus": p1.to_dict(orient="index"),
}


# Interactive questions: example settings, used to check the site's in-browser calculations
def q7(beds):
    s = valid[valid.beds == beds].groupby("city_state").sale_price.agg(["median", "size"])
    return {"beds": beds, "lowest": ties(s["median"], "min") if len(s) else [],
            "by_city": s.sort_values("median").to_dict(orient="index")}


def q8(lo, hi):
    lo, hi = max(lo, PRICE_MIN), min(hi, PRICE_MAX)
    s = valid[(valid.sale_price >= lo) & (valid.sale_price <= hi)].dropna(subset=["dom"])
    s = s.groupby("city_state").dom.agg(["median", "size"])
    return {"range": [lo, hi], "shortest": ties(s["median"], "min") if len(s) else [],
            "by_city": s.sort_values("median").to_dict(orient="index")}


def q9(city, year):
    s = df[(df.city_state == city) & (df.year == year)].groupby("month").size()
    s = s.reindex(range(1, 13), fill_value=0)
    return {"city": city, "year": year, "busiest_months": ties(s, "max"), "counts": s.tolist()}


def q10(campus, budget, min_beds):
    s = valid[(valid.university == campus) & (valid.sale_price <= budget) & (valid.beds >= min_beds)]
    return {"campus": campus, "budget": budget, "min_beds": min_beds,
            "median_miles": None if s.empty else float(s.miles_to_campus.median()), "sales": int(len(s))}


out["examples"] = {
    "Q7": [q7(3), q7(1)],
    "Q8": [q8(200_000, 400_000), q8(0, 10_000_000)],
    "Q9": [q9("Champaign, IL", 2025), q9("Madison, WI", 2024)],
    "Q10": [q10("University of Illinois Urbana-Champaign", 400_000, 3),
            q10("University of Michigan", 600_000, 2)],
}
out["years_available"] = sorted(int(y) for y in df.year.dropna().unique())

OUT.write_text(json.dumps(out, indent=1, default=float))
print(f"Wrote {OUT}")
