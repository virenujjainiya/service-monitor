export type DateRange = { from: string; to: string }
export type Period = "day" | "week" | "month"

const dayMs = 24 * 60 * 60 * 1000
const dateKey = (date: Date) => date.toISOString().slice(0, 10)

export function addDays(value: string, days: number) {
  return dateKey(new Date(Date.parse(value) + days * dayMs))
}

export function daysInRange({ from, to }: DateRange) {
  return Math.round((Date.parse(to) - Date.parse(from)) / dayMs) + 1
}

export function periodRange(anchor: string, period: Period): DateRange {
  if (period === "day") return { from: anchor, to: anchor }
  if (period === "week") {
    const weekday = (new Date(anchor).getUTCDay() + 6) % 7
    return { from: addDays(anchor, -weekday), to: addDays(anchor, 6 - weekday) }
  }

  const monthEnd = new Date(`${anchor.slice(0, 7)}-01`)
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0)
  return { from: `${anchor.slice(0, 7)}-01`, to: dateKey(monthEnd) }
}

export function toPickerDate(value: string) {
  if (!value) return undefined
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(0)
  date.setFullYear(year, month - 1, day)
  date.setHours(12, 0, 0, 0)
  return date
}

export function fromPickerDate(date: Date | undefined) {
  if (!date) return ""
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-")
}
