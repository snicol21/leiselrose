export const PWA_SPLASH_SESSION_KEY = 'lr_pwa_splash_seen'
export const PWA_SPLASH_HOLD_MS = 900
export const PWA_SPLASH_FADE_MS = 380
export const PWA_SPLASH_DISMISS_MS = 420
export const PWA_SPLASH_WORDMARK_WIDTH_RATIO = 0.62
export const PWA_SPLASH_WORDMARK_HEIGHT_RATIO = 0.22

export const PWA_SPLASH_CRITICAL_CSS = [
  '.pwa-splash{display:none;position:fixed;top:0;left:0;width:100vw;height:100vh;height:100lvh;min-height:100vh;min-height:100lvh;z-index:9999;align-items:center;justify-content:center;background:#0B0A0C;opacity:1;pointer-events:auto}',
  'html[data-pwa-splash="hold"] .pwa-splash,html[data-pwa-splash="fade"] .pwa-splash{display:flex}',
  'html[data-pwa-splash="fade"] .pwa-splash{opacity:0;pointer-events:none;transition:opacity 380ms cubic-bezier(0.22, 1, 0.36, 1)}',
  '.pwa-splash-mark{display:block;width:min(62vw, calc(22vh * 825 / 320));width:min(62vw, calc(22lvh * 825 / 320));height:auto;max-width:none;aspect-ratio:825 / 320;object-fit:contain;object-position:center}',
  '@media (prefers-reduced-motion: reduce){html[data-pwa-splash] .pwa-splash{display:none !important}}',
].join('')

export const PWA_SPLASH_SCRIPT =
  "try{var standalone=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(standalone&&!sessionStorage.getItem('lr_pwa_splash_seen')&&!reduce){sessionStorage.setItem('lr_pwa_splash_seen','1');document.documentElement.dataset.pwaSplash='hold';window.setTimeout(function(){document.documentElement.dataset.pwaSplash='fade';window.setTimeout(function(){delete document.documentElement.dataset.pwaSplash},420)},900)}}catch(e){}"
