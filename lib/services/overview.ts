import { addDays, daysInRange, type DateRange } from "@/lib/dates"
import type { ServiceRecord } from "./contracts"

function summarizeService(service: string, records: ServiceRecord[]) {
  const latencies = records.flatMap((row) => row.p95_ms === null ? [] : [row.p95_ms])
  return {
    service,
    errors: records.reduce((total, row) => total + row.errors, 0),
    requests: records.reduce((total, row) => total + row.requests, 0),
    cost: records.reduce((total, row) => total + Math.round(row.cost_usd * 100), 0) / 100,
    observations: records.length,
    latency: latencies.length ? { min: Math.min(...latencies), max: Math.max(...latencies) } : null,
    missingLatencies: records.length - latencies.length,
    issues: [...new Set(records.flatMap((row) => row.issues))],
  }
}

export type ServiceSummary = ReturnType<typeof summarizeService>

export function summarizePeriod(records: readonly ServiceRecord[], range: DateRange) {
  const byService = new Map<string, ServiceRecord[]>()
  const byDate = new Map<string, Map<string, number>>()
  for (const row of records) {
    if (row.date < range.from || row.date > range.to) continue
    const samples = byService.get(row.service) ?? []
    samples.push(row)
    byService.set(row.service, samples)
    const dailyErrors = byDate.get(row.date) ?? new Map<string, number>()
    dailyErrors.set(row.service, (dailyErrors.get(row.service) ?? 0) + row.errors)
    byDate.set(row.date, dailyErrors)
  }

  const summaries = [...byService].map(([service, rows]) => summarizeService(service, rows))
  const dailyErrors = Array.from({ length: daysInRange(range) }, (_, index) => {
    const date = addDays(range.from, index)
    return { date, errors: Object.fromEntries(byDate.get(date) ?? []) }
  })
  let peak: { service: string; date: string; errors: number } | undefined
  for (const [date, daily] of byDate) {
    for (const [service, errors] of daily) {
      if (!peak || errors > peak.errors) peak = { service, date, errors }
    }
  }

  return {
    summaries,
    services: [...byService.keys()].sort(),
    observedDays: byDate.size,
    dailyErrors,
    peak,
    totalErrors: summaries.reduce((total, service) => total + service.errors, 0),
    totalRequests: summaries.reduce((total, service) => total + service.requests, 0),
    requestsByService: summaries.map(({ service, requests }) => ({ service, requests }))
      .sort((a, b) => b.requests - a.requests || a.service.localeCompare(b.service)),
  }
}

export type ServiceOverview = ReturnType<typeof summarizePeriod>
