const LOGO_PLAY_SCRIPT =
  "try{if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&sessionStorage.getItem('lr-logo-calligraphy')!=='1'){var d=document.documentElement;d.setAttribute('data-logo-play','1');window.__lrLogoFallbackTimer=window.setTimeout(function(){if(d.getAttribute('data-logo-script')!=='1'){d.setAttribute('data-logo-fallback','1')}},10000)}}catch(e){}"

export function LogoPlayScript() {
  return <script id="lr-logo-play" dangerouslySetInnerHTML={{ __html: LOGO_PLAY_SCRIPT }} />
}
