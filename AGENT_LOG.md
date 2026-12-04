# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## YYYY-MM-DD: What you worked on

- **Asked:** "Paste your prompt here."
- **Agent produced:** What it made or changed.
- **Checked or changed:** How you checked it, and what you fixed.
```

## 2026-11-10: First version of the site

- **Asked:** "那你可以直接幫我做嗎" (asked the agent to build the Part 1 site from the assignment instructions).
- **Agent produced:** `scripts/build_city_summary.py`, `data/city_summary.json`, and a new `index.html` comparing median price, price per sq ft, size and days on market for all 18 cities, with Champaign, Urbana and Savoy highlighted. Filled in the README.
- **Checked or changed:** Compared the city medians with the table in `docs/data_description_sheet.md` (e.g. Champaign $240,000, Davis $889,000 match). The first draft would have shown Pittsboro at $876,985.5, so prices are rounded to whole dollars.

## 2026-12-04: Part 2, round 1 — Q1 to Q10

- **Asked:** "那我現在要先完成1. Website Project – College-Town Home Sales（Part 2 – Final Project）" and, after approving the plan, "我們來開始第一輪" (agent: Claude Code on the web, Claude Opus 5.5).
- **Agent produced:** `scripts/compute_answers.py` (pandas answer key in `data/answers_reference.json`), `scripts/build_sales_compact.py` (`data/sales_compact.json`, all 35,442 rows, only the columns the site needs), `js/stats.js` (Q1–Q10 calculations), `js/app.js` and `css/styles.css` (the page and ECharts charts), and `scripts/check_answers.js`. Replaced the Part 1 page; removed `scripts/build_city_summary.py` and `data/city_summary.json`, which the new page no longer uses.
- **Checked or changed:** The site's calculations were checked against the pandas answers: 173 checks, including Q7–Q10 at several settings, all match. The Q1 medians match the table in `docs/data_description_sheet.md` (e.g. Davis $889,000). Mistakes caught: the first draft of the pandas script crashed on Q4 because `m.pct_change` is a pandas method, not the column; the Q2 text claimed the $81,510,000 sale was the dataset's largest without checking, so it now only says so when the data confirms it; and on a phone-sized screen the Q3 chart dropped its right-hand label and long chart titles were cut off, which screenshots showed and which were fixed.

## 2026-12-04: Part 2, round 2 — required features

- **Asked:** "那我們直接來第二輪" (the ten required features from Part 3 of the assignment).
- **Agent produced:** An Explore section with filters (area, year, bedrooms, price range, a living-area range with a two-thumb slider and number inputs kept in step, and Any/Yes/No/Unknown filters for garage, basement and fireplace), key numbers, a map (click a city to filter), a sale-price histogram, a two-area comparison and a sortable table with icon sort indicators. All settings, including Q7–Q10's, are saved in the page address, with Reset and Copy link buttons. Added a light/dark toggle (charts and map follow it) and a Data and methods section. Split the JavaScript into smaller files.
- **Checked or changed:** Tested in a headless browser: filters change the Explore numbers but not Q1–Q10; a copied link reopens the same filters and Q7–Q10 settings; sorting, map clicks, the comparison, the empty-result message and Reset all work; no sideways scrolling at 1280, 820, 390 and 360 px wide. Mistakes caught: the first map tiles (CARTO) now require an API key and showed "API KEY REQUIRED" over the map, so the map switched to Esri tiles that need no key; the sortable table was wider than a phone screen, so phones get short column headers and fewer columns; on phones the comparison values overlapped their bars, so they now stack.

## 2026-12-04: Design round 1 — new palette, fonts and layout

- **Asked:** "頁面幫我換的比較流行的版面顏色" (change the page to a more current layout and color scheme).
- **Agent produced:** A new look: indigo as the answer color and coral as the second highlight, light gray for everything else; Instrument Serif for headings and Geist for text (both free Google Fonts); a dark gradient header with glass-style number cards; rounded cards with soft shadows; a frosted sticky top bar that marks the section you are reading; pill-shaped buttons and question labels; rounded chart bars and tooltips. Dark mode uses the same palette on near-black.
- **Checked or changed:** Screenshots in light and dark mode on desktop and phone. The new four-column filter grid cut off the "5000000" in the maximum price box, so the filters now sit on a six-column grid where the price and living-area fields get half the width each. Re-ran the feature tests (filters, shared links, map, sorting) and the 173 number checks; all pass.

## 2026-12-04: Insights P1 and P2

- **Asked:** "繼續做insights".
- **Agent produced:** An Insights section. P1 takes data problem #1 from the data description sheet (blank list or contract dates): it explains the rule used on the site (blanks left out of days on market, never counted as 0) and shows, with numbers and a chart, what counting blanks as 0 would do: the overall median falls from 11 to 6 days, and the University of Iowa area goes from the 3rd-slowest (23.5 days) to the fastest (3 days) because 35% of its sales lack a date. All P1 numbers are computed on the page and checked against pandas (`scripts/compute_answers.py`, `scripts/check_answers.js`, now 200 checks). P2 is a draft about working with the agent, built from this log.
- **Checked or changed:** The agent first suggested writing P1 about the $81.5 million sale, then switched to blank dates because Q2 and Q3 already cover that outlier and the blank-date effect is larger (it would change Q5's answer). P2 was drafted for me to review and edit so that it describes my own experience.

## 2026-12-04: Design round 2 — controls, chart labels and finishing touches

- **Asked:** "繼續設計第二輪".
- **Agent produced:** Price, budget and living-area boxes now show thousands separators and a "$" sign (typing "450,000" or "$450000" both work, and links still store plain numbers); every bar chart has a y-axis title (City or Campus area) as well as an x-axis title; bars fade the others on hover; a spinner while the data loads; "Start with Q1" and "Explore the data" buttons in the header; a footer with links to Data and methods, the GitHub repository and back to the top.
- **Checked or changed:** Typing an exact living area such as 1,250 sq ft first got rounded to 1,300 because the slider moves in steps of 100; the agent caught this in testing and now keeps the typed value exactly while the slider only follows it. Re-ran the 200 number checks and the feature tests (filters, shared links, map, sorting, dark mode, phone width); all pass.

## 2026-12-04: Design round 3 — phone navigation, selects and chart titles

- **Asked:** "幫我Merge 然後設計第三輪".
- **Agent produced:** Drop-down menus use the site's own arrow in light and dark mode instead of the browser default; on phones the two rows of Q1–Q10 links become a single "Jump to…" menu that also follows the section being read; chart titles no longer carry "(label: …)" notes, which moved to a smaller subtitle ("Bar labels: median price · number of sales"); a favicon in the browser tab; each chart has a text label for screen readers; larger labels on the Q3 slope chart on phones.
- **Checked or changed:** Screenshots on a phone in light and dark mode and on desktop; the Jump menu scrolls to the right section and updates the address. Re-ran the 200 number checks and the feature tests; all pass, and nothing scrolls sideways at 390, 820 or 1280 px.
