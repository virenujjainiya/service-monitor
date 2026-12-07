import type { ServicePage, ServiceQuery, ServiceRecord } from "./contracts"
import { getServiceRecords } from "./repository"

function compareSamples(a: ServiceRecord, b: ServiceRecord, field: ServiceQuery["sortBy"], order: ServiceQuery["sortOrder"]) {
  const left = a[field]
  const right = b[field]
  if (left === right) return a.id - b.id
  if (left === null) return 1
  if (right === null) return -1
  const comparison = left < right ? -1 : 1
  return order === "asc" ? comparison : -comparison
}

export function listServices(query: ServiceQuery): ServicePage {
  const { page, pageSize, service, region, from, to, sortBy, sortOrder } = query
  const matching = getServiceRecords().filter((row) => (
    (!service || row.service === service) &&
    (!region || row.region === region) &&
    (!from || row.date >= from) &&
    (!to || row.date <= to)
  ))
  matching.sort((a, b) => compareSamples(a, b, sortBy, sortOrder))
  const offset = (page - 1) * pageSize
  const totalPages = Math.ceil(matching.length / pageSize)

  return {
    data: matching.slice(offset, offset + pageSize),
    pagination: { page, pageSize, total: matching.length, totalPages, hasMore: page < totalPages },
  }
}

export function getDashboardData() {
  const records = getServiceRecords()
  const dates = records.map(({ date }) => date).sort()
  return {
    records,
    from: dates[0] ?? "",
    to: dates.at(-1) ?? "",
    services: [...new Set(records.map(({ service }) => service))].sort(),
    regions: [...new Set(records.map(({ region }) => region))].sort(),
  }
}
