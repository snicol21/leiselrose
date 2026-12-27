import './back-breadcrumb.css'

export function BackBreadcrumbBarSkeleton() {
  return (
    <div className="back-breadcrumb-bar" aria-hidden="true">
      <span className="back-breadcrumb-back">Back</span>
      <span className="back-breadcrumb-trail">
        <span className="back-breadcrumb-current">Loading</span>
      </span>
    </div>
  )
}
