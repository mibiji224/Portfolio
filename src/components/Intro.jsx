import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import '@fontsource/oswald/400.css'
import { NAME_GLYPHS } from '../data/nameGlyphs'
import { createWatercolor } from '../lib/watercolor'
import { createPencilSound } from '../lib/pencilSound'
import { sound, useMuted } from '../lib/sound'
import { intro } from '../lib/intro'
import { pencilLine } from '../lib/pencilLine'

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
const PHI_INK = '#7a62c7' // the violet of the pastel set, for everything to do with the golden ratio

// Proportions read off the lettering itself, so every figure on the plate is true.
const PHI = (1 + Math.sqrt(5)) / 2
const L = edges[0] // left and right edge of the word
const R = edges[edges.length - 1]
const WORD = R - L
const CAPH = base - cap
const CLEAR = CAPH / PHI // clearspace = cap height / phi
const GOLD = L + WORD / PHI // the golden section of the width, 0.618 along
const DIM_Y = cap - 40 // the horizontal dimension line, above the word
const DIM_X = L - 34 // the vertical dimension line, left of the word
const TOP = cap - CLEAR
const BOT = base + CLEAR

// The ink fills each letter like water filling a glass: a level that rises steadily, its surface
// lapping from side to side, with a thin bright line along the surface where it catches the light.
// Each letter has a clip made of a strip of wave on top of a body of liquid, both rising together.
const INK_BELOW = NAME_GLYPHS.box.y2 + 44
const INK_TOP = NAME_GLYPHS.box.y1 - 24
const WAVE_A = 7 // height of the ripples
const WAVE_L = 64 // their length; the surface slides by one length per lap
const wavePts = (w) => { // the surface, as a list of points across width w
  const pts = []
  for (let x = 0; x <= w; x += 4) pts.push(`${x} ${(WAVE_A * Math.sin((x / WAVE_L) * Math.PI * 2)).toFixed(2)}`)
  return pts
}
const waveStrip = (w) => `M${wavePts(w).join(' L')} V34 H0 Z`
const waveLine = (w) => `M${wavePts(w).join(' L')}`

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
  const pencil = useRef(null)
  const tlRef = useRef(null)
  const muted = useMuted() // one switch for the whole site, remembered between visits
  // true while the entry screen is up: the browser will not play sound until the visitor clicks
  const [gate, setGate] = useState(false)

  useLayoutEffect(() => {
    const q = (s) => root.current.querySelector(s)
    const qa = (s) => gsap.utils.toArray(root.current.querySelectorAll(s))
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let paint
    const snd = reduce ? null : createPencilSound()
    pencil.current = snd
    snd?.setMuted(sound.muted)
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
        gsap.set(qa('.ink-wave, .ink-gleam'), { x: (_, el) => +el.dataset.x, y: INK_TOP })
        gsap.set(qa('.ink-body'), { x: (_, el) => +el.dataset.x, y: INK_TOP + 8 })
        gsap.set(qa('.ink-gleam'), { autoAlpha: 0 })
        gsap.set(qa('.pencil, .sketch, .note'), { autoAlpha: 0 })
        gsap.set(qa('.cue'), { autoAlpha: 1 })
        intro.finish()
        return
      }

      // The grid lines are laid out by CSS (see the markup), so they always span the whole
      // screen, whatever the window does. Here each one just gets its wobbly pencil stroke.
      qa('.pencil').forEach((el) => {
        const g = GRID[+el.dataset.i]
        const wob = el.dataset.pass === '0' ? 0.7 : 1.1
        el.firstChild.setAttribute('d', g.o === 'h' ? sketchLine(0, 6, 1000, 6, wob) : sketchLine(6, 0, 6, 1000, wob))
      })
      gsap.set(qa('.ink-wave, .ink-gleam'), { x: (_, el) => +el.dataset.x - WAVE_L, y: INK_BELOW })
      gsap.set(qa('.ink-body'), { x: (_, el) => +el.dataset.x, y: INK_BELOW + 8 })
      gsap.set(qa('.sketch'), { drawSVG: '0%' })
      gsap.set(qa('.note, .dim'), { autoAlpha: 0 })

      // with sound, the intro waits (paused) until it is known whether the browser allows it
      const tl = gsap.timeline({ paused: !!snd, onComplete: () => intro.finish() })
      tlRef.current = tl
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
        // the ruler: one stroke per line (both passes of it share one scratch), heading the way it is drawn
        const heading = g.o === 'h' ? (g.from === 'start' ? 0 : Math.PI) : (g.from === 'start' ? Math.PI / 2 : -Math.PI / 2)
        tl.fromTo(el, { clipPath: hidden }, {
          clipPath: shown, duration: g.key ? 1.1 : 0.9, ease: 'power2.inOut',
          onUpdate() { const p = this.progress(); pencilLine.stroke(i, 0.4 + 0.6 * Math.sin(Math.PI * p), heading) },
        }, starts[i] + (el.dataset.pass === '1' ? 0.07 : 0))
      })

      // a rough pencil sketch of the letters: each path is its own stroke, and makes its own scratch
      // while it is being drawn (a letter's two passes share one), heading the way the pencil travels
      qa('.sketch').forEach((el, i) => {
        const len = el.getTotalLength()
        tl.to(el, {
          drawSVG: '100%', duration: 0.9, ease: 'power1.inOut',
          onUpdate() {
            const p = this.ratio, a = el.getPointAtLength(p * len), b = el.getPointAtLength(Math.min(len, p * len + 3))
            pencilLine.stroke(100 + (i >> 1), 0.35 + 0.65 * Math.sin(Math.PI * p), Math.atan2(b.y - a.y, b.x - a.x))
          },
        }, 1.5 + i * 0.05)
      })
      tl.to(qa('.note'), { autoAlpha: 1, duration: 0.5, stagger: 0.05 }, 2.1)
      tl.to(qa('.dim'), { autoAlpha: 1, duration: 1.2, stagger: 0.12, ease: 'power1.inOut' }, 2.2)

      // 2. WATERCOLOR: pastel drops land at random inside the letters and bloom outward.
      const PAINT_AT = 2.6
      const clock = { t: 0 }
      tl.to(clock, { t: paint.total, duration: paint.total, ease: 'none', onUpdate: () => paint.render(clock.t) }, PAINT_AT)
      if (snd) tl.call(() => snd.droplets({ times: paint.dropTimes }), [], PAINT_AT)
      // the ruled grid and notes fade away; the pencil sketch stays, faintly, under the
      // paint (watercolor is transparent, so it shows through)
      tl.to(qa('.pencil, .note'), { autoAlpha: 0, duration: 1.0, ease: 'power1.inOut' }, PAINT_AT + 0.4)
      tl.to(qa('.sketch'), { strokeOpacity: 0.35, duration: 1.0, ease: 'power1.inOut' }, PAINT_AT + 0.4)
      // 3. INK: once the watercolor has settled, black ink wells up through each letter in turn, from
      // the baseline to the top, its surface a little wavy like a liquid finding its level.
      // no pause: the ink starts rising while the last drops of paint are still blooming
      const INK_AT = PAINT_AT + paint.total - 0.85
      const FILL = 1.7, LAP = 0.55
      NAME_GLYPHS.letters.forEach((l, i) => {
        const at = INK_AT + i * 0.17
        const wave = q(`.ink-wave[data-i="${i}"]`), body = q(`.ink-body[data-i="${i}"]`), gleam = q(`.ink-gleam[data-i="${i}"]`)
        tl.to([wave, gleam], { y: INK_TOP, duration: FILL, ease: 'sine.inOut' }, at)
        tl.to(body, { y: INK_TOP + 8, duration: FILL, ease: 'sine.inOut' }, at)
        // the surface laps from side to side as it rises, one wavelength per lap
        tl.to([wave, gleam], { x: `+=${WAVE_L}`, duration: LAP, ease: 'none', repeat: Math.ceil(FILL / LAP) }, at)
      })
      if (snd) tl.call(() => snd.ink({ duration: 1.7 + 0.17 * (NAME_GLYPHS.letters.length - 1) }), [], INK_AT)
      tl.to(q('.cue'), { autoAlpha: 1, duration: 0.8 }, INK_AT + 1.6)
      gsap.fromTo(q('.cue-wheel'), { y: 0, autoAlpha: 1 }, { y: 12, autoAlpha: 0, duration: 1.3, ease: 'power1.in', repeat: -1, repeatDelay: 0.3 })
      gsap.fromTo(q('.cue-arrow'), { y: -3 }, { y: 4, duration: 0.9, ease: 'sine.inOut', repeat: -1, yoyo: true })
    }, root)

    // If the browser already lets this page make sound (the visitor arrived from a click, say),
    // just begin. Otherwise put up the entry screen: the click on it is the permission.
    const wait = snd && setTimeout(() => {
      if (!snd.blocked) tlRef.current?.play()
      else {
        setGate(true)
        document.documentElement.style.overflow = 'hidden'
      }
    }, 220)

    return () => {
      clearTimeout(wait)
      document.documentElement.style.overflow = ''
      ctx.revert()
      snd?.destroy()
      pencil.current = null
      tlRef.current = null
      paint?.destroy()
    }
  }, [])

  useEffect(() => { pencil.current?.setMuted(muted) }, [muted])

  const enter = async () => {
    await pencil.current?.unlock()
    document.documentElement.style.overflow = ''
    setGate(false)
    tlRef.current?.play()
  }

  return (
    <section
      id="top"
      ref={root}
      style={{ position: 'relative', height: '100svh', minHeight: 480, overflow: 'hidden', display: 'grid', placeItems: 'center' }}
    >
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
        {/* the proportion study: dashed guides, dimension lines and the golden section. These
            stay on the page once the paint is down. */}
        <g className="dim" fill="none" stroke={PENCIL} strokeWidth="0.7" strokeLinecap="round">
          {/* dashed guides, running far past the word */}
          <g strokeDasharray="2.5 4.5" strokeOpacity="0.55" vectorEffect="non-scaling-stroke">
            {[cap, base, TOP, BOT].map((y) => <line key={y} x1={L - 2000} x2={R + 2000} y1={y} y2={y} vectorEffect="non-scaling-stroke" />)}
            {[L, R].map((x) => <line key={x} y1={TOP - 2000} y2={BOT + 2000} x1={x} x2={x} vectorEffect="non-scaling-stroke" />)}
          </g>
          {/* golden section: the word's width split 0.618 : 0.382 */}
          <line x1={GOLD} x2={GOLD} y1={TOP - 2000} y2={BOT + 2000} stroke={PHI_INK} strokeOpacity="0.75" vectorEffect="non-scaling-stroke" />
          {/* width, split at the section: phi on the left, 1 on the right */}
          <path d={`M${L} ${DIM_Y} H${R} M${L} ${DIM_Y - 5} V${DIM_Y + 5} M${R} ${DIM_Y - 5} V${DIM_Y + 5} M${GOLD} ${DIM_Y - 5} V${DIM_Y + 5}`} strokeOpacity="0.8" />
          {/* height: 0.618 of clearspace, the cap height, 0.618 of clearspace */}
          <path d={`M${DIM_X} ${TOP} V${BOT} M${DIM_X - 5} ${TOP} H${DIM_X + 5} M${DIM_X - 5} ${cap} H${DIM_X + 5} M${DIM_X - 5} ${base} H${DIM_X + 5} M${DIM_X - 5} ${BOT} H${DIM_X + 5}`} strokeOpacity="0.8" />
        </g>
        <g className="dim" fontFamily="Oswald, sans-serif" fontSize="9" letterSpacing="1.2">
          <text x={(L + GOLD) / 2} y={DIM_Y - 7} textAnchor="middle" fill={PHI_INK} fontSize="11" fontStyle="italic" fontFamily="serif">φ</text>
          <text x={(GOLD + R) / 2} y={DIM_Y - 7} textAnchor="middle" fill={PENCIL} fontSize="11" fontFamily="serif">1</text>
          <text x={DIM_X - 9} y={(TOP + cap) / 2 + 3} textAnchor="end" fill={PENCIL}>0.618</text>
          <text x={DIM_X - 9} y={(cap + base) / 2 + 3} textAnchor="end" fill={PHI_INK}>1</text>
          <text x={DIM_X - 9} y={(base + BOT) / 2 + 3} textAnchor="end" fill={PENCIL}>0.618</text>
          <text x={GOLD + 8} y={BOT - 14} fill={PHI_INK}>φ SECTION</text>
          <text x={GOLD + 8} y={BOT - 3} fill={PENCIL}>CUT AT 0.618 OF WIDTH</text>
          <text x={L} y={BOT + 16} fill={PENCIL}>CLEARSPACE = CAP HEIGHT ÷ φ</text>
          <text x={R} y={BOT + 16} textAnchor="end" fill={PENCIL}>WIDTH = {(WORD / CAPH).toFixed(2)} × CAP HEIGHT</text>
        </g>
        <g fill={PENCIL} fontFamily="Oswald, sans-serif" fontSize="9" letterSpacing="1.2">
          <text className="note" x={edges[0]} y={cap - 68}>PLATE 01 · NAME ELEVATION</text>
          <text className="note" x={edges[edges.length - 1]} y={cap - 68} textAnchor="end">SCALE 1:1</text>
          <text className="note" x={edges[0]} y={base + 86}>REV. A · DRAWN D. SORONIO</text>
        </g>
      </svg>
      {/* watercolor is rendered here, exactly over the drawing (multiplied, so the pencil shows through) */}
      <canvas style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', mixBlendMode: 'multiply' }} />
      {/* black ink, over the watercolor, rising through each letter once the paint is down */}
      <svg aria-hidden="true" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
        <defs>
          <filter id="ink-edge" x="-3%" y="-6%" width="106%" height="112%">
            <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="3" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          {NAME_GLYPHS.letters.map((l, i) => {
            const w = l.box.x2 - l.box.x1 + 40 + WAVE_L
            return (
              <g key={i}>
                <clipPath id={`ink-${i}`}>
                  <path className="ink-wave" data-i={i} data-x={l.box.x1 - 20} d={waveStrip(w)} />
                  <rect className="ink-body" data-i={i} data-x={l.box.x1 - 20} width={l.box.x2 - l.box.x1 + 40} height={NAME_GLYPHS.box.y2 - NAME_GLYPHS.box.y1 + 160} />
                </clipPath>
                <clipPath id={`ink-letter-${i}`}><path d={l.d} /></clipPath>
              </g>
            )
          })}
        </defs>
        <g filter="url(#ink-edge)" fill="#191715">
          {NAME_GLYPHS.letters.map((l, i) => <path key={i} d={l.d} clipPath={`url(#ink-${i})`} />)}
        </g>
        {/* a faint bright line along the surface, where the liquid catches the light */}
        {NAME_GLYPHS.letters.map((l, i) => (
          <g key={i} clipPath={`url(#ink-letter-${i})`}>
            <path className="ink-gleam" data-i={i} data-x={l.box.x1 - 20} d={waveLine(l.box.x2 - l.box.x1 + 40 + WAVE_L)} fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth="2" strokeLinecap="round" />
          </g>
        ))}
      </svg>
      </div>
      {/* sound switch */}
      {typeof window !== 'undefined' && window.AudioContext !== undefined && (
        <button type="button" aria-label={muted ? 'Turn the pencil sound on' : 'Turn the pencil sound off'}
          onClick={() => sound.setMuted(!muted)}
          className="glass-btn" style={{ position: 'absolute', left: 'clamp(16px, 3vw, 40px)', bottom: 22, padding: '9px 16px', color: '#2b2824', fontFamily: 'Oswald, sans-serif', fontSize: 12, letterSpacing: '0.24em', textTransform: 'uppercase' }}>
          <svg width="18" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1.5 5.5h3L8.5 2v12L4.5 10.5h-3z" />
            {muted ? <path d="M12 5.5l4.5 5M16.5 5.5l-4.5 5" /> : <path d="M11.5 5.2a4 4 0 0 1 0 5.6M13.8 3a7 7 0 0 1 0 10" />}
          </svg>
          {muted ? 'Sound off' : 'Sound on'}
        </button>
      )}
      {/* entry screen: browsers only allow sound after a click, so the intro begins with one */}
      <button type="button" onClick={enter} aria-label="Enter the site, with sound" tabIndex={gate ? 0 : -1}
        style={{ position: 'absolute', inset: 0, zIndex: 5, display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 18, background: 'transparent', border: 0, cursor: 'pointer', color: '#2b2824', fontFamily: 'Oswald, sans-serif',
          opacity: gate ? 1 : 0, pointerEvents: gate ? 'auto' : 'none', transition: 'opacity 0.6s ease' }}>
        <svg width="34" height="30" viewBox="0 0 18 16" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M1.5 5.5h3L8.5 2v12L4.5 10.5h-3z" />
          <path d="M11.5 5.2a4 4 0 0 1 0 5.6M13.8 3a7 7 0 0 1 0 10" />
        </svg>
        <span style={{ fontSize: 'clamp(15px, 1.6vw, 20px)', letterSpacing: '0.42em', paddingLeft: '0.42em' }}>CLICK TO ENTER</span>
        <span style={{ fontSize: 11, letterSpacing: '0.3em', paddingLeft: '0.3em', opacity: 0.6 }}>BEST WITH SOUND</span>
      </button>
      {/* the plate's title block, bottom right */}
      <div className="dim" aria-hidden="true" style={{ position: 'absolute', right: 'clamp(16px, 3vw, 40px)', bottom: 28, textAlign: 'right', fontFamily: 'Oswald, sans-serif', pointerEvents: 'none' }}>
        <div style={{ fontSize: 13, letterSpacing: '0.3em', color: '#2b2824' }}>PROPORTION STUDY</div>
        <div style={{ marginTop: 4, fontSize: 15, letterSpacing: '0.04em', color: PHI_INK }}>φ = {PHI.toFixed(10)}</div>
      </div>
      {/* once the name is painted: a labelled mouse icon, so it is clear the page scrolls */}
      <a href="#services" className="cue" aria-label="Scroll down to the services"
        style={{ position: 'absolute', left: '50%', bottom: 28, transform: 'translateX(-50%)', display: 'grid', justifyItems: 'center', gap: 9, color: '#2b2824', textDecoration: 'none', visibility: 'hidden' }}>
        <svg width="26" height="42" viewBox="0 0 26 42" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <rect x="1.5" y="1.5" width="23" height="39" rx="11.5" />
          <line className="cue-wheel" x1="13" y1="9" x2="13" y2="15" />
        </svg>
        <span style={{ fontFamily: 'Oswald, sans-serif', fontSize: 12, letterSpacing: '0.32em', paddingLeft: '0.32em', textTransform: 'uppercase' }}>Scroll down</span>
        <svg className="cue-arrow" width="14" height="8" viewBox="0 0 14 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="1,1 7,7 13,1" />
        </svg>
      </a>
    </section>
  )
}
