import { isCalendarDate, isServiceField, type ServiceQuery } from "./contracts"
import { listServices } from "./service"

class InvalidServiceQuery extends Error {}

function integerParameter(params: URLSearchParams, name: string, fallback: number, max: number) {
  const raw = params.get(name)
  if (raw === null) return fallback
  const value = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new InvalidServiceQuery(`${name} must be an integer between 1 and ${max}.`)
  }
  return value
}

function dateParameter(params: URLSearchParams, name: string) {
  const value = params.get(name)
  if (value === null) return ""
  if (!isCalendarDate(value)) throw new InvalidServiceQuery(`${name} must be a valid YYYY-MM-DD date.`)
  return value
}

function parseQuery(params: URLSearchParams): ServiceQuery {
  const date = dateParameter(params, "date")
  const from = dateParameter(params, "from")
  const to = dateParameter(params, "to")
  if (date && (from || to)) throw new InvalidServiceQuery("Pass date or a from/to range.")
  if (from && to && from > to) throw new InvalidServiceQuery("from must be on or before to.")

  const sortBy = params.get("sortBy") ?? "errors"
  const sortOrder = params.get("sortOrder") ?? "desc"
  if (!isServiceField(sortBy)) throw new InvalidServiceQuery("sortBy must be a service data field.")
  if (sortOrder !== "asc" && sortOrder !== "desc") throw new InvalidServiceQuery("sortOrder must be asc or desc.")

  return {
    page: integerParameter(params, "page", 1, Math.floor(Number.MAX_SAFE_INTEGER / 100)),
    pageSize: integerParameter(params, "pageSize", 25, 100),
    service: params.get("service")?.trim().toLowerCase() ?? "",
    region: params.get("region")?.trim().toLowerCase() ?? "",
    from: date || from,
    to: date || to,
    sortBy,
    sortOrder,
  }
}

export function getServices(request: Request) {
  let query: ServiceQuery
  try {
    query = parseQuery(new URL(request.url).searchParams)
  } catch (error) {
    if (!(error instanceof InvalidServiceQuery)) throw error
    return Response.json({ error: error.message }, { status: 400 })
  }

  return Response.json(listServices(query))
}
