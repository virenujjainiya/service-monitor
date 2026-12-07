"use client"

import { useState } from "react"
import { CalendarDays, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { addDays, fromPickerDate, toPickerDate, type DateRange } from "@/lib/dates"
import { formatDate, formatDateRange } from "@/lib/format"
import { isCalendarDate } from "@/lib/services/contracts"

const emptyRange: DateRange = { from: "", to: "" }

function filterLabel({ from, to }: DateRange) {
  if (from && to) return formatDateRange(from, to)
  if (from) return `From ${formatDate(from, true)}`
  if (to) return `Through ${formatDate(to, true)}`
  return "All dates"
}

export function DateRangeFilter({ value, bounds, onChange }: { value: DateRange; bounds: DateRange; onChange: (value: DateRange) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const [month, setMonth] = useState<Date>()
  const invalid = Boolean(
    (draft.from && !isCalendarDate(draft.from)) ||
    (draft.to && !isCalendarDate(draft.to)) ||
    (draft.from && draft.to && draft.from > draft.to),
  )

  function changeOpen(next: boolean) {
    if (next) {
      const anchor = value.from || value.to || bounds.to
      const insideBounds = anchor >= bounds.from && anchor <= bounds.to
      setMonth(toPickerDate(insideBounds ? anchor : bounds.to))
      setDraft(value)
    }
    setOpen(next)
  }

  function selectDay(day: Date) {
    const selected = fromPickerDate(day)
    setDraft(({ from, to }) => {
      if (!from || to) return { from: selected, to: "" }
      return selected < from ? { from: selected, to: from } : { from, to: selected }
    })
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="date-trigger" data-filtered={Boolean(value.from || value.to)} aria-label={`Filter dates, ${filterLabel(value)}`}>
          <CalendarDays size={15} aria-hidden="true" />
          <span className="date-trigger-label">{filterLabel(value)}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="date-popover" aria-label="Filter records by date">
        <div className="date-popover-heading">
          <strong>Date range</strong>
          <p>Choose dates on the calendar or enter either bound.</p>
        </div>
        {bounds.to && (
          <div className="date-presets">
            <Button size="sm" variant="outline" onClick={() => { setDraft({ from: bounds.to, to: bounds.to }); setMonth(toPickerDate(bounds.to)) }}>Latest day</Button>
            <Button size="sm" variant="outline" onClick={() => {
              const from = addDays(bounds.to, -6)
              setDraft({ from: from < bounds.from ? bounds.from : from, to: bounds.to })
              setMonth(toPickerDate(bounds.to))
            }}>Latest 7 days</Button>
          </div>
        )}
        <div className="date-inputs">
          <label>From <input type="date" value={draft.from} aria-invalid={invalid || undefined} onChange={(event) => setDraft({ ...draft, from: event.target.value })} /></label>
          <label>To <input type="date" value={draft.to} aria-invalid={invalid || undefined} onChange={(event) => setDraft({ ...draft, to: event.target.value })} /></label>
        </div>
        {bounds.to && (
          <Calendar
            mode="range"
            bounds={bounds}
            month={month}
            onMonthChange={setMonth}
            selected={invalid ? undefined : { from: toPickerDate(draft.from), to: toPickerDate(draft.to) }}
            onDayClick={selectDay}
          />
        )}
        {invalid && <p className="date-validation" role="alert">Enter valid dates with From on or before To.</p>}
        <div className="date-action-row">
          <Button size="sm" variant="ghost" onClick={() => { onChange(emptyRange); setOpen(false) }}>Clear</Button>
          <Button size="sm" disabled={invalid} onClick={() => { onChange(draft); setOpen(false) }}>Apply dates</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
