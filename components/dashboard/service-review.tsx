"use client"

import { useMemo, useState } from "react"
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Info, TriangleAlert } from "lucide-react"
import { AttentionCard } from "./attention-card"
import { ServiceCharts } from "./service-charts"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip } from "@/components/ui/tooltip"
import { addDays, daysInRange, fromPickerDate, periodRange, toPickerDate, type DateRange, type Period } from "@/lib/dates"
import { formatDate, formatDateRange, formatMonth } from "@/lib/format"
import { degradationMetrics, getServiceAlerts, type DegradationFilter, type DegradationMetric } from "@/lib/services/attention"
import type { ServiceRecord } from "@/lib/services/contracts"
import { summarizePeriod } from "@/lib/services/overview"

const periods: { value: Period; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
]
const metrics = Object.keys(degradationMetrics) as DegradationMetric[]

export function ServiceReview({ records, bounds }: { records: readonly ServiceRecord[]; bounds: DateRange }) {
  const [period, setPeriod] = useState<Period>("month")
  const [filter, setFilter] = useState<DegradationFilter>("all")
  const [anchor, setAnchor] = useState(bounds.to)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const range = periodRange(anchor, period)
  const from = range.from < bounds.from ? bounds.from : range.from
  const to = range.to > bounds.to ? bounds.to : range.to
  const overview = useMemo(() => summarizePeriod(records, { from, to }), [records, from, to])
  const { alerts, comparable, recent, baseline } = useMemo(() => getServiceAlerts(records, { from, to }, filter), [records, from, to, filter])
  const expectedDays = daysInRange(range)
  const periodLabel = period === "month" ? formatMonth(anchor) : formatDateRange(range.from, range.to)
  const previous = addDays(range.from, -1)
  const next = addDays(range.to, 1)

  return (
    <>
      <section aria-labelledby="attention-title" className="attention-section">
        <div className="section-heading attention-heading">
          <div>
            <div className="attention-title-row">
              <h2 id="attention-title"><TriangleAlert size={19} aria-hidden="true" />Needs attention</h2>
              <Tooltip content="Compares the latest seven days in the selected period with the preceding 14 days for the same service and region. Growth is the change divided by the baseline.">
                <button type="button" className="help-icon" aria-label="About the degradation comparison"><Info size={15} aria-hidden="true" /></button>
              </Tooltip>
            </div>
            <p>Which services are getting worse compared with their own baseline?</p>
          </div>
          <div className="review-controls">
            <fieldset className="period-segments">
              <legend className="sr-only">Analysis period</legend>
              {periods.map(({ value, label }) => (
                <label key={value}>
                  <input className="sr-only" type="radio" name="review-period" value={value} checked={period === value} onChange={() => setPeriod(value)} />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            <div className="period-picker">
              <Button variant="ghost" className="period-nav" aria-label={`Previous ${period}`} disabled={previous < bounds.from} onClick={() => setAnchor(previous)}>
                <ChevronLeft size={16} aria-hidden="true" />
              </Button>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button variant="ghost" className="period-date" aria-label={`Choose ${period}, ${periodLabel}`}>
                    <CalendarDays size={15} aria-hidden="true" />{periodLabel}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="period-popover" aria-label={`Choose analysis ${period}`}>
                  <div className="date-popover-heading">
                    <strong>{period === "day" ? "Choose a day" : `Choose a day in the ${period}`}</strong>
                    {period === "week" && <p>Weeks run Monday through Sunday.</p>}
                  </div>
                  <Calendar
                    mode="single"
                    bounds={bounds}
                    required
                    autoFocus
                    defaultMonth={toPickerDate(anchor)}
                    selected={toPickerDate(anchor)}
                    modifiers={{ inPeriod: { from: toPickerDate(from), to: toPickerDate(to) } }}
                    modifiersClassNames={{ inPeriod: "calendar-in-period" }}
                    onSelect={(date) => { setAnchor(fromPickerDate(date)); setCalendarOpen(false) }}
                  />
                  <div className="date-action-row">
                    <Button size="sm" variant="outline" onClick={() => { setAnchor(bounds.to); setCalendarOpen(false) }}>Latest available</Button>
                  </div>
                </PopoverContent>
              </Popover>
              <Button variant="ghost" className="period-nav" aria-label={`Next ${period}`} disabled={next > bounds.to} onClick={() => setAnchor(next)}>
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>

        <div className="degradation-controls">
          <div className="comparison-windows" aria-live="polite">
            <span>Recent <strong>{formatDateRange(recent.from, recent.to)}</strong></span>
            <span>Baseline <strong>{formatDateRange(baseline.from, baseline.to)}</strong></span>
          </div>
          <label className="select-filter degradation-filter">
            <span className="sr-only">Degradation metric</span>
            <select value={filter} onChange={(event) => setFilter(event.target.value as DegradationFilter)}>
              <option value="all">All degradation signals</option>
              {metrics.map((metric) => <option key={metric} value={metric}>{degradationMetrics[metric].label} — {degradationMetrics[metric].category}</option>)}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
          </label>
        </div>

        {alerts.length ? (
          <div className="attention-grid">
            {alerts.map((alert) => {
              const summary = overview.summaries.find(({ service }) => service === alert.service)
              return summary && <AttentionCard key={`${period}:${from}:${filter}:${alert.service}`} summary={summary} alert={alert} showAll={filter === "all"} />
            })}
          </div>
        ) : (
          <p className="review-empty">
            {overview.observedDays === 0 ? `No observations are available for this ${period}.`
              : !comparable ? "A comparison needs recent data and at least five earlier observations with a positive baseline."
              : "No degradation crossed the selected alert thresholds."}
          </p>
        )}
        <div className="review-coverage" role="status">
          <strong>{from === to ? formatDate(from, true) : formatDateRange(from, to)}</strong>
          {overview.observedDays < expectedDays && <span>{overview.observedDays} of {expectedDays} days reported</span>}
        </div>
      </section>

      <ServiceCharts overview={overview} period={period} />
    </>
  )
}
