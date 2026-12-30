const CRITICAL_LAUNCH_CSS = `html,body{background:#0B0A0C!important;background-color:#0B0A0C!important;color-scheme:dark;margin:0;min-height:100%;min-height:100lvh;min-height:-webkit-fill-available}
.app-launch-loader-boot{position:fixed;top:0;right:0;bottom:0;left:0;z-index:80;display:none;width:100%;height:100%;height:100lvh;min-height:100%;min-height:100lvh;min-height:-webkit-fill-available;background:#0B0A0C;opacity:1;place-items:center;padding:0;transition:opacity 300ms ease;pointer-events:none}
@media (display-mode:standalone){html:not([data-app-launch-skip]) .app-launch-loader-boot{display:grid}}
html[data-app-launch] .app-launch-loader-boot,html[data-pwa-standalone="true"]:not([data-app-launch-skip]) .app-launch-loader-boot{display:grid}
html[data-app-launch-skip] .app-launch-loader-boot,html[data-app-launch="done"] .app-launch-loader-boot{display:none!important}
html[data-app-launch="fade"] .app-launch-loader-boot{opacity:0}
.launch-bloom{position:relative;width:72px;height:84px}
.launch-bloom svg{width:72px;height:84px;overflow:visible}
.launch-bloom path{fill:none;stroke:#F4B2A1;stroke-linecap:round;stroke-linejoin:round}
.launch-bud-l,.launch-bud-r,.launch-open-rose{transform-box:fill-box;transform-origin:center}
.launch-open-rose{opacity:0;transform:scale(.55)}
.launch-open-rose-path{stroke-dasharray:1;stroke-dashoffset:1}
.launch-stem-glow{stroke:#fff;stroke-dasharray:4 21.02;stroke-dashoffset:25.02;opacity:0}
.launch-petal{stroke:#F4B2A1;stroke-width:1.2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.launch-petal-wrap{position:absolute;left:44.4px;top:28.8px;width:14.4px;height:12px;opacity:0;visibility:hidden;transform-origin:4.8px 6px}
.launch-petal-wrap svg{width:14.4px;height:12px;overflow:visible}`

const CRITICAL_LAUNCH_SCRIPT = `try{var standalone=window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;var seen=sessionStorage.getItem('lr-app-launch')==='1';var root=document.documentElement;if(standalone){root.setAttribute('data-pwa-standalone','true')}if(standalone&&!seen){window.__lrLaunchStarted=Date.now();root.setAttribute('data-app-launch','1');var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;var ease=function(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2};var clamp=function(t){return t<0?0:t>1?1:t};var tick=function(){if(root.getAttribute('data-app-launch')==='done')return;var t=Date.now()-(window.__lrLaunchStarted||Date.now());var glow=document.querySelector('.launch-stem-glow');var budL=document.querySelector('.launch-bud-l');var budR=document.querySelector('.launch-bud-r');var budIn=document.querySelectorAll('.launch-bud-in');var rose=document.querySelector('.launch-open-rose');var rosePath=document.querySelector('.launch-open-rose-path');var petal=document.querySelector('.launch-petal-wrap');if(!glow||!rose||!rosePath){requestAnimationFrame(tick);return}if(reduced){var rf=clamp((t-300)/300);glow.style.opacity='0';for(var i=0;i<budIn.length;i++){budIn[i].style.opacity=String(1-rf)}if(budL)budL.style.opacity=String(1-rf);if(budR)budR.style.opacity=String(1-rf);rose.style.opacity=String(rf);rosePath.style.strokeDashoffset=String(1-rf);rose.style.transform='scale('+(0.55+0.45*rf)+')';if(petal){petal.style.opacity='0';petal.style.visibility='hidden'}requestAnimationFrame(tick);return}var g=clamp((t-300)/750);var glowOp=g<=0||g>=1?0:g<0.12?g/0.12:g>0.88?(1-g)/0.12:1;glow.style.opacity=String(glowOp);glow.style.strokeDashoffset=String(25.02*(1-ease(g)));var b=ease(clamp((t-1050)/500));if(budL){budL.style.opacity=String(1-b);budL.style.transform='rotate('+(-40*b)+'deg)'}if(budR){budR.style.opacity=String(1-b);budR.style.transform='rotate('+(40*b)+'deg)'}for(var j=0;j<budIn.length;j++){budIn[j].style.opacity=String(1-b)}rose.style.opacity=String(b);rosePath.style.strokeDashoffset=String(1-b);rose.style.transform='scale('+(0.55+0.45*b)+') rotate('+(-18*(1-b))+'deg)';if(petal){var p=clamp((t-1700)/800);if(t<1700){petal.style.opacity='0';petal.style.visibility='hidden'}else{petal.style.visibility='visible';var fall=ease(p);petal.style.opacity=String(p<0.12?p/0.12:p>0.75?(1-p)/0.25:1);petal.style.transform='translate('+(6*Math.sin(fall*Math.PI))+ 'px,'+(84*fall)+'px) rotate('+(260*fall)+'deg)'}}requestAnimationFrame(tick)};var startTick=function(){if(document.querySelector('.launch-open-rose'))tick();else document.addEventListener('DOMContentLoaded',tick)};startTick()}else{root.setAttribute('data-app-launch-skip','1')}}catch(e){}`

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
