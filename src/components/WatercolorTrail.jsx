import { useEffect, useRef } from 'react'
import { createWatercolorTrail } from '../lib/watercolorTrail'
import { useIntroDone } from '../lib/intro'

// Pastel watercolor that follows the cursor (or a finger). It sits just above the paper and
// below everything else (the page's sections come later in the tree and are positioned, so
// they paint over it), and is multiplied into the paper so the texture shows through.
export default function WatercolorTrail() {
  const ref = useRef(null)
  const ready = useIntroDone() // the cursor only paints once the introduction has finished

  useEffect(() => {
    if (!ready || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const trail = createWatercolorTrail(ref.current)
    return () => trail.destroy()
  }, [ready])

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
        zIndex: 0, // just above the paper, under every component
      }}
    />
  )
}
