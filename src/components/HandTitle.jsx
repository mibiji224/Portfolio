import { useId } from 'react'
import { HEADER_GLYPHS } from '../data/headerGlyphs'

const SCALE = 1.35 // the script is drawn this much larger than the plain heading size
const GRAPHITE = '#57534f'
const PAD = 6

// A section heading in handwriting. The letters are real outlines (generated from Dancing Script
// by scripts/generate-header-paths.mjs), so nothing has to load. `writeOn` below writes them out
// when the heading scrolls into view: a pencil traces each letter, the ink follows it, and a
// hand-drawn underline finishes the line.
export default function HandTitle({ text }) {
  const id = useId().replace(/:/g, '')
  const g = HEADER_GLYPHS[text]
  if (!g) return text

  const uy = g.y2 + 9 // the underline sits just below the lowest tail
  const w = g.x2 - g.x1
  // a loose, slightly rising stroke with a little curl at its end
  const under = `M${g.x1 + 3} ${uy + 3} C${g.x1 + w * 0.22} ${uy - 2} ${g.x1 + w * 0.5} ${uy + 5} ${g.x2 - 20} ${uy - 1} S${g.x2 + 14} ${uy - 8} ${g.x2 + 6} ${uy + 1} S${g.x2 - 12} ${uy + 4} ${g.x2 - 2} ${uy - 5}`
  const vb = { x: g.x1 - PAD, y: g.y1 - PAD, w: w + PAD * 2 + 16, h: uy + 12 - (g.y1 - PAD) }

  return (
    <span className="hand relative inline-block align-top" style={{ maxWidth: '100%' }}>
      <span className="sr-only">{text}</span>
      <svg aria-hidden="true" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} data-vb={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        style={{ display: 'block', width: `${(vb.w / 100) * SCALE}em`, maxWidth: '100%', height: 'auto', overflow: 'visible' }}>
        <defs>
          <clipPath id={`hc-${id}`}><rect className="hand-clip" x={vb.x - 40} y={vb.y - 60} width={vb.w + 80} height={vb.h + 120} /></clipPath>
        </defs>
        <path className="hand-fill" d={g.d} fill="currentColor" clipPath={`url(#hc-${id})`} />
        <path className="hand-trace" d={g.d} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <path className="hand-underline" d={under} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <g className="hand-nib" opacity="0">
          <path d="M0 0 L17 -26" stroke={GRAPHITE} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M0 0 L3.6 -5.4" stroke="#1f1d1a" strokeWidth="3.6" strokeLinecap="round" />
        </g>
      </svg>
    </span>
  )
}
