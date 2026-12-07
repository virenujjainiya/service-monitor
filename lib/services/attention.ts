import { addDays, type DateRange } from "@/lib/dates"
import type { ServiceRecord } from "./contracts"

const recentDays = 7
const baselineDays = 14
const minimumBaselineSamples = 5
const roundingTolerance = 1e-9

export const degradationMetrics = {
  errorRate: { label: "Error rate", category: "Reliability", minimumGrowth: 100, minimumIncrease: 0.1 },
  latency: { label: "P95 latency", category: "Performance", minimumGrowth: 50, minimumIncrease: 50 },
  cost: { label: "Cost per 1,000 requests", category: "Cost efficiency", minimumGrowth: 20, minimumIncrease: 0.01 },
} as const

export type DegradationMetric = keyof typeof degradationMetrics
export type DegradationFilter = DegradationMetric | "all"
type MetricValue = { value: number; samples: number }
type Signal = {
  metric: DegradationMetric
  value: number
  baseline: number
  growth: number
  severity: number
}

export type ServiceAlert = {
  service: string
  region: string
  primary: Signal
  signals: Signal[]
}

function summarizeMetrics(records: ServiceRecord[]): Record<DegradationMetric, MetricValue> {
  const requests = records.filter((row) => row.requests > 0)
  const requestTotal = requests.reduce((sum, row) => sum + row.requests, 0)
  const costRows = requests.filter((row) => row.cost_usd >= 0)
  const costRequests = costRows.reduce((sum, row) => sum + row.requests, 0)
  const costTotal = costRows.reduce((sum, row) => sum + row.cost_usd, 0)
  const latencies = records.flatMap(({ p95_ms }) => p95_ms ?? []).sort((a, b) => a - b)
  const middle = Math.floor(latencies.length / 2)
  const median = latencies.length % 2 ? latencies[middle] : (latencies[middle - 1] + latencies[middle]) / 2

  return {
    errorRate: { value: requestTotal ? requests.reduce((sum, row) => sum + row.errors, 0) / requestTotal * 100 : 0, samples: requests.length },
    latency: { value: latencies.length ? median : 0, samples: latencies.length },
    cost: { value: costRequests ? costTotal / costRequests * 1000 : 0, samples: costRows.length },
  }
}

function compareAlerts(a: ServiceAlert, b: ServiceAlert) {
  return b.primary.severity - a.primary.severity
    || b.signals.length - a.signals.length
    || a.service.localeCompare(b.service)
    || a.region.localeCompare(b.region)
}

export function getServiceAlerts(records: readonly ServiceRecord[], range: DateRange, filter: DegradationFilter = "all") {
  const recentStart = addDays(range.to, 1 - recentDays)
  const recent = { from: recentStart > range.from ? recentStart : range.from, to: range.to }
  const baseline = { from: addDays(recent.from, -baselineDays), to: addDays(recent.from, -1) }
  const metricKeys = filter === "all" ? Object.keys(degradationMetrics) as DegradationMetric[] : [filter]
  const series = new Map<string, { service: string; region: string; recent: ServiceRecord[]; baseline: ServiceRecord[] }>()

  for (const record of records) {
    if (record.date < baseline.from || record.date > recent.to || record.issues.includes("conflicting-key")) continue
    const key = JSON.stringify([record.service, record.region])
    const group = series.get(key) ?? { service: record.service, region: record.region, recent: [], baseline: [] }
    group[record.date >= recent.from ? "recent" : "baseline"].push(record)
    series.set(key, group)
  }

  const alerts = new Map<string, ServiceAlert>()
  let comparable = false
  for (const group of series.values()) {
    const current = summarizeMetrics(group.recent)
    const historical = summarizeMetrics(group.baseline)
    const signals: Signal[] = []

    for (const metric of metricKeys) {
      const comparison = historical[metric]
      if (!current[metric].samples || comparison.samples < minimumBaselineSamples || comparison.value <= 0) continue
      comparable = true
      const value = current[metric].value
      const increase = value - comparison.value
      const growth = increase / comparison.value * 100
      const { minimumGrowth, minimumIncrease } = degradationMetrics[metric]
      if (growth + roundingTolerance >= minimumGrowth && increase + roundingTolerance >= minimumIncrease) {
        signals.push({ metric, value, baseline: comparison.value, growth, severity: growth / minimumGrowth })
      }
    }

    signals.sort((a, b) => b.severity - a.severity)
    const primary = signals[0]
    if (!primary) continue
    const candidate = { service: group.service, region: group.region, primary, signals }
    const previous = alerts.get(group.service)
    if (!previous || compareAlerts(candidate, previous) < 0) alerts.set(group.service, candidate)
  }

  return { alerts: [...alerts.values()].sort(compareAlerts).slice(0, 5), comparable, recent, baseline }
}
