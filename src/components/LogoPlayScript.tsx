'use client'

import { useServerInsertedHTML } from 'next/navigation'

const LOGO_PLAY_SCRIPT =
  "try{if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&sessionStorage.getItem('lr-logo-calligraphy')!=='1'){document.documentElement.setAttribute('data-logo-play','1')}}catch(e){}"

export function LogoPlayScript() {
  useServerInsertedHTML(() => (
    <script id="lr-logo-play" dangerouslySetInnerHTML={{ __html: LOGO_PLAY_SCRIPT }} />
  ))
  return null
}
