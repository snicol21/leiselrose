const CRITICAL_LAUNCH_CSS = `html,body{background:#0B0A0C!important;background-color:#0B0A0C!important;color-scheme:dark;margin:0;min-height:100%;min-height:100lvh;min-height:-webkit-fill-available}
.app-launch-loader-boot{position:fixed;top:0;right:0;bottom:0;left:0;z-index:80;display:none;width:100%;height:100%;height:100lvh;min-height:100%;min-height:100lvh;min-height:-webkit-fill-available;background:#0B0A0C;opacity:1;place-items:center;padding:0;transition:opacity 300ms ease;pointer-events:none}
@media (display-mode:standalone){html:not([data-app-launch-skip]) .app-launch-loader-boot{display:grid}}
html[data-app-launch] .app-launch-loader-boot,html[data-pwa-standalone="true"]:not([data-app-launch-skip]) .app-launch-loader-boot{display:grid}
html[data-app-launch-skip] .app-launch-loader-boot,html[data-app-launch="done"] .app-launch-loader-boot{display:none!important}
html[data-app-launch="fade"] .app-launch-loader-boot{opacity:0}
.launch-bloom{position:relative;width:72px;height:84px}
.launch-bloom svg{width:72px;height:84px;overflow:visible}
.launch-bloom path{fill:none;stroke:#F4B2A1;stroke-linecap:round;stroke-linejoin:round}
.launch-bud-l,.launch-bud-r,.launch-open-rose{transform-box:fill-box;transform-origin:0 0}
.launch-open-rose{opacity:0;transform:scale(.55);transform-origin:center}
.launch-stem-glow{stroke:#fff;stroke-dasharray:4 21.02;stroke-dashoffset:25.02;opacity:0;filter:drop-shadow(0 0 3px rgb(255 255 255 / .85))}
.launch-petal{stroke:#F4B2A1;stroke-width:1.2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.launch-petal-wrap{position:absolute;left:44.4px;top:28.8px;width:14.4px;height:12px;opacity:0;visibility:hidden;transform-origin:4.8px 6px}
.launch-petal-wrap svg{width:14.4px;height:12px;overflow:visible}
html[data-app-launch]:not([data-app-launch="done"]) .launch-stem-glow{animation:launch-stem-glow 750ms ease-in-out 300ms forwards}
html[data-app-launch]:not([data-app-launch="done"]) .launch-bloom{animation:launch-peach-flare 700ms ease-in-out 950ms forwards}
html[data-app-launch]:not([data-app-launch="done"]) .launch-bud-l{animation:launch-bud-l-open 700ms ease-in-out 1050ms forwards}
html[data-app-launch]:not([data-app-launch="done"]) .launch-bud-r{animation:launch-bud-r-open 700ms ease-in-out 1050ms forwards}
html[data-app-launch]:not([data-app-launch="done"]) .launch-bud-in{animation:launch-bud-in-open 700ms ease-in-out 1050ms forwards}
html[data-app-launch]:not([data-app-launch="done"]) .launch-open-rose{animation:launch-rose-open 700ms ease-in-out 1050ms forwards}
html[data-app-launch]:not([data-app-launch="done"]) .launch-petal-wrap.is-falling{animation:launch-petal-fall 1000ms ease-in-out forwards}
@keyframes launch-stem-glow{0%{opacity:0;stroke-dashoffset:25.02}12%{opacity:1}88%{opacity:1;stroke-dashoffset:0}100%{opacity:0;stroke-dashoffset:0}}
@keyframes launch-peach-flare{0%,100%{filter:drop-shadow(0 0 0 rgb(244 178 161 / 0))}50%{filter:drop-shadow(0 0 12px rgb(244 178 161 / .7))}}
@keyframes launch-bud-l-open{0%{opacity:1;transform:rotate(0deg)}100%{opacity:0;transform:rotate(-40deg)}}
@keyframes launch-bud-r-open{0%{opacity:1;transform:rotate(0deg)}100%{opacity:0;transform:rotate(40deg)}}
@keyframes launch-bud-in-open{0%{opacity:1}100%{opacity:0}}
@keyframes launch-rose-open{0%{opacity:0;transform:scale(.55)}100%{opacity:1;transform:scale(1)}}
@keyframes launch-petal-fall{0%{opacity:0;visibility:visible;transform:translate(0,0) rotate(0deg)}12%{opacity:1;visibility:visible;transform:translate(2px,6px) rotate(24deg)}35%{opacity:1;visibility:visible;transform:translate(6px,29px) rotate(90deg)}70%{opacity:1;visibility:visible;transform:translate(-5px,60px) rotate(180deg)}75%{opacity:1;visibility:visible;transform:translate(1px,70px) rotate(210deg)}100%{opacity:0;visibility:visible;transform:translate(-1px,84px) rotate(260deg)}}
@media (prefers-reduced-motion:reduce){html[data-app-launch]:not([data-app-launch="done"]) .launch-stem-glow,html[data-app-launch]:not([data-app-launch="done"]) .launch-petal-wrap,html[data-app-launch]:not([data-app-launch="done"]) .launch-bloom{animation:none;filter:none}html[data-app-launch]:not([data-app-launch="done"]) .launch-stem-glow,html[data-app-launch]:not([data-app-launch="done"]) .launch-petal-wrap{opacity:0;visibility:hidden}html[data-app-launch]:not([data-app-launch="done"]) .launch-bud-l,html[data-app-launch]:not([data-app-launch="done"]) .launch-bud-r,html[data-app-launch]:not([data-app-launch="done"]) .launch-bud-in{animation:launch-bud-in-open 300ms ease 300ms forwards;transform:none}html[data-app-launch]:not([data-app-launch="done"]) .launch-open-rose{animation:launch-rose-open 300ms ease 300ms forwards}}`

const CRITICAL_LAUNCH_SCRIPT = `try{var standalone=window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;var seen=sessionStorage.getItem('lr-app-launch')==='1';var root=document.documentElement;if(standalone){root.setAttribute('data-pwa-standalone','true')}if(standalone&&!seen){window.__lrLaunchStarted=Date.now();root.setAttribute('data-app-launch','1');var startPetal=function(){var petal=document.querySelector('.launch-petal-wrap');if(!petal||petal.classList.contains('is-falling'))return;var wait=Math.max(0,1500-(Date.now()-window.__lrLaunchStarted));window.setTimeout(function(){petal.classList.add('is-falling')},wait)};if(document.querySelector('.launch-petal-wrap'))startPetal();else document.addEventListener('DOMContentLoaded',startPetal)}else{root.setAttribute('data-app-launch-skip','1')}}catch(e){}`

export function CriticalLaunchHead() {
  return (
    <>
      <style id="lr-critical-launch" dangerouslySetInnerHTML={{ __html: CRITICAL_LAUNCH_CSS }} />
      <meta name="color-scheme" content="dark" />
      <meta name="theme-color" content="#0B0A0C" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      <script id="lr-app-launch" dangerouslySetInnerHTML={{ __html: CRITICAL_LAUNCH_SCRIPT }} />
    </>
  )
}
