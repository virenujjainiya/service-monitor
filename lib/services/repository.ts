import source from "@/service-usage.json"
import { isCalendarDate, type ServiceRecord, type ServiceSample } from "./contracts"

function isNonnegativeInteger(value: number) {
  return Number.isSafeInteger(value) && value >= 0
}

function validateSample(sample: ServiceSample, id: number) {
  const { date, service, region, requests, errors, p95_ms, cost_usd } = sample
  if (
    typeof date !== "string" || !isCalendarDate(date) ||
    typeof service !== "string" || !service.trim() ||
    typeof region !== "string" || !region.trim() ||
    !isNonnegativeInteger(requests) || !isNonnegativeInteger(errors) || errors > requests ||
    (p95_ms !== null && !isNonnegativeInteger(p95_ms)) ||
    !Number.isFinite(cost_usd)
  ) {
    throw new Error(`Invalid service usage source row ${id}`)
  }
}

function readSource(): ServiceRecord[] {
  const seen = new Set<string>()
  const groups = new Map<string, ServiceRecord[]>()
  const records: ServiceRecord[] = []

  for (const [index, sample] of source.entries()) {
    const id = index + 1
    validateSample(sample, id)
    const { date, requests, errors, p95_ms, cost_usd } = sample
    const service = sample.service.trim().toLowerCase()
    const region = sample.region.trim().toLowerCase()
    const key = JSON.stringify([date, service, region])
    const fingerprint = JSON.stringify([date, sample.service, sample.region, requests, errors, p95_ms, cost_usd])
    if (seen.has(fingerprint)) continue
    seen.add(fingerprint)

    const record: ServiceRecord = { id, date, service, region, requests, errors, p95_ms, cost_usd, issues: [] }
    if (service !== sample.service) record.sourceService = sample.service
    if (service !== sample.service || region !== sample.region) record.issues.push("normalized-label")
    if (p95_ms === null) record.issues.push("missing-latency")
    if (cost_usd < 0) record.issues.push("negative-cost")

    records.push(record)
    const group = groups.get(key) ?? []
    group.push(record)
    groups.set(key, group)
  }

  for (const group of groups.values()) {
    if (group.length < 2) continue
    for (const record of group) record.issues.push("conflicting-key")
  }

  return records
}

let records: readonly ServiceRecord[] | undefined

export function getServiceRecords(): readonly ServiceRecord[] {
  records ??= readSource()
  return records
}
