const wholeNumber = new Intl.NumberFormat("en-US")
const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
const fullDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
const monthDate = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })

export const formatNumber = (value: number) => wholeNumber.format(value)
export const formatCompact = (value: number) => compactNumber.format(value)
export const formatCost = (value: number) => dollars.format(value)
export const formatDate = (value: string, withYear = false) => (withYear ? fullDate : shortDate).format(new Date(value))
export const formatMonth = (value: string) => monthDate.format(new Date(value))

export function formatDateRange(from: string, to: string) {
  if (from === to) return formatDate(from, true)

  // Date range punctuation and spacing can vary between server and browser ICU versions.
  const separator = " – "
  if (from.slice(0, 7) === to.slice(0, 7)) {
    return `${formatDate(from)}${separator}${Number(to.slice(8, 10))}, ${to.slice(0, 4)}`
  }

  const crossesYear = from.slice(0, 4) !== to.slice(0, 4)
  return `${formatDate(from, crossesYear)}${separator}${formatDate(to, true)}`
}
