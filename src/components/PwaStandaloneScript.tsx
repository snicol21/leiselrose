'use client'

import { useServerInsertedHTML } from 'next/navigation'

const PWA_STANDALONE_SCRIPT =
  "try{var standalone=window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;if(standalone){document.documentElement.setAttribute('data-pwa-standalone','true')}}catch(e){}"

export function PwaStandaloneScript() {
  useServerInsertedHTML(() => (
    <script id="lr-pwa-standalone" dangerouslySetInnerHTML={{ __html: PWA_STANDALONE_SCRIPT }} />
  ))
  return null
}
