"""Build data/sales_compact.json, the file the site loads, from data/college_town_home_sales.csv.

Every one of the 35,442 rows is kept (nothing is filtered or deduplicated here), so the site can
apply the assignment's rules itself: Q2, Q3 and Q9 need rows outside the price scope.
Only the columns the site uses are kept, stored column by column to keep the file small.

Columns in "rows" (one array per column, same order as the CSV rows):
  c     index into "cities" (city + state)
  u     index into "campuses" (the university column)
  y, m  sale year and month from sale_date (null when sale_date is blank)
  p     sale_price
  bd    beds
  dom   days on market = contract_date - list_date (null unless both dates exist)
  mi    miles_to_campus
  tax   tax_annual_amount (null when blank)
  sq    living_area_sqft (null when blank)
  yb    year_built (null when blank)
  gar, bas, fp   has_garage, has_basement, has_fireplace: 1, 0, or null (not reported)

"cities" also carries the median latitude and longitude of each city's sales, for the map.
"first_sale" and "last_sale" are the earliest and latest sale_date, so the site can say which
years are partial.

Run from the repository root:  python scripts/build_sales_compact.py
"""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "college_town_home_sales.csv"
OUT = ROOT / "data" / "sales_compact.json"

df = pd.read_csv(SRC, dtype={"zipcode": str, "county_fips": str, "parcel_number": str})
df["city_state"] = df.city + ", " + df.state
sale = pd.to_datetime(df.sale_date)
dom = (pd.to_datetime(df.contract_date) - pd.to_datetime(df.list_date)).dt.days

cities = sorted(df.city_state.unique())
campuses = sorted(df.university.unique())
city_ix = {c: i for i, c in enumerate(cities)}
camp_ix = {c: i for i, c in enumerate(campuses)}


def col(series, cast=int):
    return [None if pd.isna(v) else cast(v) for v in series]


geo = df.groupby("city_state").agg(lat=("latitude", "median"), lon=("longitude", "median"),
                                   university=("university", lambda s: s.mode().iat[0]))

data = {
    "source": "College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte "
              "Foundation Center for Business Emerging Technologies. Data collected March 2026.",
    "cities": [{"name": c, "lat": round(float(geo.lat[c]), 4), "lon": round(float(geo.lon[c]), 4),
                "campus": camp_ix[geo.university[c]]} for c in cities],
    "campuses": campuses,
    "first_sale": sale.min().strftime("%Y-%m-%d"),
    "last_sale": sale.max().strftime("%Y-%m-%d"),
    "rows": {
        "c": [city_ix[v] for v in df.city_state],
        "u": [camp_ix[v] for v in df.university],
        "y": col(sale.dt.year),
        "m": col(sale.dt.month),
        "p": col(df.sale_price),
        "bd": col(df.beds),
        "dom": col(dom),
        "mi": col(df.miles_to_campus, float),
        "tax": col(df.tax_annual_amount, lambda v: round(float(v), 2)),
        "sq": col(df.living_area_sqft),
        "yb": col(df.year_built),
        "gar": col(df.has_garage),
        "bas": col(df.has_basement),
        "fp": col(df.has_fireplace),
    },
}
# Store whole-number money values without a trailing .0
data["rows"]["tax"] = [int(v) if v is not None and v == int(v) else v for v in data["rows"]["tax"]]

OUT.write_text(json.dumps(data, separators=(",", ":")))
print(f"Wrote {OUT} ({len(df)} rows, {OUT.stat().st_size / 1e6:.1f} MB)")
