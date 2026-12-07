# Service Monitor

Run the Next.js dashboard and API together using Node.js 20.9 or later.

```sh
npm ci
npm run dev
```

Open [the dashboard](http://localhost:3000). For production, run `npm run build` followed by `npm start`.

## Service records API

`GET /get/services` returns a page of validated observations in `data` and page details in `pagination`. The default is page 1 with 25 records, sorted by error count descending.

| Parameter | Description |
| --- | --- |
| `page`, `pageSize` | One-based page number and number of records per page, up to 100 |
| `service`, `region` | Case-insensitive exact matches |
| `date` | Exact calendar date in `YYYY-MM-DD` format |
| `from`, `to` | Inclusive date bounds, either or both, in `YYYY-MM-DD` format |
| `sortBy` | `date`, `service`, `region`, `requests`, `errors`, `p95_ms`, or `cost_usd` |
| `sortOrder` | `asc` or `desc` |

```text
/get/services?service=search&region=ap-southeast-1&from=2026-10-26&to=2026-10-30&pageSize=5&sortBy=errors&sortOrder=desc
```

The route delegates to the controller for query validation, to the service layer for filters and pagination, and to the repository for source validation and normalization. See [the data validation report](dataValidation.md) for duplicate handling and observed data quality issues.

## Dashboard periods

Needs attention and both charts share the selected day, Monday–Sunday week, or calendar month. The dashboard starts on the latest available month and labels incomplete periods with the number of reporting days.

Needs attention defaults to comparing all three degradation signals. The filter can focus the ranking on **Error rate — Reliability**, **P95 latency — Performance**, or **Cost per 1,000 requests — Cost efficiency**. Each card displays the recent value, baseline, and percentage increase for every qualifying metric in the flagged region.

The recent window is the latest seven calendar days within the selected period. Shorter periods use all the days available in the selection. The baseline uses the 14 calendar days immediately before the recent window and requires at least five valid samples and a positive baseline for each metric. Both windows use the same service and region. Growth is `(recent − baseline) / baseline × 100`.

| Signal | Window calculation | Default alert threshold |
| --- | --- | --- |
| Reliability | Total errors divided by total requests | At least 100% growth and 0.1 percentage points higher |
| Performance | Median of the recorded p95 latency samples | At least 50% growth and 50 ms higher |
| Cost efficiency | Total cost divided by total requests, multiplied by 1,000 | At least 20% growth and $0.01 more per 1,000 requests |

The ranking shows up to five services based on growth relative to the selected signal’s threshold. Conflicting observations are excluded from the comparisons. Missing latency values are excluded from the performance calculation, and negative cost adjustments are excluded from the cost calculation. The default thresholds can be adjusted in [the attention rules](lib/services/attention.ts).

The records grid has its own date range, service, and region filters. These filters and the column sort persist after refresh.
