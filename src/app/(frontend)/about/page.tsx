import type { Metadata } from 'next'
import Link from 'next/link'
import { AboutInviteNote } from '@/components/AboutInviteNote'
import { AboutPortrait } from '@/components/AboutPortrait'
import { RoseVineDivider } from '@/components/RoseVineDivider'
import { PageHeading } from '@/components/SectionHeading'
import {
  ABOUT_EYEBROW,
  ABOUT_FAVORITE_STYLES,
  ABOUT_INTRO,
  ABOUT_LOOKBOOK_CTA,
  ABOUT_PAGE_DESCRIPTION,
  ABOUT_PAGE_TITLE,
  ABOUT_PORTRAIT_SRC,
  ABOUT_STORY_PLACEHOLDER,
  ABOUT_STYLES_HEADING,
  ABOUT_SUBTITLE,
  ABOUT_TITLE,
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
        <PageHeading kicker={ABOUT_EYEBROW} kickerClassName="kicker about-eyebrow" title={ABOUT_TITLE} titleClassName="" />
        <p className="about-script">{ABOUT_SUBTITLE}</p>
        <p className="about-intro">{ABOUT_INTRO}</p>
        <p className="about-story">{ABOUT_STORY_PLACEHOLDER}</p>
        <h2>{ABOUT_STYLES_HEADING}</h2>
        <RoseVineDivider />
        <ul className="about-styles">
          {ABOUT_FAVORITE_STYLES.map((style) => (
            <li key={style}>{style}</li>
          ))}
        </ul>
        <div className="about-actions">
          <Link className="btn btn-primary" href="/lookbook">
            {ABOUT_LOOKBOOK_CTA}
          </Link>
          <AboutInviteNote />
        </div>
      </div>
    </article>
  )
}
