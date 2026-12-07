"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Globe2, Info, Layers3, ListFilter, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableCell, TableHead } from "@/components/ui/table"
import { Tooltip } from "@/components/ui/tooltip"
import { DateRangeFilter } from "./date-range-filter"
import type { DateRange } from "@/lib/dates"
import { formatCost, formatDate, formatNumber } from "@/lib/format"
import { dataNotes, isCalendarDate, isServiceField, type ServiceField, type ServicePage, type ServiceQuery, type ServiceRecord } from "@/lib/services/contracts"

type Preferences = Omit<ServiceQuery, "page" | "pageSize">

const defaults: Preferences = { service: "", region: "", from: "", to: "", sortBy: "errors", sortOrder: "desc" }
const storageKey = "service-monitor:usage-records:v1"
const columns: { field: ServiceField; label: string; width: string; numeric?: boolean }[] = [
  { field: "date", label: "Date", width: "15%" },
  { field: "service", label: "Service", width: "19%" },
  { field: "region", label: "Region", width: "17%" },
  { field: "requests", label: "Requests", width: "13%", numeric: true },
  { field: "errors", label: "Errors", width: "10%", numeric: true },
  { field: "p95_ms", label: "p95 latency", width: "15%", numeric: true },
  { field: "cost_usd", label: "Cost", width: "11%", numeric: true },
]

type LoadedRecords = {
  version: number
  rows: ServiceRecord[]
  pagination: ServicePage["pagination"]
}

function readPreferences(services: string[], regions: string[]): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Partial<Preferences> | null
    if (!saved) return defaults
    const from = typeof saved.from === "string" && isCalendarDate(saved.from) ? saved.from : ""
    const to = typeof saved.to === "string" && isCalendarDate(saved.to) ? saved.to : ""
    const dates = from && to && from > to ? { from: "", to: "" } : { from, to }
    return {
      service: typeof saved.service === "string" && services.includes(saved.service) ? saved.service : "",
      region: typeof saved.region === "string" && regions.includes(saved.region) ? saved.region : "",
      ...dates,
      sortBy: typeof saved.sortBy === "string" && isServiceField(saved.sortBy) ? saved.sortBy : defaults.sortBy,
      sortOrder: saved.sortOrder === "asc" ? "asc" : "desc",
    }
  } catch {
    return defaults
  }
}

export function ServiceTable({ services, regions, bounds }: { services: string[]; regions: string[]; bounds: DateRange }) {
  const [preferences, setPreferences] = useState<Preferences | null>(null)
  const settings = preferences ?? defaults
  const { service, region, from, to, sortBy, sortOrder } = settings
  const hasChanges = Boolean(service || region || from || to || sortBy !== defaults.sortBy || sortOrder !== defaults.sortOrder)

  useEffect(() => {
    setPreferences(readPreferences(services, regions))
  }, [services, regions])

  useEffect(() => {
    if (!preferences) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(preferences))
    } catch {
      // Filters still work during this session if storage is unavailable.
    }
  }, [preferences])

  function update(change: Partial<Preferences>) {
    setPreferences((current) => ({ ...(current ?? defaults), ...change }))
  }

  function sort(field: ServiceField) {
    const column = columns.find((item) => item.field === field)
    update({ sortBy: field, sortOrder: sortBy === field ? (sortOrder === "asc" ? "desc" : "asc") : column?.numeric ? "desc" : "asc" })
  }

  return (
    <section id="records" className="records-section" aria-labelledby="records-title">
      <Card className="records-card">
        <div className="records-header">
          <div className="chart-heading">
            <span className="section-icon records-icon"><ListFilter size={19} aria-hidden="true" /></span>
            <div><h2 id="records-title">Usage records</h2><p>Daily observations across services and regions</p></div>
          </div>
          <div className="filters" aria-label="Filter usage records">
            <label className="select-filter">
              <Layers3 size={15} aria-hidden="true" />
              <span className="sr-only">Service</span>
              <select value={service} onChange={(event) => update({ service: event.target.value })}>
                <option value="">All services</option>
                {services.map((item) => <option key={item}>{item}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
            <label className="select-filter">
              <Globe2 size={15} aria-hidden="true" />
              <span className="sr-only">Region</span>
              <select value={region} onChange={(event) => update({ region: event.target.value })}>
                <option value="">All regions</option>
                {regions.map((item) => <option key={item}>{item}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
            <DateRangeFilter value={{ from, to }} bounds={bounds} onChange={update} />
            <Button variant="ghost" disabled={!hasChanges} onClick={() => setPreferences(defaults)}>
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </Button>
          </div>
        </div>
        <ServiceResults settings={settings} ready={preferences !== null} onSort={sort} />
      </Card>
    </section>
  )
}

function ServiceResults({ settings, ready, onSort }: { settings: Preferences; ready: boolean; onSort: (field: ServiceField) => void }) {
  const query = new URLSearchParams({ pageSize: "25", sortBy: settings.sortBy, sortOrder: settings.sortOrder })
  for (const field of ["service", "region", "from", "to"] as const) {
    if (settings[field]) query.set(field, settings[field])
  }
  const search = query.toString()
  const [request, setRequest] = useState({ search, page: 1, attempt: 0, version: 0 })
  const [loaded, setLoaded] = useState<LoadedRecords | null>(null)
  const [failed, setFailed] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLTableRowElement>(null)

  if (request.search !== search) {
    setRequest({ search, page: 1, attempt: 0, version: request.version + 1 })
    setFailed(false)
  }

  const { page, attempt, version } = request
  const loadedVersion = loaded?.version
  const replacing = loadedVersion !== version
  const pagination = replacing ? null : loaded?.pagination
  const loading = !failed && (replacing || pagination?.page !== page)
  const rows = failed && replacing ? [] : loaded?.rows ?? []
  const hasMore = pagination?.hasMore ?? false
  const loadedPage = pagination?.page ?? 0

  useEffect(() => {
    if (!ready) return
    const controller = new AbortController()

    async function load() {
      try {
        const response = await fetch(`/get/services?${search}&page=${page}`, { signal: controller.signal })
        if (!response.ok) throw new Error("Failed to load usage records.")
        const result: ServicePage = await response.json()
        if (controller.signal.aborted) return
        setLoaded((current) => ({
          version,
          rows: page === 1 || current?.version !== version ? result.data : [...current.rows, ...result.data],
          pagination: result.pagination,
        }))
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }

    void load()
    return () => controller.abort()
  }, [attempt, page, ready, search, version])

  useLayoutEffect(() => {
    if (viewport.current) viewport.current.scrollTop = 0
  }, [loadedVersion])

  useEffect(() => {
    if (!hasMore || loading || failed || !end.current || !viewport.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setRequest((current) => current.version === version && current.page === loadedPage ? { ...current, page: loadedPage + 1 } : current)
      }
    }, { root: viewport.current, rootMargin: "0px 0px 72px" })
    observer.observe(end.current)
    return () => observer.disconnect()
  }, [failed, hasMore, loadedPage, loading, version])

  const recordCount = pagination ? `${formatNumber(rows.length)} of ${formatNumber(pagination.total)} records` : ""
  const status = failed
    ? replacing ? "Usage records could not be loaded." : "Could not load more records."
    : loading
      ? replacing ? loaded ? "Updating records…" : "Loading records…" : `${recordCount} · Loading more…`
      : recordCount

  return (
    <>
      <div className="table-viewport" ref={viewport} role="region" aria-label="Scrollable service usage records" tabIndex={0}>
        <Table aria-labelledby="records-title" aria-busy={loading}>
          <colgroup>
            {columns.map(({ field, width }) => <col key={field} style={{ width }} />)}
          </colgroup>
          <thead>
            <tr>
              {columns.map(({ field, label, numeric }) => {
                const selected = settings.sortBy === field
                const Icon = selected ? settings.sortOrder === "asc" ? ArrowUp : ArrowDown : ArrowUpDown
                return (
                  <TableHead
                    key={field}
                    className={numeric ? "numeric-column" : undefined}
                    aria-sort={selected ? settings.sortOrder === "asc" ? "ascending" : "descending" : undefined}
                  >
                    <button type="button" onClick={() => onSort(field)} className={selected ? "sort-selected" : undefined}>
                      {label}<Icon size={13} aria-hidden="true" />
                    </button>
                  </TableHead>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => <ServiceRow key={row.id} row={row} />)}
            {rows.length === 0 && (
              <tr>
                <TableCell colSpan={columns.length} className="table-message">
                  {failed ? "Usage records could not be loaded." : loading ? "Loading usage records…" : "No usage records match these filters."}
                </TableCell>
              </tr>
            )}
            {hasMore && <tr ref={end} aria-hidden="true"><td colSpan={columns.length} className="table-sentinel" /></tr>}
          </tbody>
        </Table>
      </div>
      <div className="records-footer">
        <span role="status">{status}</span>
        {failed ? (
          <Button size="sm" variant="outline" onClick={() => { setFailed(false); setRequest((current) => ({ ...current, attempt: current.attempt + 1 })) }}>Retry</Button>
        ) : hasMore && (
          <Button size="sm" variant="outline" disabled={loading} onClick={() => setRequest((current) => current.page === loadedPage ? { ...current, page: loadedPage + 1 } : current)}>Load more</Button>
        )}
      </div>
    </>
  )
}

function ServiceRow({ row }: { row: ServiceRecord }) {
  const notes = [
    ...row.issues.map((issue) => dataNotes[issue]),
    ...(row.sourceService ? [`Source label: ${row.sourceService}`] : []),
  ]

  return (
    <tr className="service-row">
      <TableCell><time dateTime={row.date}>{formatDate(row.date, true)}</time></TableCell>
      <TableCell className="service-name">
        <span>{row.service}</span>
        {notes.length > 0 && (
          <Tooltip content={<ul className="tooltip-notes">{notes.map((note) => <li key={note}>{note}</li>)}</ul>}>
            <span className="row-note" role="img" tabIndex={0} aria-label={notes.join(". ")}><Info size={14} aria-hidden="true" /></span>
          </Tooltip>
        )}
      </TableCell>
      <TableCell><span className="region-label">{row.region}</span></TableCell>
      <TableCell className="numeric-column">{formatNumber(row.requests)}</TableCell>
      <TableCell className="numeric-column"><span className="error-count">{formatNumber(row.errors)}</span></TableCell>
      <TableCell className="numeric-column">{row.p95_ms === null ? <span aria-label="Latency unavailable">—</span> : `${formatNumber(row.p95_ms)} ms`}</TableCell>
      <TableCell className={`numeric-column${row.cost_usd < 0 ? " negative-cost" : ""}`}>{formatCost(row.cost_usd)}</TableCell>
    </tr>
  )
}
