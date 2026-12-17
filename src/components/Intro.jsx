import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import '@fontsource/oswald/400.css'
import { NAME_GLYPHS } from '../data/nameGlyphs'
import { createWatercolor } from '../lib/watercolor'
import PaperBackground from './PaperBackground'

gsap.registerPlugin(DrawSVGPlugin)

const PAD = 68
const { x1, y1, x2, y2 } = NAME_GLYPHS.box
const W = x2 - x1
const VIEW = { x: x1 - PAD, y: y1 - PAD, w: W + PAD * 2, h: y2 - y1 + PAD * 2 }

// Hairlines that run from one edge of the screen to the other, each one tracing a real edge
// of the lettering: the cap height and baseline, and the left and right side of every
// letter. The first four to arrive (`key`) are the outer edges of the word; the rest follow
// in a scatter, like a draftsman checking each letter against a ruler. Two extra horizontals
// stand clear of the word, as on a drawing sheet.
const { cap, base } = NAME_GLYPHS.metrics
const edges = NAME_GLYPHS.letters.flatMap((l) => [l.box.x1, l.box.x2])
const inner = edges.slice(1, -1) // everything but the word's very first and last edge
const GRID = [
  { key: true, o: 'h', pos: cap, from: 'start' },
  { key: true, o: 'v', pos: edges[0], from: 'start' },
  { key: true, o: 'h', pos: base, from: 'end' },
  { key: true, o: 'v', pos: edges[edges.length - 1], from: 'end' },
  { o: 'h', pos: cap - 62, from: 'end' },
  { o: 'h', pos: base + 74, from: 'start' },
  ...inner.map((pos, i) => ({ o: 'v', pos, from: i % 2 ? 'start' : 'end' })),
]

const PENCIL = '#57534f' // graphite

const rand = gsap.utils.random

// A pencil line: not perfectly straight, a few thousandths off, like a hand on a ruler.
const sketchLine = (ax, ay, bx, by, wob) => {
  const len = Math.hypot(bx - ax, by - ay)
  const n = Math.max(2, Math.round(len / 60))
  const nx = -(by - ay) / len, ny = (bx - ax) / len
  let d = ''
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const o = i === 0 || i === n ? 0 : rand(-wob, wob)
    d += `${i ? 'L' : 'M'}${(ax + (bx - ax) * t + nx * o).toFixed(1)} ${(ay + (by - ay) * t + ny * o).toFixed(1)}`
  }
  return d
}

export default function Intro() {
  const root = useRef(null)

  useLayoutEffect(() => {
    const q = (s) => root.current.querySelector(s)
    const qa = (s) => gsap.utils.toArray(root.current.querySelectorAll(s))
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let paint
    const ctx = gsap.context(() => {
      // the watercolor renders to a canvas laid exactly over the SVG
      const cssWidth = q('svg').getBoundingClientRect().width
      paint = createWatercolor(q('canvas'), {
        view: VIEW,
        box: NAME_GLYPHS.box,
        paths: NAME_GLYPHS.letters.map((l) => l.d),
        cssWidth,
        dpr: window.devicePixelRatio || 1,
      })

      if (reduce) {
        paint.render(paint.total + 1)
        gsap.set(qa('.pencil, .sketch, .note'), { autoAlpha: 0 })
        return
      }

      // The grid lines are laid out by CSS (see the markup), so they always span the whole
      // screen, whatever the window does. Here each one just gets its wobbly pencil stroke.
      qa('.pencil').forEach((el) => {
        const g = GRID[+el.dataset.i]
        const wob = el.dataset.pass === '0' ? 0.7 : 1.1
        el.firstChild.setAttribute('d', g.o === 'h' ? sketchLine(0, 6, 1000, 6, wob) : sketchLine(6, 0, 6, 1000, wob))
      })
      gsap.set(qa('.sketch'), { drawSVG: '0%' })
      gsap.set(qa('.note'), { autoAlpha: 0 })

      const tl = gsap.timeline()
      const start = (i) => (GRID[i].key ? 0.3 + i * 0.16 : 1.0 + rand(0, 0.7))

      // 1. PENCIL: construction lines are ruled across the plate, edge to edge
      const starts = GRID.map((_, i) => start(i))
      qa('.pencil').forEach((el) => {
        const i = +el.dataset.i
        const g = GRID[i]
        // clip-path reveals the line from the edge it starts at, to the opposite edge
        const hidden = g.o === 'h'
          ? (g.from === 'start' ? 'inset(-6px 100% -6px 0%)' : 'inset(-6px 0% -6px 100%)')
          : (g.from === 'start' ? 'inset(0% -6px 100% -6px)' : 'inset(100% -6px 0% -6px)')
        const shown = g.o === 'h' ? 'inset(-6px 0% -6px 0%)' : 'inset(0% -6px 0% -6px)'
        tl.fromTo(el, { clipPath: hidden }, { clipPath: shown, duration: g.key ? 1.1 : 0.9, ease: 'power2.inOut' },
          starts[i] + (el.dataset.pass === '1' ? 0.07 : 0))
      })
      // a rough pencil sketch of the letters
      tl.to(qa('.sketch'), { drawSVG: '100%', duration: 0.9, stagger: 0.05, ease: 'power1.inOut' }, 1.5)
      tl.to(qa('.note'), { autoAlpha: 1, duration: 0.5, stagger: 0.05 }, 2.1)

      // 2. WATERCOLOR: pastel drops land at random inside the letters and bloom outward.
      const PAINT_AT = 2.6
      const clock = { t: 0 }
      tl.to(clock, { t: paint.total, duration: paint.total, ease: 'none', onUpdate: () => paint.render(clock.t) }, PAINT_AT)
      // the ruled grid and notes fade away; the pencil sketch stays, faintly, under the
      // paint (watercolor is transparent, so it shows through)
      tl.to(qa('.pencil, .note'), { autoAlpha: 0, duration: 1.4, ease: 'power1.inOut' }, PAINT_AT + 0.8)
      tl.to(qa('.sketch'), { strokeOpacity: 0.35, duration: 1.4, ease: 'power1.inOut' }, PAINT_AT + 0.8)
    }, root)

    return () => {
      ctx.revert()
      paint?.destroy()
    }
  }, [])

  return (
    <section
      ref={root}
      style={{ position: 'fixed', inset: 0, overflow: 'hidden', display: 'grid', placeItems: 'center' }}
    >
      {/* inside this stacking context, so the watercolor multiplies against the paper */}
      <PaperBackground />
      {/* ruled construction lines: positioned and sized with CSS, so each one runs from one
          edge of the screen to the other at any window size or zoom, with no measuring */}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {GRID.map((g, i) => [0, 1].map((pass) => {
          const h = g.o === 'h'
          const f = h ? (g.pos - VIEW.y) / VIEW.h : (g.pos - VIEW.x) / VIEW.w
          const off = h ? ((f - 0.5) * VIEW.h) / VIEW.w : f - 0.5
          const at = `calc(50% + ${off.toFixed(5)} * min(92vw, 1200px))`
          return (
            <svg
              key={`${i}-${pass}`}
              className="pencil"
              data-i={i}
              data-pass={pass}
              viewBox={h ? '0 0 1000 12' : '0 0 12 1000'}
              preserveAspectRatio="none"
              fill="none"
              stroke={PENCIL}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={pass ? 0.7 : 1}
              strokeOpacity={pass ? 0.4 : 0.75}
              style={h
                ? { position: 'absolute', left: 0, width: '100%', height: 12, top: at, marginTop: -6, overflow: 'visible' }
                : { position: 'absolute', top: 0, height: '100%', width: 12, left: at, marginLeft: -6, overflow: 'visible' }}
            >
              <path d="M0 0" vectorEffect="non-scaling-stroke" />
            </svg>
          )
        }))}
      </div>
      <div style={{ position: 'relative', width: 'min(92vw, 1200px)' }}>
      <svg
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
        style={{ display: 'block', width: '100%', height: 'auto', overflow: 'visible' }}
        role="img"
        aria-label="Desiree"
      >
        {/* the drafting plate, in pencil: a rough sketch of the letters, corner marks */}
        <g fill="none" stroke={PENCIL} strokeLinecap="round" strokeLinejoin="round">
          {NAME_GLYPHS.letters.map((l, i) => (
            <g key={i}>
              <path className="sketch" d={l.d} strokeWidth="1" strokeOpacity="0.55" transform="translate(-0.8 0.6)" />
              <path className="sketch" d={l.d} strokeWidth="0.7" strokeOpacity="0.35" transform="translate(0.9 -0.5)" />
            </g>
          ))}
          {/* registration crosshairs on the four corners */}
          {[[edges[0], cap], [edges[edges.length - 1], cap], [edges[0], base], [edges[edges.length - 1], base]].map(([cx, cy], i) => (
            <g key={i} className="note" strokeWidth="0.7">
              <circle cx={cx} cy={cy} r="6" />
              <path d={`M${cx - 11} ${cy} L${cx + 11} ${cy} M${cx} ${cy - 11} L${cx} ${cy + 11}`} />
            </g>
          ))}
        </g>
        <g fill={PENCIL} fontFamily="Oswald, sans-serif" fontSize="9" letterSpacing="1.2">
          <text className="note" x={edges[0]} y={cap - 68}>PLATE 01 · NAME ELEVATION</text>
          <text className="note" x={edges[edges.length - 1]} y={cap - 68} textAnchor="end">SCALE 1:1</text>
          <text className="note" x={edges[0]} y={base + 86}>REV. A · DRAWN D. SORONIO</text>
        </g>
      </svg>
      {/* watercolor is rendered here, exactly over the drawing (multiplied, so the pencil shows through) */}
      <canvas style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', mixBlendMode: 'multiply' }} />
      </div>
    </section>
  )
}
