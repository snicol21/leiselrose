import type { Metadata } from 'next'
import Link from 'next/link'
import { Fragment } from 'react'
import { AboutPortrait } from '@/components/AboutPortrait'
import { RoseVineDivider } from '@/components/RoseVineDivider'
import { PageHeading } from '@/components/SectionHeading'
import {
  ABOUT_CLOSING_AFTER,
  ABOUT_CLOSING_BEFORE,
  ABOUT_CLOSING_HREF,
  ABOUT_CLOSING_LINK,
  ABOUT_EYEBROW,
  ABOUT_PAGE_DESCRIPTION,
  ABOUT_PAGE_TITLE,
  ABOUT_PORTRAIT_SRC,
  ABOUT_SECTIONS,
} from '@/lib/about-copy'
import { SITE_NAME } from '@/lib/site'
import './about.css'

export const metadata: Metadata = {
  title: { absolute: ABOUT_PAGE_TITLE },
  description: ABOUT_PAGE_DESCRIPTION,
  openGraph: {
    title: ABOUT_PAGE_TITLE,
    description: ABOUT_PAGE_DESCRIPTION,
    url: '/about',
    type: 'website',
    siteName: SITE_NAME,
  },
  twitter: {
    card: 'summary_large_image',
    title: ABOUT_PAGE_TITLE,
    description: ABOUT_PAGE_DESCRIPTION,
  },
}

export default function AboutPage() {
  return (
    <article className="about-page">
      <link rel="preload" as="image" href={ABOUT_PORTRAIT_SRC} />
      <link rel="preload" as="video" href="/about/leisel-portrait-draw.mp4" type="video/mp4" />
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){var d=document.documentElement;d.setAttribute('data-about-portrait-play','1');window.setTimeout(function(){if(!document.querySelector('.about-hero-video')){d.removeAttribute('data-about-portrait-play')}},4000)}}catch(e){}",
        }}
      />
      <AboutPortrait />
      <div className="about-copy">
        {ABOUT_SECTIONS.map((section, index) =>
          index === 0 ? (
            <Fragment key={section.heading}>
              <PageHeading
                kicker={ABOUT_EYEBROW}
                kickerClassName="kicker about-eyebrow"
                title={section.heading}
                titleClassName=""
              />
              <p className="about-body">{section.body}</p>
            </Fragment>
          ) : (
            <section className="about-section" key={section.heading}>
              <h2>{section.heading}</h2>
              <RoseVineDivider />
              <p className="about-body">{section.body}</p>
            </section>
          ),
        )}
        <p className="about-closing">
          {ABOUT_CLOSING_BEFORE}
          <Link href={ABOUT_CLOSING_HREF}>{ABOUT_CLOSING_LINK}</Link>
          {ABOUT_CLOSING_AFTER}
        </p>
      </div>
    </article>
  )
}
