"use client"

import { useState } from "react"
import { RotateCw } from "lucide-react"
import { Tooltip } from "@/components/ui/tooltip"
import { formatCost, formatNumber } from "@/lib/format"
import { degradationMetrics, type ServiceAlert } from "@/lib/services/attention"
import { dataNotes } from "@/lib/services/contracts"
import type { ServiceSummary } from "@/lib/services/overview"

function formatSignalValue(metric: ServiceAlert["primary"]["metric"], value: number) {
  if (metric === "latency") return `${value.toLocaleString("en-US", { maximumFractionDigits: 1 })} ms`
  return metric === "cost" ? formatCost(value) : `${value.toFixed(2)}%`
}

export function AttentionCard({ summary, alert, showAll }: { summary: ServiceSummary; alert: ServiceAlert; showAll: boolean }) {
  const [flipped, setFlipped] = useState(false)
  const { service, errors, requests, latency, cost, issues, observations, missingLatencies } = summary
  const { region } = alert
  const readings = alert.signals.map(({ metric, value, baseline, growth }) => ({
    metric,
    label: degradationMetrics[metric].label,
    recent: formatSignalValue(metric, value),
    baseline: formatSignalValue(metric, baseline),
    increase: `+${growth.toFixed(1)}% increase`,
  }))
  const primary = readings[0]
  const errorRate = requests ? `${(errors / requests * 100).toFixed(2)}%` : "—"
  const costPerThousand = requests ? formatCost(cost / requests * 1000) : "—"
  const latencyLabel = latency
    ? `${formatNumber(latency.min)}${latency.min !== latency.max ? `–${formatNumber(latency.max)}` : ""} ms`
    : "Unavailable"
  const details = [
    ["Requests", formatNumber(requests)],
    ["Errors", formatNumber(errors)],
    ["Error rate", errorRate],
    [observations === 1 ? "p95 latency" : "Observed p95 range", latencyLabel],
    ["Total cost", formatCost(cost)],
    ["Cost / 1K requests", costPerThousand],
  ]
  const notes = issues.map((issue) => issue === "missing-latency"
    ? `p95 latency missing in ${missingLatencies} ${missingLatencies === 1 ? "observation" : "observations"}`
    : dataNotes[issue])
  const observationsLabel = `${formatNumber(observations)} ${observations === 1 ? "observation" : "observations"}`
  const signalDescription = readings.map(({ label, recent, baseline, increase }) => `${label}, ${recent} recent, ${baseline} baseline, ${increase}`).join(". ")
  const signals = (
    <span className="attention-signals">
      {readings.map(({ metric, label, recent, baseline, increase }) => (
        <span className="attention-signal" key={metric}>
          <span className="attention-signal-heading">
            <strong>{label}</strong>
            <span className="attention-increase">{increase}</span>
          </span>
          <span className="attention-baseline">{recent} recent · {baseline} baseline</span>
        </span>
      ))}
    </span>
  )

  const card = (
    <button
      type="button"
      className="attention-card"
      aria-expanded={flipped}
      aria-label={`${service}, ${region}. ${signalDescription}. ${flipped ? `Selected period: ${details.map(([key, value]) => `${key} ${value}`).join(", ")}. Hide details` : "Show details"}`}
      data-flipped={flipped}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setFlipped(true) }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") setFlipped(false) }}
      onClick={() => setFlipped((value) => !value)}
      onBlur={() => setFlipped(false)}
      onKeyDown={(event) => { if (event.key === "Escape") setFlipped(false) }}
    >
      <span className="attention-card-inner" aria-hidden="true">
        <span className="attention-face attention-front">
          <span className="attention-topline">
            <span className="record-alert"><span className="pulse-dot" />{service}</span>
            <RotateCw size={14} className="flip-icon" />
          </span>
          {showAll ? (
            <>
              <span className="attention-reason">Degradation signals</span>
              {signals}
            </>
          ) : (
            <>
              <span className="attention-reason">{primary.label}</span>
              <span className="attention-value">{primary.recent}</span>
              <span className="attention-baseline">
                {primary.baseline} baseline · <span className="attention-increase">{primary.increase}</span>
              </span>
            </>
          )}
          <span className="attention-footer">
            <span>{region}</span>
            {!showAll && <span>{degradationMetrics[primary.metric].category}</span>}
          </span>
        </span>
        <span className="attention-face attention-back">
          <span className="attention-topline">
            <span className="record-alert">{service}</span>
            <RotateCw size={14} className="flip-icon" />
          </span>
          {signals}
          <span className="attention-baseline">Selected period</span>
          <span className="attention-details">
            {details.map(([key, value]) => <span key={key}><span>{key}</span><strong>{value}</strong></span>)}
          </span>
          <span className="attention-footer"><span>{region}</span><span>{observationsLabel}</span></span>
        </span>
      </span>
    </button>
  )

  return notes.length ? <Tooltip content={<ul className="tooltip-notes">{notes.map((note) => <li key={note}>{note}</li>)}</ul>}>{card}</Tooltip> : card
}
