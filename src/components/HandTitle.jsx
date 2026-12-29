import { useId } from 'react'
import { HEADER_GLYPHS } from '../data/headerGlyphs'

const SCALE = 1.35 // the lettering is drawn this much larger than the plain heading size
// the underline is pencil, not ink: a cool graphite grey, lighter than the near-black lettering
const PENCIL = '#7b7f8a'
const LEAD = '#5a5d66'
const GRAPHITE = '#57534f'
const PAD = 8
export const MASK_W = 17 // how fat the pen is while it lays the ink down (covers a whole stroke)
const INK_W = 2.8 // the ink's own weight: the letters are thickened into a heavy calligraphic hand

// A section heading in thick calligraphy. The letters are solid ink: the outlines come from
// Dancing Script (scripts/generate-header-paths.mjs), thickened with a stroke of their own colour.
// They are shown whole by default, so the heading is always there even if nothing animates.
// `writeOn` (lib/handWrite.js) hides them behind a mask of fat pen strokes and draws those strokes
// one letter at a time with a nib in front, so the ink appears where the pen has been.
export default function HandTitle({ text }) {
  const id = useId().replace(/:/g, '')
  const g = HEADER_GLYPHS[text]
  if (!g) return text

  const uy = g.y2 + 11 // the flourish sits under the lowest tail
  const w = g.x2 - g.x1
  // a quick swash under the line that ends in a little curl
  const under = `M${g.x1 + 2} ${uy + 4} C${g.x1 + w * 0.2} ${uy - 3} ${g.x1 + w * 0.48} ${uy + 6} ${g.x2 - 24} ${uy - 1} C${g.x2 - 4} ${uy - 4} ${g.x2 + 16} ${uy - 13} ${g.x2 + 8} ${uy} C${g.x2 + 2} ${uy + 9} ${g.x2 - 16} ${uy + 3} ${g.x2 - 2} ${uy - 7}`
  const vb = { x: g.x1 - PAD, y: g.y1 - PAD, w: w + PAD * 2 + 18, h: uy + 14 - (g.y1 - PAD) }

  return (
    <span className="hand relative inline-block align-top" style={{ maxWidth: '100%' }}>
      <span className="sr-only">{text}</span>
      <svg aria-hidden="true" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        style={{ display: 'block', width: `${(vb.w / 100) * SCALE}em`, maxWidth: '100%', height: 'auto', overflow: 'visible' }}>
        <defs>
          <filter id={`hp-${id}`} x="-3%" y="-60%" width="106%" height="220%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="5" result="wob" />
            <feDisplacementMap in="SourceGraphic" in2="wob" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="9" result="grain" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.6 -0.75" result="speck" />
            <feComposite in="rough" in2="speck" operator="in" />
          </filter>
          <mask id={`hm-${id}`} maskUnits="userSpaceOnUse" x={vb.x - 60} y={vb.y - 60} width={vb.w + 120} height={vb.h + 120}>
            <g fill="none" stroke="#fff" strokeWidth={MASK_W} strokeLinecap="round" strokeLinejoin="round">
              {g.glyphs.map((d, i) => <path key={i} className="hand-m" d={d} />)}
            </g>
          </mask>
        </defs>
        <g className="hand-inkwrap" mask={`url(#hm-${id})`}>
          <path className="hand-ink" d={g.d} fill="currentColor" stroke="currentColor" strokeWidth={INK_W} strokeLinejoin="round" strokeLinecap="round" />
        </g>
        {/* the swash under the line is drawn in pencil: a broad soft pass and a thin dark one beside it */}
        <g filter={`url(#hp-${id})`}>
          <path className="hand-underline" d={under} fill="none" stroke={PENCIL} strokeOpacity="0.9" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
          <path className="hand-underline2" d={under} transform="translate(1.1 0.9)" fill="none" stroke={LEAD} strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g className="hand-nib" opacity="0" style={{ pointerEvents: 'none' }}>
          <ellipse cx="5" cy="3" rx="9" ry="3" fill="rgba(31,29,26,0.18)" />
          <path d="M0 0 L9 -15 L15 -12 Z" fill="#1f1d1a" />
          <path d="M11 -13.5 L33 -46" stroke={GRAPHITE} strokeWidth="6.5" strokeLinecap="round" />
          <path d="M14 -18 L30 -41" stroke="#8b857b" strokeWidth="1.4" strokeLinecap="round" />
        </g>
        <g className="hand-pencil" opacity="0" style={{ pointerEvents: 'none' }}>
          <path d="M0 0 L16 -25" stroke="#b98b4e" strokeWidth="6" strokeLinecap="round" />
          <path d="M0 0 L3.6 -5.6" stroke={LEAD} strokeWidth="6" strokeLinecap="round" />
          <path d="M13.5 -21 L18 -28" stroke="#d9a7a0" strokeWidth="6" strokeLinecap="round" />
        </g>
      </svg>
    </span>
  )
}
