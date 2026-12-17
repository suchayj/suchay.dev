export function VisitorSkeleton({ rows = 4 }: { rows?: number }) {
  return <div role="status" aria-label="Loading visitor sessions" className="visitor-skeleton">
    <div className="visitor-metrics intelligence-metrics" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => <div key={index}>
        <i className="visit-bar" /><i className="visit-block" />
      </div>)}
    </div>
    <div className="visit-notes" aria-hidden="true"><i className="visit-bar" /><i className="visit-bar" /></div>
    <div className="session-list" aria-busy="true" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => <div className="session-row" key={index}>
        <div className="session-time"><i className="visit-bar" /></div>
        <div className="session-identity"><i className="visit-bar" /><i className="visit-bar" /></div>
        <div className="session-context"><i className="visit-bar" /><i className="visit-bar" /><i className="visit-bar" /></div>
        <div className="session-path"><i className="visit-bar" /></div>
        <div className="session-activity"><i className="visit-bar" /><i className="visit-bar" /></div>
        <i className="visit-block session-inspect" />
      </div>)}
    </div>
  </div>;
}
