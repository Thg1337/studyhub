import React, { useEffect, useRef } from 'react'

// The browser composites the live page. WebGL only refracts this small
// lighting layer, so scrolling never requires a raster copy of study content.
function paintLight(canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  const light = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
  for (const [offset, color] of [
    [0, '#b9d8f2'],
    [0.12, '#141923'],
    [0.28, '#020308'],
    [0.44, '#3a3430'],
    [0.57, '#0e0f14'],
    [0.78, '#030407'],
    [0.94, '#21242b'],
    [1, '#def7ff'],
  ])
    light.addColorStop(offset, color)
  ctx.fillStyle = light
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const rim = ctx.createLinearGradient(0, 0, 0, canvas.height)
  rim.addColorStop(0, '#ffffffd0')
  rim.addColorStop(0.12, '#dcecff18')
  rim.addColorStop(0.42, '#00000022')
  rim.addColorStop(0.85, '#07071600')
  rim.addColorStop(1, '#cedfffaa')
  ctx.fillStyle = rim
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  return true
}

export default function DockGlass() {
  const root = useRef(null)
  const light = useRef(null)
  const panel = useRef(null)

  useEffect(() => {
    let disposed = false
    let instance
    const surface = panel.current
    const preference = window.matchMedia?.(
      '(prefers-reduced-transparency: reduce)',
    )
    async function mount() {
      if (preference?.matches || !window.WebGLRenderingContext) return
      await document.fonts?.ready
      if (disposed) return
      const { LiquidGlass } = await import('@ybouane/liquidglass')
      if (disposed || !paintLight(light.current)) return
      instance = await LiquidGlass.init({
        root: root.current,
        glassElements: [surface],
        defaults: {
          cornerRadius: 25,
          zRadius: 21,
          refraction: 0.94,
          edgeHighlight: 0.48,
          specular: 0.68,
          fresnel: 1.3,
          chromAberration: 0.048,
          shadowOpacity: 0,
        },
      })
      if (disposed) instance.destroy()
      else surface.classList.add('is-ready')
    }
    // Keep the CSS surface in browsers with unavailable or blocked WebGL.
    mount().catch(() => surface.classList.remove('is-ready'))
    return () => {
      disposed = true
      instance?.destroy()
    }
  }, [])

  return (
    <span className="dock-optics" aria-hidden="true" ref={root}>
      <canvas ref={light} width="960" height="100" />
      <span ref={panel} className="dock-lens" />
    </span>
  )
}
