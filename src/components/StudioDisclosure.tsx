import { disclosureClassName } from '@/lib/surface-transition'

export function StudioDisclosure({
  open,
  children,
  className = '',
}: {
  open: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={disclosureClassName(open, className)} aria-hidden={!open} inert={!open}>
      <div className="surface-expand-inner studio-disclosure-inner">
        <div className="studio-disclosure-body">{children}</div>
      </div>
    </div>
  )
}
