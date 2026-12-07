# Service usage data validation

Source: `service-usage.json`. The file contains 241 JSON records and covers every date from October 1 through October 30, 2026. Row numbers below are 1-based positions in the JSON array.

## Fields and categorical values

| Field | Observed type | Validation and distinct categorical values |
| --- | --- | --- |
| `date` | String | 30 valid, consecutive calendar dates in `YYYY-MM-DD` format, from `2026-10-01` through `2026-10-30` inclusive |
| `service` | String | `auth-api`, `ledger`, `media-resize`, `notifications`, `payments-api`, `Payments-API`, `reports`, `search`, `web-gateway` |
| `region` | String | `ap-south-1`, `ap-southeast-1`, `eu-west-1`, `us-east-1` |
| `requests` | Integer | All positive |
| `errors` | Integer | All positive and less than their corresponding request count |
| `p95_ms` | Integer or null | All measured latencies are positive; two samples are missing |
| `cost_usd` | Number | Finite values; one is negative |

All 241 records have all seven keys. There are no empty service or region values and no leading or trailing whitespace. Region counts in the source are 151 in `ap-south-1` and 30 each in the other three regions.

## Duplicates, case, and missing data

- **Exact duplicate.** Rows 90 and 91 are identical `payments-api` records for October 12 in `ap-south-1`. The API takes the first occurrence so charts and totals do not double count the 92,895 requests and 280 errors.
- **Case mismatch and conflicting key.** Row 152 uses `Payments-API`. After case normalization, it shares October 19 and `ap-south-1` with the `payments-api` record at row 147, but has 588,035 requests and 737 errors versus 95,398 requests and 445 errors. The API retains both and adds a conflict flag. It also exposes the original label on row 152.
- **Coverage gap.** The normalized file has no `web-gateway` record for October 19. Row 152 has a request count and latency similar to `web-gateway` observations, but the file gives no authoritative service assignment. Charts use the provided label and leave a gap in the `web-gateway` error series that day.
- **Missing measurements.** `p95_ms` is null for `media-resize` on October 5 and `auth-api` on October 15. The API retains these nulls, the UI displays an em dash, and sorting keeps null values at the end in either direction.
- **Negative cost.** The `search` record for October 9 in `ap-southeast-1` reports `-130.28`. This could be an adjustment or a data error. The API keeps the signed value and flags it.

## Outlier screening

The table uses the raw file, including the duplicate. It applies Tukey's 1.5×IQR fences with inclusive quartiles to each numeric field across all services and excludes nulls. Services have different baselines, so these counts describe the dataset and do not define incident thresholds.

| Field | Min | Median | Max | Q1 | Q3 | Lower fence | Upper fence | Outside fences |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `requests` | 6,626 | 98,257 | 677,548 | 54,691 | 259,750 | −252,897.5 | 567,338.5 | 19 high |
| `errors` | 52 | 408 | 9,911 | 172 | 708 | −632 | 1,512 | 21 high |
| `p95_ms` | 41 | 166 | 1,389 | 77 | 398.5 | −405.25 | 880.75 | 24 high |
| `cost_usd` | −130.28 | 59.06 | 165.87 | 39.34 | 89.61 | −36.065 | 165.015 | 1 low, 2 high |

The five largest record-level error counts all belong to `search` in `ap-southeast-1` between October 26 and October 30. The October 30 record has 9,911 errors, a 3.59% error rate, and the dataset's highest p95 latency at 1,389 ms. The dashboard retains statistical outliers and applies [service- and region-specific baselines](README.md#dashboard-periods) to identify observations that need attention.

## Published data

The dashboard and API use 240 records after exact deduplication, with 8 normalized services, 4 regions, 44,817,354 requests, and 168,255 errors. A sample is identified by its source row ID because `date` × `service` × `region` is not unique in this file. The source JSON is kept as provided.
