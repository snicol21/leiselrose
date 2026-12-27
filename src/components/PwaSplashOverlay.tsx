export function PwaSplashOverlay() {
  return (
    <div className="pwa-splash" aria-hidden="true">
      <img
        className="pwa-splash-mark"
        src="/brand/leisel-rose-wordmark.png"
        alt=""
        width={825}
        height={320}
        decoding="sync"
        fetchPriority="high"
        loading="eager"
      />
    </div>
  )
}
