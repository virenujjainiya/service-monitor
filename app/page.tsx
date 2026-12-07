import { Activity, CalendarDays, Layers3, MapPin } from "lucide-react"
import { ServiceReview } from "@/components/dashboard/service-review"
import { ServiceTable } from "@/components/dashboard/service-table"
import { formatDateRange } from "@/lib/format"
import { getDashboardData } from "@/lib/services/service"

export default function Page() {
  const { records, from, to, services, regions } = getDashboardData()
  const bounds = { from, to }

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="shell site-header-inner">
          <a className="brand" href="#main">
            <span className="brand-mark"><Activity size={19} aria-hidden="true" /></span>
            <span>Service Monitor</span>
          </a>
          <nav aria-label="Dashboard sections" className="site-nav">
            <a href="#main"><span className="nav-dot" />Overview</a>
            <a href="#records">Usage records</a>
          </nav>
          <div className="snapshot">
            <span aria-hidden="true" />Dataset snapshot
          </div>
        </div>
      </header>

      <main id="main" className="shell dashboard" tabIndex={-1}>
        <div className="dashboard-intro">
          <div>
            <h1>Service usage</h1>
            <p>Monitor service errors, request volume, and regional usage.</p>
          </div>
          <div className="overview-meta">
            <span><CalendarDays size={16} aria-hidden="true" />{from && to ? formatDateRange(from, to) : "No observations"}</span>
            <div className="overview-counts">
              <span><Layers3 size={15} aria-hidden="true" />{services.length} services</span>
              <span><MapPin size={15} aria-hidden="true" />{regions.length} regions</span>
            </div>
          </div>
        </div>

        {to && <ServiceReview records={records} bounds={bounds} />}
        <ServiceTable services={services} regions={regions} bounds={bounds} />
      </main>
    </>
  )
}
