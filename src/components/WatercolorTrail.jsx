import { useEffect, useRef } from 'react'
import { createWatercolorTrail } from '../lib/watercolorTrail'

// Pastel watercolor that follows the cursor (or a finger). Multiplied into the page, so
// the paper's texture shows through the paint.
export default function WatercolorTrail() {
  const ref = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const trail = createWatercolorTrail(ref.current)
    return () => trail.destroy()
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        mixBlendMode: 'multiply',
        zIndex: 50,
      }}
    />
  )
}
