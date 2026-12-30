import { useEffect, useMemo, useRef, useState } from 'react'
import { SANS } from '../lib/fonts'
import BookTrack3D from './BookTrack3D'

/*
 * One section of the library, opened. On the left is a track of the section's books, stacked like a
 * pile seen from the spine, with the one you are reading drawn out of the pile. In the middle is the
 * chosen book, open and wide enough for the project's picture:
 *
 *   first spread   left page: the picture and the title        right page: the description, the tools
 *   second spread  left page: what it is part of              right page: the live and source links
 *
 * The right-hand page turns (a real page turn, in CSS 3D) to get from the first spread to the second.
 */
const HAND = "'Dancing Script', 'Kaushan Script', 'Brush Script MT', cursive"
const LEATHERS = ['#7d3d42', '#315a61', '#ad7541', '#3e4d69', '#65734d', '#685174']
const INK = '#2b1d16'
const kindOf = (p) => (p.category === 'development' ? 'Software development' : p.category === 'graphics' ? 'Graphics and media' : 'Creative arts')

const Out = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', alignSelf: 'center' }}><path d="M7 17 17 7" /><path d="M8 7h9v9" /></svg>
)

const css = `
.pb-layout { position: relative; display: grid; grid-template-columns: minmax(190px, 270px) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); gap: 0 clamp(18px, 2.2vw, 34px); height: 100%; min-height: 0; isolation: isolate }
.pb-layout > nav.pb-track { grid-column: 1; grid-row: 1; align-self: start; min-width: 0; max-height: calc(100svh - 265px); overflow-y: auto; overflow-x: hidden; padding: 6px 4px 6px 0 }
@media (min-width: 761px) { .pb-layout > nav.pb-track { margin-top: -18px } } /* the drawn stack has some air above its top book: lift it so the two tops line up */
.pb-accessible-projects { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0) }
.pb-layout > .order-1 { grid-column: 2; grid-row: 1; display: grid; place-items: start center; min-width: 0; min-height: 0 }
.pb-track { scrollbar-width: thin; scrollbar-color: rgba(31,29,26,.3) transparent }
.pb-spine { position: relative; display: block; width: 100%; max-width: 270px; height: var(--h); border: 0; padding: 0 22px; text-align: left; cursor: pointer; font-family: ${SANS}; font-weight: 600;
  border-radius: 3px 8px 8px 3px; color: #ecd08a; font-size: clamp(12px, 1.05vw, 15px); letter-spacing: .01em; line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  background: linear-gradient(180deg, rgba(255,255,255,.22) 0%, rgba(255,255,255,0) 24%, rgba(0,0,0,.08) 60%, rgba(0,0,0,.34) 100%), var(--c);
  box-shadow: inset 0 0 0 1px rgba(0,0,0,.28), inset 10px 0 10px -8px rgba(0,0,0,.55), inset -6px 0 8px -6px rgba(0,0,0,.4), 0 3px 4px -1px rgba(0,0,0,.32);
  transform: translateX(var(--off)); transition: transform .5s cubic-bezier(.2,.8,.2,1), box-shadow .35s, filter .35s; text-shadow: 0 1px 0 rgba(0,0,0,.4) }
.pb-spine::before, .pb-spine::after { content: ''; position: absolute; top: 0; bottom: 0; width: 2px; background: linear-gradient(180deg, #e9cf86, #b88a38) ; opacity: .85 }
.pb-spine::before { left: 11px } .pb-spine::after { left: 15px; opacity: .55 }
.pb-spine:hover { filter: brightness(1.12) }
.pb-spine[aria-current='true'] { transform: translateX(34px) scale(1.03); box-shadow: inset 0 0 0 1px rgba(0,0,0,.3), inset 10px 0 10px -8px rgba(0,0,0,.5), 0 10px 16px -6px rgba(0,0,0,.5), 0 0 0 2px rgba(201,162,78,.65); filter: brightness(1.08) }
.pb-spine:focus-visible { outline: 2px solid #1f1d1a; outline-offset: 3px }
.pb-book { --edge: clamp(26px, 3.2vw, 48px) }
.pb-book-shell { width: min(100%, 1240px); perspective: 2600px }
.pb-spread { position: relative; height: clamp(360px, calc(100svh - 250px), 740px); border-radius: 7px; overflow: hidden; background: #f5ecd6; box-shadow: -5px 0 0 -1px #e9dcb9, -9px 0 0 -2px #d9c9a0, 5px 0 0 -1px #e9dcb9, 9px 0 0 -2px #d9c9a0, 0 0 0 1px rgba(43,29,22,.55), 0 14px 24px -18px rgba(30,16,4,.58) }
.pb-edge { position: absolute; top: 0; bottom: 0; width: var(--edge); z-index: 6; border: 0; padding: 0; background: transparent; cursor: pointer; display: grid; place-items: center; color: #765828; opacity: .9 }
.pb-edge span { font-size: 26px; opacity: 0; transform: translateX(0); transition: opacity .2s, transform .25s }
.pb-edge.l { left: 0; border-radius: 10px 0 0 10px } .pb-edge.r { right: 0; border-radius: 0 10px 10px 0 }
.pb-edge.l:hover { background: linear-gradient(90deg, rgba(110,70,25,.2), transparent) } .pb-edge.r:hover { background: linear-gradient(270deg, rgba(110,70,25,.2), transparent) }
.pb-edge:hover span { opacity: 1 } .pb-edge.l:hover span { transform: translateX(-4px) } .pb-edge.r:hover span { transform: translateX(4px) }
.pb-edge:focus-visible { outline: 2px solid #1f1d1a; outline-offset: -3px }
.pb-edge[hidden] { display: none }
.pb-sheet { box-sizing: border-box }
.pb-cell { position: absolute; border: 0; padding: 0; cursor: pointer; background: #171411; transition: transform .22s, filter .22s }
.pb-cell > span.in { position: absolute; background: #fff; overflow: hidden; display: block }
.pb-cell img { width: 100%; height: 100%; object-fit: cover; display: block }
.pb-cell .tone { position: absolute; inset: 0; pointer-events: none; opacity: .48; background: radial-gradient(rgba(27,21,16,.32) 0.7px, transparent 1.2px) 0 0 / 5px 5px; mix-blend-mode: multiply; -webkit-mask-image: linear-gradient(200deg, transparent 63%, #000); mask-image: linear-gradient(200deg, transparent 63%, #000) }
.pb-cell { mix-blend-mode: multiply }
.pb-cell img { filter: grayscale(1) contrast(1.04) brightness(.99) }
/* the pictures are printed on the page: they multiply into the paper, then the page's own grain, the
   fall of the paper into the gutter and the dark of the binding are laid over them */
.pb-print { position: absolute; inset: 0; pointer-events: none; mix-blend-mode: multiply; background-repeat: no-repeat, no-repeat, no-repeat, repeat;
  background-image:
    linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0) 70%, rgba(92,56,22,.30) 92%, rgba(60,32,10,.62) 100%),
    linear-gradient(90deg, rgba(60,32,10,.20) 0%, rgba(255,255,255,0) 3.5%),
    linear-gradient(180deg, rgba(92,56,22,.16) 0%, rgba(255,255,255,0) 7%, rgba(255,255,255,0) 93%, rgba(92,56,22,.22) 100%),
    url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .42  0 0 0 0 .28  0 0 0 0 .13  0 0 0 .75 -.18'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>") }
.pb-cell:hover { transform: scale(1.03); filter: brightness(1.04); z-index: 3 }
.pb-cell:focus-visible { outline: 3px solid #e0a82e; outline-offset: 2px; z-index: 3 }
.pb-leaf { position: absolute; z-index: 2; left: 50%; top: 0; width: 50%; height: 100%; transform-origin: left center; transform-style: preserve-3d; backface-visibility: hidden; will-change: transform; transition: transform .82s cubic-bezier(.22,.72,.18,1) }
.pb-face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden }
.pb-face.back { transform: rotateY(180deg) }
.pb-enter { position: absolute; inset: 0; animation: pb-in .42s cubic-bezier(.2,.8,.2,1) both }
.pb-page { position: absolute; inset: 0; padding: clamp(18px, 2.4vw, 32px) var(--edge); display: flex; flex-direction: column; overflow: hidden; color: ${INK}; font-family: ${SANS}; line-height: 1.35; font-weight: 450;
  background: radial-gradient(circle, rgba(61,44,26,.075) .65px, transparent .8px) 0 0 / 10px 10px, linear-gradient(135deg, #fffaf0 0%, #f8f0dc 76%, #eee1c4 100%) }
.pb-page.left { padding: 8px 8px 28px; border-radius: 7px 0 0 7px; box-shadow: inset -26px 0 26px -20px rgba(70,40,15,.45) }
.pb-page.right { border-radius: 0 7px 7px 0; box-shadow: inset 26px 0 26px -20px rgba(70,40,15,.45) }
.pb-scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(70,40,15,.35) transparent; min-height: 0 }
.pb-page-kicker { display: flex; align-items: center; gap: 9px; color: #8a4a4d; font: 650 11px/1.2 ${SANS}; letter-spacing: .12em; text-transform: uppercase }
.pb-page-kicker::before { content: ''; display: block; width: 16px; height: 3px; border-radius: 99px; background: #a72d33 }
.pb-page-title { margin: 4px 0 0; color: ${INK}; font-family: ${HAND}; font-weight: 700; font-size: clamp(38px, 4.4vw, 62px); line-height: 1.02; letter-spacing: 0; break-after: avoid }
.pb-page.txt { padding: clamp(18px, 2.4vw, 32px) var(--edge) 44px }
.pb-win { position: relative; flex: 1 1 auto; min-height: 0; overflow: hidden }
.pb-cols { position: absolute; left: 0; top: 0; column-fill: auto }
.pb-cols > * { break-inside: avoid }
.pb-cols > p.pb-copy { break-inside: auto; orphans: 3; widows: 3 }
.pb-foot { position: absolute; left: var(--edge); right: var(--edge); bottom: 9px; display: flex; align-items: center; justify-content: space-between; gap: 10px; color: #8a7d6f; font: 600 11px/1 ${SANS}; letter-spacing: .06em }
.pb-foot .pb-turn { padding: 4px 0; font-size: 12px }
.pb-copy { margin-top: 12px; font: 400 clamp(15px, 1.4vw, 18px)/1.7 ${SANS}; letter-spacing: -.005em; color: #40362f }
.pb-tool-list { display: flex; flex-wrap: wrap; gap: 7px; margin: 9px 0 0; padding: 0; list-style: none }
.pb-tool { display: inline-flex; align-items: center; gap: 7px; padding: 6px 13px; border: 1px solid rgba(43,29,22,.22); border-radius: 999px; background: transparent; font: 600 12.5px/1.2 ${SANS}; color: #3a2e27 }
.pb-tool::before { content: ''; width: 6px; height: 6px; flex: none; background: #a72d33; border-radius: 50% }
.pb-page-rule { margin-top: 16px; border: 0; height: 1px; background: rgba(43,29,22,.18) }
.pb-turn { background: none; border: 0; padding: 4px 0; cursor: pointer; font-family: ${SANS}; font-weight: 600; font-size: 13px; letter-spacing: .01em; color: ${INK}; border-radius: 999px; display: inline-flex; gap: 8px; align-items: center; transition: color .2s, gap .2s }
.pb-turn:hover { color: #a72d33; gap: 11px }
.pb-turn:focus-visible { outline: 2px solid #1f1d1a; outline-offset: 3px }
.pb-link-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 10px 0; padding: 14px 18px; border: 1px solid rgba(43,29,22,.22); border-radius: 16px; background: transparent; color: ${INK}; text-decoration: none; transition: border-color .2s, color .2s }
.pb-link-card svg { flex: none; width: 20px; height: 20px; color: #a72d33 }
.pb-link-card:hover { border-color: #a72d33; color: #a72d33 }
.pb-link-name { display: block; font: 650 clamp(17px, 1.7vw, 22px)/1.15 ${SANS}; letter-spacing: -.02em }
.pb-link-note { display: block; margin-top: 4px; color: #7a6c5e; font: 500 12px/1.3 ${SANS}; letter-spacing: .01em }
.pb-chapter-foot { position: absolute; bottom: 10px; left: var(--edge); right: var(--edge); display: flex; align-items: center; justify-content: space-between; color: #766b5d; font: 700 9px/1 ${SANS}; letter-spacing: .12em; text-transform: uppercase }
.pb-chapter-foot::after { content: ''; display: block; width: 30px; border-top: 2px solid #a72d33 }
@media (max-width: 760px) {
  .pb-layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; gap: 8px }
  .pb-layout > nav.pb-track { grid-column: 1; grid-row: 2; align-self: stretch; max-height: 126px !important; padding: 7px 8px 6px; overflow: hidden !important }
  .pb-layout > nav.pb-track::before { padding: 0 3px 5px; font-size: 9px }
  .pb-layout > .order-1 { grid-column: 1; grid-row: 1 }
          .pb-book-shell { width: 100% }
  .pb-spread { height: clamp(300px, calc(100svh - 330px), 540px) }
  .pb-track > canvas { display: none }
  .pb-accessible-projects { position: relative; width: auto; height: auto; clip: auto; display: flex; gap: 7px; overflow-x: auto; padding: 7px 3px 2px; scrollbar-width: thin }
  .pb-accessible-projects button { flex: none; max-width: 190px; overflow: hidden; padding: 7px 10px; border: 1px solid rgba(43,29,22,.52); background: #fffaf0; color: ${INK}; font: 600 11px/1.2 ${SANS}; text-overflow: ellipsis; white-space: nowrap; box-shadow: 2px 2px 0 rgba(43,29,22,.15) }
  .pb-accessible-projects button[aria-current='true'] { background: #a72d33; border-color: ${INK}; color: #fffaf0 }
  .pb-track > p { display: none }
  .pb-page { padding-right: 26px; padding-left: 26px }
  .pb-page.left { padding: 6px 6px 24px }
  .pb-page-kicker { font-size: 8px }
  .pb-copy { font-size: 13px; line-height: 1.48 }
  .pb-tool { font-size: 9px; padding: 4px 6px }
  .pb-edge { width: 22px }
  .pb-edge span { font-size: 21px }
}
@media (prefers-reduced-motion: reduce) { .pb-leaf, .pb-spine, .pb-turn, .pb-link-card { transition: none } }
`


// The project's pictures laid out as a manga page. Every cell has exactly the shape of its picture,
// so the whole picture shows, apart from the sliver the slanted gutters between cells take off a
// corner. Cells are packed into rows that fill the page, whichever split of the pictures into rows
// gives them the most room, then the whole page is scaled down to fit the height if it must be.
const GAP_COL = 48 // the space between two pages of the story, once set side by side in columns
const BORDER = 1.5, GUT = 4, SLANT = 5
// the slanted gutters lean SLANT px; cells in a row overlap by that much so the paper between them stays GUT wide
const GAPX = GUT - SLANT
function useAspects(images) {
  const [a, setA] = useState({})
  useEffect(() => {
    let dead = false
    images.forEach((src) => {
      const im = new Image()
      im.onload = () => { if (!dead && im.naturalHeight) setA((o) => (o[src] ? o : { ...o, [src]: im.naturalWidth / im.naturalHeight })) }
      im.src = src
    })
    return () => { dead = true }
  }, [images])
  return a
}
function packRows(asp, W, H) {
  const n = asp.length; let best = null
  for (let m = 0; m < 1 << (n - 1); m++) { // each bit says whether a new row starts after that picture
    const rows = [[0]]
    for (let k = 1; k < n; k++) { if (m & (1 << (k - 1))) rows.push([k]); else rows[rows.length - 1].push(k) }
    const nat = rows.map((r) => (W - GAPX * (r.length - 1)) / r.reduce((t, k) => t + asp[k], 0))
    const free = H - GUT * (rows.length - 1)
    const sc = free / nat.reduce((t, h) => t + h, 0)
    const hs = nat.map((h) => h * sc)
    // the page is filled, so a picture is cropped a little to its cell: score a split by the least
    // of the pictures that stays visible (1 = the whole picture)
    let worst = 1, small = Infinity
    rows.forEach((r, j) => {
      const S = r.reduce((t, k) => t + asp[k], 0)
      r.forEach((k) => { const cw = ((W - GAPX * (r.length - 1)) * asp[k]) / S, ca = cw / hs[j]; worst = Math.min(worst, Math.min(ca / asp[k], asp[k] / ca)); small = Math.min(small, cw * hs[j]) })
    })
    // a split that keeps every picture at least 72% visible wins; among those, the one whose smallest
    // cell is biggest. If none can, the least cropped split
    const score = worst >= 0.72 ? 1e9 + small : worst * 1e3
    if (!best || score > best.score) best = { rows, hs, score }
  }
  return best
}
const star = (() => { const p = []; for (let k = 0; k < 24; k++) { const r = k % 2 ? 38 : 50, a = (k / 24) * Math.PI * 2; p.push(`${(50 + Math.cos(a) * r).toFixed(1)}% ${(50 + Math.sin(a) * r).toFixed(1)}%`) } return `polygon(${p.join(',')})` })()

function Comic({ images, title, onOpen }) {
  const shown = images.slice(0, 6), extra = images.length - 6
  const wrap = useRef(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const aspects = useAspects(shown)
  useEffect(() => {
    const el = wrap.current; if (!el) return
    const read = () => { const r = el.getBoundingClientRect(); setBox((b) => (Math.abs(b.w - r.width) < 0.5 && Math.abs(b.h - r.height) < 0.5 ? b : { w: r.width, h: r.height })) }
    const ro = new ResizeObserver(read)
    ro.observe(el); ro.observe(el.parentElement); addEventListener('resize', read)
    // the book settles to its height a moment after it mounts, so look again
    const t = [60, 400, 1200].map((ms) => setTimeout(read, ms))
    return () => { ro.disconnect(); removeEventListener('resize', read); t.forEach(clearTimeout) }
  }, [])
  const W = Math.max(40, box.w), H = Math.max(40, box.h)
  const asp = shown.map((s) => aspects[s] || 1.6)
  const lay = box.w && box.h ? packRows(asp, W, H) : null
  const cells = []
  if (shown.length === 1 && box.w && box.h) {
    // a lone picture is shown whole, as large as the page lets it be
    const a = asp[0], w = Math.min(W, H * a), h = w / a
    cells.push({ k: 0, x: (W - w) / 2, y: (H - h) / 2, w, h, left: false, right: false })
  } else if (lay) {
    let y = 0
    lay.rows.forEach((r, j) => {
      const S = r.reduce((t, k) => t + asp[k], 0), room = W - GAPX * (r.length - 1)
      let x = 0
      r.forEach((k, q) => { const w = (room * asp[k]) / S; cells.push({ k, x, y, w, h: lay.hs[j], left: q > 0, right: q < r.length - 1 }); x += w + GAPX })
      y += lay.hs[j] + GUT
    })
  }
  return (
    <div ref={wrap} style={{ flex: '1 1 0', alignSelf: 'stretch', minWidth: 0, minHeight: 0, position: 'relative' }}>
      <div className="pb-sheet" style={{ position: 'absolute', inset: 0, visibility: cells.length ? 'visible' : 'hidden' }}>
        {cells.map((c) => {
          const sl = Math.min(SLANT, c.w * 0.06) // how far the slanted gutters lean
          const T = BORDER
          const poly = (inset) => {
            const L = c.left ? sl : 0, R = c.right ? sl : 0
            return `polygon(${L + inset}px ${inset}px, ${c.w - inset}px ${inset}px, ${c.w - R - inset}px ${c.h - inset}px, ${inset}px ${c.h - inset}px)`
          }
          const k = c.k
          return (
            <button key={shown[k]} type="button" className="pb-cell" onClick={onOpen} aria-label={`${title}, picture ${k + 1} of ${images.length}. Open the whole story`}
              style={{ left: c.x, top: c.y, width: c.w, height: c.h, clipPath: poly(0) }}>
              <span className="in" style={{ inset: 0, clipPath: poly(T) }}>
                <img src={shown[k]} alt="" loading="lazy" style={{ objectFit: 'cover', objectPosition: 'top center' }} />
                <span className="tone" />
                {/* the print: the page's grain and the fall into the gutter, drawn in page coordinates so
                    every picture on the sheet shades as one continuous surface */}
                <span className="pb-print" aria-hidden="true" style={{ backgroundSize: `${W}px ${H}px, ${W}px ${H}px, ${W}px ${H}px, 240px 240px`, backgroundPosition: `${-c.x}px ${-c.y}px, ${-c.x}px ${-c.y}px, ${-c.x}px ${-c.y}px, 0 0` }} />
              </span>
              {k === shown.length - 1 && extra > 0 && (
                <span style={{ position: 'absolute', right: 6, bottom: 6, width: 78, height: 78, display: 'grid', placeItems: 'center', background: '#1b1510', clipPath: star, color: '#fffefa', fontFamily: HAND, fontWeight: 700, fontSize: 19, lineHeight: 1, textAlign: 'center', pointerEvents: 'none' }}>+{extra}<br />more</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function ProjectBook({ items, onOpen }) {
  const [i, setI] = useState(0)
  const [spread, setSpread] = useState(0) // which spread of the open book is showing: 0 is the picture and the first page of the story
  const [flip, setFlip] = useState(null) // a page being turned: { d: +1 forward / -1 back, on: has the turn started }
  const [dims, setDims] = useState({ w: 0, h: 0, n: 1 }) // the size of a page of text, and how many pages the story needs
  const [fonts, setFonts] = useState(0)
  const box = useRef(null), meas = useRef(null), colsRef = useRef(null), timers = useRef([])
  const cur = items[Math.min(i, items.length - 1)]
  const color = LEATHERS[i % LEATHERS.length]
  const gap = items.length > 12 ? 3 : 6
  // each spine is as tall as the column allows, between 30 and 56 px
  const [vh, setVh] = useState(() => (typeof innerHeight === 'number' ? innerHeight : 900))
  useEffect(() => { const f = () => setVh(innerHeight); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const spineH = Math.round(Math.min(56, Math.max(30, (vh - 250) / Math.max(1, items.length) - gap)))

  const lastSpread = Math.floor(dims.n / 2)
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const choose = (n) => { if (n === i || n < 0 || n >= items.length) return; clear(); setFlip(null); setSpread(0); setI(n) }
  // turn to the next (+1) or previous (-1) spread: the leaf swings over, then the book is at rest on the new one
  const go = (d) => {
    const t = spread + d
    if (flip || t < 0 || t > lastSpread) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setSpread(t); return }
    setFlip({ d, on: false })
    timers.current.push(setTimeout(() => setFlip({ d, on: true }), 40))
    timers.current.push(setTimeout(() => { setSpread(t); setFlip(null) }, 900))
  }
  useEffect(() => clear, [])
  useEffect(() => { box.current?.focus({ preventScroll: true }) }, [])
  // the size of a page of text
  useEffect(() => {
    const el = meas.current; if (!el) return
    const read = () => setDims((d) => (Math.abs(d.w - el.clientWidth) < 1 && Math.abs(d.h - el.clientHeight) < 1 ? d : { ...d, w: el.clientWidth, h: el.clientHeight }))
    const ro = new ResizeObserver(read); ro.observe(el); read()
    document.fonts?.ready.then(() => setFonts((f) => f + 1))
    return () => ro.disconnect()
  }, [])
  // how many pages the story takes: set in columns the height of a page, count the columns
  useEffect(() => {
    const el = colsRef.current; if (!el || !dims.w) return
    const n = Math.max(1, Math.round((el.scrollWidth + GAP_COL) / (dims.w + GAP_COL)))
    setDims((d) => (d.n === n ? d : { ...d, n }))
    setSpread((sp) => Math.min(sp, Math.floor(n / 2)))
  }, [dims.w, dims.h, cur, fonts])
  const keys = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); choose(i + 1) } else if (e.key === 'ArrowUp') { e.preventDefault(); choose(i - 1) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(1) } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
  }
  const pics = useMemo(() => (cur?.images?.length ? cur.images : cur?.image ? [cur.image] : []), [cur])
  const tools = useMemo(() => (cur?.stack || []).filter(Boolean), [cur])

  if (!cur) return null

  // ---- the pages ----
  // The text of a project is one running story (notes, tools, what it shows, links) set in columns
  // as tall as a page, so whatever does not fit on the first page carries on to the next, like a
  // printed book. Every page shows one column of it. The picture page is always the first left page.
  const picture = (
    <div className="pb-page left">
      <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', alignItems: 'stretch', justifyContent: 'center' }}>
        {pics.length
          ? <Comic images={pics} title={cur.title} onOpen={() => onOpen?.(cur)} />
          : <div style={{ width: '70%', aspectRatio: '4 / 3', background: color, display: 'grid', placeItems: 'center', color: '#ecd08a', fontFamily: HAND, fontSize: 'clamp(28px, 3.4vw, 44px)', fontWeight: 700, boxShadow: 'inset 0 0 0 5px rgba(0,0,0,.2), inset 0 0 0 7px rgba(236,208,138,.5)' }}>{cur.title}</div>}
      </div>
      <div className="pb-chapter-foot"><span>{cur.subtitle || kindOf(cur)}</span><span>1</span></div>
    </div>
  )
  const story = (
    <>
      <p className="pb-page-kicker">Project notes{cur.soon ? ' · coming soon' : ''}</p>
      <h3 className="pb-page-title">{cur.title}</h3>
      <p className="pb-copy" style={{ whiteSpace: 'pre-line' }}>{(cur.description || cur.subtitle || 'A selected project from the portfolio.').trim()}</p>
      {tools.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <hr className="pb-page-rule" />
          <p className="pb-page-kicker" style={{ marginTop: 12 }}>Tools in the kit</p>
          <ul className="pb-tool-list">{tools.map((t) => <li key={t} className="pb-tool">{t}</li>)}</ul>
        </div>
      )}
      <div style={{ marginTop: 16 }}>
        <hr className="pb-page-rule" />
        <p className="pb-page-kicker" style={{ marginTop: 12 }}>Where it fits</p>
        <p className="pb-copy" style={{ marginTop: 6 }}>Filed in <strong>{kindOf(cur).toLowerCase()}</strong>.{cur.subtitle ? ` ${cur.subtitle}.` : ''}</p>
      </div>
      {cur.tags?.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <hr className="pb-page-rule" />
          <p className="pb-page-kicker" style={{ marginTop: 12 }}>What this project shows</p>
          <ul className="pb-tool-list">{cur.tags.map((t) => <li key={t} className="pb-tool">{t}</li>)}</ul>
        </div>
      )}
      <div style={{ marginTop: 16 }}>
        <hr className="pb-page-rule" />
        <p className="pb-page-kicker" style={{ marginTop: 12 }}>Take a closer look</p>
      </div>
      {cur.demo && (
        <a className="pb-link-card" href={cur.demo} target="_blank" rel="noreferrer">
          <span><span className="pb-link-name">View it live</span><span className="pb-link-note">Open the working project</span></span><Out size={20} />
        </a>
      )}
      {cur.github && (
        <a className="pb-link-card" href={cur.github} target="_blank" rel="noreferrer">
          <span><span className="pb-link-name">Read the source</span><span className="pb-link-note">Code and implementation notes</span></span><Out size={20} />
        </a>
      )}
      {!cur.demo && !cur.github && (
        <p className="pb-copy" style={{ marginTop: 6 }}>{cur.soon ? 'This chapter is still being written. Check back soon.' : 'There is no public link for this one, but I am happy to walk you through it.'}</p>
      )}
      <button type="button" className="pb-turn" style={{ marginTop: 14 }} onClick={() => onOpen?.(cur)}>Open full case study <Out size={15} /></button>
    </>
  )
  // one page of the story: a window onto column `k`
  const flowPage = (side, k, no, visible = true) => {
    return (
      <div className={`pb-page txt ${side}`} {...(visible ? {} : { inert: true })}>
        <div className="pb-win">
          {dims.w > 0 && k >= 0 && k < dims.n && (
            <div className="pb-cols" style={{ width: dims.w, height: dims.h, columnWidth: dims.w, columnGap: GAP_COL, transform: `translateX(${-k * (dims.w + GAP_COL)}px)` }}>{story}</div>
          )}
        </div>
        {k < dims.n && <div className="pb-foot">
          <span>{side === 'left' ? `${no} · ${cur.title}` : `${cur.title} · ${no}`}</span>
          {side === 'right' && k + 1 < dims.n && <button type="button" className="pb-turn" onClick={() => go(1)}>Next page <span aria-hidden="true">→</span></button>}
          {side === 'left' && <button type="button" className="pb-turn" onClick={() => go(-1)}><span aria-hidden="true">←</span> Previous page</button>}
        </div>}
      </div>
    )
  }
  const Lp = (n, vis) => (n === 0 ? picture : flowPage('left', 2 * n - 1, 2 * n + 1, vis))
  const Rp = (n, vis) => flowPage('right', 2 * n, 2 * n + 2, vis)
  const dir = flip?.d || 0
  const leftNo = dir < 0 ? spread - 1 : spread
  const rightNo = dir > 0 ? spread + 1 : spread

  return (
    <div ref={box} tabIndex={0} onKeyDown={keys} aria-label="Projects in this section" className="pb-layout outline-none">
      <style>{css}</style>

      {/* the track of books: a pile seen from the spines, the open one drawn out of it */}
      <nav aria-label="Projects" className="pb-track order-2 md:order-1" style={{ display: 'flex', flexDirection: 'column', gap: 0, position: 'relative' }}>
        <BookTrack3D items={items} colors={LEATHERS} active={i} thickness={spineH} gap={gap} onPick={choose} />
        {/* the same list as real buttons, for the keyboard and screen readers */}
        <div className="pb-accessible-projects">
          {items.map((p, n) => <button key={`${p.id || p.title}-${n}`} type="button" aria-current={n === i} onClick={() => choose(n)}>{p.title}</button>)}
        </div>
        <p style={{ marginTop: 8, fontSize: 11, letterSpacing: '0.14em', color: '#6b665f' }}>{String(i + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}</p>
      </nav>

      {/* the open book */}
      <div className="order-1 md:order-2" style={{ display: 'grid', placeItems: 'start center', minHeight: 0 }}>
        <div className="pb-book-shell">
          <div className="pb-book" style={{ position: 'relative', padding: 'clamp(10px, 1.4vw, 18px)', borderRadius: 16, background: `linear-gradient(135deg, rgba(255,255,255,.14), rgba(0,0,0,.28)), ${color}`, boxShadow: '0 30px 40px -22px rgba(30,16,4,.65), 0 0 0 1px rgba(0,0,0,.35), inset 0 0 0 2px rgba(236,208,138,.4)', transition: 'background .5s' }}>
            {/* the stack of page edges, either side */}
            <div className="pb-spread">
              {/* page measure: an unseen page of the same size, so the story can be set in columns to fit */}
              <div aria-hidden="true" {...{ inert: true }} style={{ position: 'absolute', right: 0, top: 0, width: '50%', height: '100%', visibility: 'hidden', pointerEvents: 'none' }}>
                <div className="pb-page txt right">
                  <div className="pb-win" ref={meas}>
                    <div ref={colsRef} className="pb-cols" style={{ width: dims.w, height: dims.h, columnWidth: dims.w || undefined, columnGap: GAP_COL }}>{story}</div>
                  </div>
                </div>
              </div>
              {/* base left page */}
              <div style={{ position: 'absolute', left: 0, top: 0, width: '50%', height: '100%' }}>
                <div key={`${i}-L${leftNo}`} style={{ position: 'absolute', inset: 0, animation: leftNo === 0 ? 'pb-in .5s ease both' : undefined }}>{Lp(leftNo)}</div>
              </div>
              {/* base right page */}
              <div style={{ position: 'absolute', right: 0, top: 0, width: '50%', height: '100%' }}>
                <div key={`${i}-R${rightNo}`} style={{ position: 'absolute', inset: 0 }}>{Rp(rightNo)}</div>
              </div>
              {/* the turning leaf, only while a page is being turned: front is the old right page, back the next left */}
              {flip && (
                <div className="pb-leaf" style={{ transform: `rotateY(${flip.on === (dir > 0) ? -180 : 0}deg)` }}>
                  <div className="pb-face front">{Rp(dir > 0 ? spread : spread - 1)}</div>
                  <div className="pb-face back">{Lp(dir > 0 ? spread + 1 : spread)}</div>
                </div>
              )}
              {/* click either outer edge to turn the page: forward on the right, back on the left. At the
                  first page the left edge goes to the previous project, at the last the right edge to the next */}
              <button type="button" className="pb-edge l" aria-label={spread ? 'Previous page' : 'Previous project'} hidden={!spread && i === 0} onClick={() => (spread ? go(-1) : choose(i - 1))}><span aria-hidden="true">‹</span></button>
              <button type="button" className="pb-edge r" aria-label={spread < lastSpread ? 'Next page' : 'Next project'} hidden={spread >= lastSpread && i === items.length - 1} onClick={() => (spread < lastSpread ? go(1) : choose(i + 1))}><span aria-hidden="true">›</span></button>
              {/* the gutter */}
              <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 26, marginLeft: -13, pointerEvents: 'none', background: 'linear-gradient(90deg, transparent, rgba(60,32,10,.35) 46%, rgba(60,32,10,.5) 50%, rgba(60,32,10,.35) 54%, transparent)' }} />
            </div>
          </div>
        </div>
      </div>
      <style>{'@keyframes pb-in { from { opacity: 0 } to { opacity: 1 } } @media (prefers-reduced-motion: reduce) { * { animation-duration: .01ms !important } }'}</style>
    </div>
  )
}
