import type { ReactNode } from 'react'
import { RoseVineDivider } from './RoseVineDivider'
import './section-head.css'

export function PageHeading({
  kicker,
  kickerClassName = 'kicker',
  title,
  titleClassName = 'page-title',
  lede,
  vine = true,
  children,
}: {
  kicker?: ReactNode
  kickerClassName?: string
  title: ReactNode
  titleClassName?: string
  lede?: ReactNode
  vine?: boolean
  children?: ReactNode
}) {
  return (
    <header className="page-heading">
      {kicker ? <p className={kickerClassName}>{kicker}</p> : null}
      <h1 className={titleClassName}>{title}</h1>
      {vine ? <RoseVineDivider variant="vine" /> : null}
      {children}
      {lede ? <p className="lede">{lede}</p> : null}
    </header>
  )
}

export function SectionHeading({
  title,
  action,
  vine = true,
}: {
  title: ReactNode
  action?: ReactNode
  vine?: boolean
}) {
  return (
    <div className="section-heading">
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {vine ? <RoseVineDivider /> : null}
    </div>
  )
}

export function VinePlaceholder() {
  return <div className="rose-vine-divider rose-vine-placeholder" aria-hidden="true" />
}
