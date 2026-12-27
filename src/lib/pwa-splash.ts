export const PWA_SPLASH_SESSION_KEY = 'lr_pwa_splash_seen'
export const PWA_SPLASH_HOLD_MS = 900
export const PWA_SPLASH_FADE_MS = 380
export const PWA_SPLASH_DISMISS_MS = 420
export const PWA_SPLASH_WORDMARK_WIDTH_RATIO = 0.62
export const PWA_SPLASH_WORDMARK_HEIGHT_RATIO = 0.22

export const PWA_SPLASH_SCRIPT =
  "try{var standalone=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(standalone&&!sessionStorage.getItem('lr_pwa_splash_seen')&&!reduce){sessionStorage.setItem('lr_pwa_splash_seen','1');document.documentElement.dataset.pwaSplash='hold';window.setTimeout(function(){document.documentElement.dataset.pwaSplash='fade';window.setTimeout(function(){delete document.documentElement.dataset.pwaSplash},420)},900)}}catch(e){}"
