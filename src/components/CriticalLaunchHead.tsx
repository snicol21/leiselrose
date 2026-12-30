const CRITICAL_LAUNCH_CSS = `html,body{background:#0B0A0C!important;background-color:#0B0A0C!important;color-scheme:dark;margin:0;min-height:100%;min-height:100dvh;min-height:-webkit-fill-available}
.app-launch-loader-boot{position:fixed;inset:0;z-index:80;display:none;width:100%;height:100%;height:100dvh;min-height:100vh;min-height:100lvh;min-height:-webkit-fill-available;background:#0B0A0C;opacity:1;place-items:center;padding:0;transition:opacity 300ms ease}
@media (display-mode:standalone){html:not([data-app-launch-skip]) .app-launch-loader-boot{display:grid}}
html[data-app-launch] .app-launch-loader-boot,html[data-pwa-standalone="true"]:not([data-app-launch-skip]) .app-launch-loader-boot{display:grid}
html[data-app-launch-skip] .app-launch-loader-boot,html[data-app-launch="done"] .app-launch-loader-boot{display:none!important}
html[data-app-launch="fade"] .app-launch-loader-boot{opacity:0}
.launch-bloom svg{width:72px;height:84px;overflow:visible}
.launch-bloom path{fill:none;stroke:#F4B2A1;stroke-width:1.45;stroke-linecap:round;stroke-linejoin:round}
.launch-open-rose,.launch-stem-glow,.launch-petal-wrap{opacity:0}
.launch-open-rose{transform:scale(.55);transform-box:view-box;transform-origin:30px 30px}`

const CRITICAL_LAUNCH_SCRIPT = `try{var standalone=window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;var seen=sessionStorage.getItem('lr-app-launch')==='1';var root=document.documentElement;if(standalone){root.setAttribute('data-pwa-standalone','true')}if(standalone&&!seen){window.__lrLaunchStarted=Date.now();root.setAttribute('data-app-launch','1')}else{root.setAttribute('data-app-launch-skip','1')}}catch(e){}`

export function CriticalLaunchHead() {
  return (
    <>
      <style id="lr-critical-launch" dangerouslySetInnerHTML={{ __html: CRITICAL_LAUNCH_CSS }} />
      <meta name="color-scheme" content="dark" />
      <meta name="theme-color" content="#0B0A0C" />
      <script id="lr-app-launch" dangerouslySetInnerHTML={{ __html: CRITICAL_LAUNCH_SCRIPT }} />
    </>
  )
}
