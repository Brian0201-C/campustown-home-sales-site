# College-Town Home Sales: Ten Questions Answered

## What this site answers

Ten business questions about 35,442 home sales around 11 university campuses, in 18 cities across 11 states: which city is most expensive, how outliers distort averages, how prices changed from 2024 to 2025, which campus areas sell fastest, where property tax is heaviest, and, for settings you choose, where you get the most for a given number of bedrooms, price range or budget. Each question has a written answer and a chart. Every number is computed in the browser from the dataset.

## Live site

https://brian0201-c.github.io/campustown-home-sales-site/

## Data rules

- **Price scope:** sales from $10,000 to $5,000,000, inclusive (71 of 35,442 rows are outside it). Q2 and Q3 also use all rows, and Q9 uses all rows with a sale date, as those questions ask.
- **City** is city and state together (18 values). **Campus area** is the `university` column (11 values).
- **Days on market** = `contract_date − list_date`, only on rows with both dates. A blank date is not zero.
- **Year and month** come from `sale_date`. Medians unless a question asks for the mean. Ties are all reported.
- Rows are keyed by `listing_id`; nothing is removed because two sales share a street address.

## How the files fit together

- `scripts/build_sales_compact.py` makes `data/sales_compact.json`, a smaller copy of the CSV with only the columns the site uses. The page loads this file.
- `js/stats.js` holds the calculations for Q1–Q10. `js/app.js` draws the page and charts (ECharts).
- `scripts/compute_answers.py` computes the same answers independently with pandas into `data/answers_reference.json`, and `scripts/check_answers.js` checks that the site's calculations match it.

To rebuild: `python scripts/build_sales_compact.py`, then `python scripts/compute_answers.py`, then `node scripts/check_answers.js`.

## How it was built

Built with a coding agent, Claude Code on the web (Claude Opus 5.5). Python with pandas for the data scripts; plain HTML, CSS and JavaScript with ECharts for the page. See `AGENT_LOG.md` for the sessions.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.
