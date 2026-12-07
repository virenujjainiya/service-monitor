"use client"

import { useMemo, useState } from "react"
import { Activity, ChartPie } from "lucide-react"
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart,
  ReferenceDot, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis,
  type TooltipContentProps,
} from "recharts"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Tooltip } from "@/components/ui/tooltip"
import type { Period } from "@/lib/dates"
import { formatCompact, formatDate, formatNumber } from "@/lib/format"
import type { ServiceOverview } from "@/lib/services/overview"

const colors: Record<string, string> = {
  "web-gateway": "#a596ff",
  notifications: "#57d7ba",
  search: "#fc748d",
  "auth-api": "#6faffb",
  "payments-api": "#f4bf71",
  ledger: "#9ac86d",
  "media-resize": "#dd9dde",
  reports: "#8399b6",
}
const otherColors = ["#70d4da", "#e6ad80", "#b8a6d8"]
const axis = { fill: "#9da6bc", fontSize: 12 }

function colorFor(service: string) {
  const hash = [...service].reduce((value, letter) => value + letter.charCodeAt(0), 0)
  return colors[service] ?? otherColors[hash % otherColors.length]
}

type ChartTooltipProps = Pick<TooltipContentProps<number, string>, "active" | "payload" | "label"> & {
  totalRequests?: number
  day?: string
}

function ChartTooltip({ active, payload, label, totalRequests, day }: ChartTooltipProps) {
  if (!active || !payload.length) return null
  const values = payload.filter(({ value }) => typeof value === "number")
    .sort((a, b) => Number(b.value) - Number(a.value))
  if (!values.length) return null
  const date = day ?? (typeof label === "string" ? label : undefined)
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-heading">
        <strong>{totalRequests !== undefined ? "Request share" : date ? formatDate(date, true) : "Errors by service"}</strong>
        {totalRequests === undefined && <span>Errors</span>}
      </div>
      <ul>
        {values.map(({ name, value }) => {
          const service = String(day ? label : name)
          const count = Number(value)
          return (
            <li key={service}>
              <span className="legend-dot" style={{ backgroundColor: colorFor(service) }} />
              <span>{service}</span>
              <strong>{formatNumber(count)}{totalRequests ? ` · ${(count / totalRequests * 100).toFixed(1)}%` : ""}</strong>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function ServiceCharts({ overview, period }: { overview: ServiceOverview; period: Period }) {
  const { dailyErrors, requestsByService, services, peak, totalErrors, totalRequests } = overview
  const [hidden, setHidden] = useState<string[]>([])
  const active = services.filter((service) => !hidden.includes(service))
  const day = period === "day" ? dailyErrors[0] : undefined
  const dailyBars = day ? Object.entries(day.errors)
    .filter(([service]) => active.includes(service))
    .map(([service, errors]) => ({ service, errors, fill: colorFor(service) }))
    .sort((a, b) => b.errors - a.errors || a.service.localeCompare(b.service)) : []
  const lastDateIndex = dailyErrors.length - 1
  const tickStep = Math.max(1, Math.ceil(lastDateIndex / 5))
  const tickDates = dailyErrors
    .filter((_, index) => index === 0 || index === lastDateIndex || (index % tickStep === 0 && index <= lastDateIndex - tickStep / 2))
    .map(({ date }) => date)
  const plotKey = `${period}:${dailyErrors[0]?.date}:${dailyErrors.at(-1)?.date}`
  const traffic = useMemo(() => requestsByService.map((row) => ({ ...row, fill: colorFor(row.service) })), [requestsByService])

  function toggleService(service: string) {
    setHidden((current) => current.includes(service) ? current.filter((name) => name !== service) : [...current, service])
  }

  return (
    <section className="chart-grid" aria-label="Service performance charts">
      <Card className="chart-card">
        <CardHeader className="chart-header">
          <div className="chart-heading">
            <span className="section-icon error-icon"><Activity size={18} aria-hidden="true" /></span>
            <div><h2>{period === "day" ? "Errors by service" : "Error trends"}</h2><p>{period === "day" ? "Error counts for the selected day" : "Daily errors by service in the selected period"}</p></div>
          </div>
          <div className="chart-total"><strong>{formatNumber(totalErrors)}</strong><span>Total errors</span></div>
        </CardHeader>
        <CardContent>
          <div className="line-plot" role="group" aria-label={day ? "Bar chart of errors by service for the selected day" : "Line chart of daily errors by service"}>
            {active.length ? (
              <ResponsiveContainer key={plotKey} width="100%" height="100%" minWidth={0} className="chart-reveal">
                {day ? (
                  <BarChart data={dailyBars} layout="vertical" margin={{ left: 0, right: 17, top: 5, bottom: 0 }}>
                    <CartesianGrid horizontal={false} stroke="#2a3247" strokeDasharray="4 5" />
                    <XAxis type="number" tickFormatter={formatCompact} tick={axis} tickLine={false} axisLine={false} tickCount={5} allowDecimals={false} />
                    <YAxis type="category" dataKey="service" width={100} interval={0} tick={axis} tickLine={false} axisLine={false} />
                    <RechartsTooltip content={(props) => <ChartTooltip {...props} day={day.date} />} cursor={{ fill: "#252f46" }} offset={12} animationDuration={180} />
                    <Bar dataKey="errors" name="Errors" maxBarSize={16} radius={[0, 4, 4, 0]} animationDuration={640} animationEasing="ease-out" isAnimationActive="auto" />
                  </BarChart>
                ) : (
                  <LineChart data={dailyErrors} margin={{ left: 1, right: 17, top: 8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#2a3247" strokeDasharray="4 5" />
                    <XAxis dataKey="date" ticks={tickDates} interval="preserveStartEnd" tickFormatter={(date) => formatDate(date)} tick={axis} tickLine={false} axisLine={false} tickMargin={12} />
                    <YAxis width={37} tickFormatter={formatCompact} tick={axis} tickLine={false} axisLine={false} tickCount={5} allowDecimals={false} />
                    <RechartsTooltip content={ChartTooltip} cursor={{ stroke: "#657089", strokeDasharray: "4 4" }} offset={12} animationDuration={180} />
                    {active.map((service) => (
                      <Line
                        key={service}
                        dataKey={(point: ServiceOverview["dailyErrors"][number]) => point.errors[service] ?? null}
                        name={service}
                        stroke={colorFor(service)}
                        strokeWidth={service === peak?.service ? 2.75 : 1.65}
                        dot={false}
                        activeDot={{ r: 4, strokeWidth: 0 }}
                        animationDuration={640}
                        animationEasing="ease-out"
                        isAnimationActive="auto"
                      />
                    ))}
                    {peak && active.includes(peak.service) && (
                      <ReferenceDot x={peak.date} y={peak.errors} fill={colorFor(peak.service)} stroke="#151b2b" strokeWidth={2} r={5} />
                    )}
                  </LineChart>
                )}
              </ResponsiveContainer>
            ) : <p className="chart-empty">{services.length ? "Select a service to show its errors." : "No error observations for this period."}</p>}
          </div>
          <div className="line-legend" aria-label="Show or hide services">
            {services.map((service) => (
              <button key={service} type="button" aria-pressed={!hidden.includes(service)} onClick={() => toggleService(service)}>
                <span className="legend-line" style={{ backgroundColor: colorFor(service) }} />{service}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="chart-card">
        <CardHeader className="chart-header">
          <div className="chart-heading">
            <span className="section-icon traffic-icon"><ChartPie size={18} aria-hidden="true" /></span>
            <div><h2>Request distribution</h2><p>Share of total requests by service</p></div>
          </div>
        </CardHeader>
        <CardContent className="traffic-content">
          {totalRequests > 0 ? (
            <>
              <div className="donut" role="group" aria-label={`${formatNumber(totalRequests)} total requests, distributed by service`}>
                <ResponsiveContainer key={plotKey} width="100%" height="100%" minWidth={0} className="chart-reveal">
                  <PieChart>
                    <Pie data={traffic} dataKey="requests" nameKey="service" innerRadius="69%" outerRadius="96%" paddingAngle={2} stroke="none" animationBegin={0} animationDuration={680} animationEasing="ease-out" isAnimationActive="auto" />
                    <RechartsTooltip content={(props) => <ChartTooltip {...props} totalRequests={totalRequests} />} animationDuration={180} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-label" aria-hidden="true"><strong>{formatCompact(totalRequests)}</strong><span>Requests</span></div>
              </div>
              <ul className="traffic-legend">
                {traffic.map(({ service, requests, fill }) => (
                  <Tooltip key={service} content={`${formatNumber(requests)} requests`}>
                    <li tabIndex={0} aria-label={`${service}, ${formatNumber(requests)} requests, ${(requests / totalRequests * 100).toFixed(1)} percent`}>
                      <span className="legend-dot" style={{ backgroundColor: fill }} />
                      <span>{service}</span>
                      <strong>{(requests / totalRequests * 100).toFixed(1)}%</strong>
                    </li>
                  </Tooltip>
                ))}
              </ul>
            </>
          ) : <p className="chart-empty traffic-empty">No requests for this period.</p>}
        </CardContent>
      </Card>
    </section>
  )
}
