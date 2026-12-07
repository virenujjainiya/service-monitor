export const serviceFields = ["date", "service", "region", "requests", "errors", "p95_ms", "cost_usd"] as const

export type ServiceField = (typeof serviceFields)[number]
export type SortOrder = "asc" | "desc"

export type ServiceSample = {
  date: string
  service: string
  region: string
  requests: number
  errors: number
  p95_ms: number | null
  cost_usd: number
}

export const dataNotes = {
  "normalized-label": "The service label was normalized",
  "conflicting-key": "Two source observations share this date, service, and region",
  "missing-latency": "The source did not report p95 latency",
  "negative-cost": "The source reported a negative cost",
} as const

export type ServiceRecord = ServiceSample & {
  id: number
  sourceService?: string
  issues: (keyof typeof dataNotes)[]
}

export type ServiceQuery = {
  page: number
  pageSize: number
  service: string
  region: string
  from: string
  to: string
  sortBy: ServiceField
  sortOrder: SortOrder
}

export type ServicePage = {
  data: ServiceRecord[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
    hasMore: boolean
  }
}

export function isServiceField(value: string): value is ServiceField {
  return serviceFields.some((field) => field === value)
}

export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
