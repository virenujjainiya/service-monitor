"use client"

import { DayPicker, type DayPickerProps } from "react-day-picker"
import { fromPickerDate, toPickerDate, type DateRange } from "@/lib/dates"

export function Calendar({ bounds, ...props }: DayPickerProps & { bounds: DateRange }) {
  return (
    <DayPicker
      className="calendar"
      weekStartsOn={1}
      startMonth={toPickerDate(bounds.from)}
      endMonth={toPickerDate(bounds.to)}
      disabled={(date) => {
        const day = fromPickerDate(date)
        return day < bounds.from || day > bounds.to
      }}
      {...props}
    />
  )
}
