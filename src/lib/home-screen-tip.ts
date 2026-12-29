export const HOME_SCREEN_TIP_TITLE = 'Add Leisel Rose to your Home Screen'
export const HOME_SCREEN_TIP_BODY = 'Tap Share, then Add to Home Screen.'

export type HomeScreenTipEnvironment = {
  userAgent: string
  platform: string
  maxTouchPoints: number
  standalone: boolean
  displayModeStandalone: boolean
  pwaStandaloneAttr: boolean
}

function isIosOrIpadosDevice(env: Pick<HomeScreenTipEnvironment, 'userAgent' | 'platform' | 'maxTouchPoints'>): boolean {
  if (/iPhone|iPad|iPod/i.test(env.userAgent)) return true
  return env.platform === 'MacIntel' && env.maxTouchPoints > 1
}

function isIosSafariBrowser(userAgent: string): boolean {
  if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\//i.test(userAgent)) return false
  return /Safari/i.test(userAgent)
}

function isStandaloneDisplay(env: Pick<HomeScreenTipEnvironment, 'standalone' | 'displayModeStandalone' | 'pwaStandaloneAttr'>): boolean {
  return env.standalone || env.displayModeStandalone || env.pwaStandaloneAttr
}

export function shouldShowHomeScreenTip(env: HomeScreenTipEnvironment): boolean {
  if (isStandaloneDisplay(env)) return false
  if (!isIosOrIpadosDevice(env)) return false
  return isIosSafariBrowser(env.userAgent)
}

export function readHomeScreenTipEnvironment(win: Window = window): HomeScreenTipEnvironment {
  const nav = win.navigator as Navigator & { standalone?: boolean }
  return {
    userAgent: nav.userAgent || '',
    platform: nav.platform || '',
    maxTouchPoints: nav.maxTouchPoints || 0,
    standalone: nav.standalone === true,
    displayModeStandalone: win.matchMedia('(display-mode: standalone)').matches,
    pwaStandaloneAttr: win.document.documentElement.getAttribute('data-pwa-standalone') === 'true',
  }
}
