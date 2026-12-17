import { VisitorSkeleton } from "@/components/analytics/visitor-skeleton";

export default function VisitorsLoading() {
  return <section className="visitor-section" aria-label="Visitors">
    <div className="visitor-heading">
      <div className="section-title"><p className="eyebrow"><span />Portfolio analytics</p><h1>Visitors</h1></div>
      <div className="visitor-export" aria-hidden="true">
        <span className="visit-bar" />
        <div className="visitor-export-buttons"><i className="visit-block" /><i className="visit-block" /></div>
      </div>
    </div>
    <div className="visitor-filter-bar" aria-hidden="true">
      <div className="visitor-select-filters traffic-filter"><i className="visit-block" /></div>
      <div className="visit-filter-lines"><i className="visit-bar" /><i className="visit-bar" /></div>
    </div>
    <VisitorSkeleton />
  </section>;
}
