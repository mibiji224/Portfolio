import { useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { hand } from '../lib/hand'

const GRAPHITE = '#57534f'

// ---- the pencil line: a loose, looping scribble from one heading to the next -----------------
const offsetPos = (el) => { let x = 0, y = 0; for (let n = el; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop } return { x, y } }

// Catmull-Rom through the points, as cubic Beziers
function smooth(pts) {
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d
}
const loop = (cx, cy, r, from = -Math.PI / 2) => Array.from({ length: 9 }, (_, i) => { const a = from + (i / 8) * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.1] })

// from A (where the last heading's underline ended) to T (where the next heading begins): flick out
// to the margin, wander down it with the odd curlicue, then sweep back in above the heading
function link(A, T, xm, seed) {
  const pts = [[A.x, A.y], [A.x + 60, A.y + 14], [(A.x + xm) / 2, A.y + 34], [xm - 30, A.y + 74]]
  let y = A.y + 120, k = 0, lastLoop = A.y
  while (y < T.y - 210) {
    const x = xm + Math.sin(k * 1.7 + seed) * 8
    pts.push([x, y])
    if (y - lastLoop > 520 && y < T.y - 330) { pts.push(...loop(x - 15, y + 10, 15, 0)); lastLoop = y; y += 40 }
    y += 48; k += 1
  }
  pts.push([xm - 6, T.y - 170], [xm - 70, T.y - 104], [(xm + T.x) / 2, T.y - 74 + Math.sin(seed) * 8], [T.x + 280, T.y - 56], [T.x + 120, T.y - 50], [T.x + 36, T.y - 42])
  pts.push(...loop(T.x - 6, T.y - 22, 11, -Math.PI / 3).slice(0, 7), [T.x + 2, T.y + 2])
  return smooth(pts)
}

// Page-wide overlay (pointer events off): one pencil stroke per heading, drawn as the visitor scrolls,
// with the pencil tip at its leading end. When a stroke arrives, the heading is written out.
export default function Scribble({ rootRef }) {
  const [geo, setGeo] = useState({ h: 0, links: [] })
  const pathRefs = useRef([])
  const tip = useRef(null)
  const lens = useRef([])

  const measure = () => {
    const main = rootRef.current
    if (!main) return
    const titles = [...main.querySelectorAll('.hand')]
    const intro = document.getElementById('top')
    if (!titles.length || !intro) return
    const vw = main.clientWidth
    const xm = Math.min(vw - 22, (vw + 1152) / 2 + 40)
    const top = offsetPos(main).y
    const rel = (el) => { const p = offsetPos(el); return { x: p.x, y: p.y - top } }
    const aIntro = { x: vw / 2, y: intro.offsetTop + intro.offsetHeight - top - 40 }
    const links = []
    let A = aIntro
    titles.forEach((el, i) => {
      const svg = el.querySelector('svg'), under = el.querySelector('.hand-underline')
      // (SVG elements have no offsetLeft/offsetTop, so measure the HTML span around the drawing)
      const vb = svg.viewBox.baseVal, sw = el.offsetWidth, sh = el.offsetHeight
      const o = rel(el)
      const T = { x: o.x - 4, y: o.y + sh * 0.4 }
      links.push({ d: link(A, T, xm, i * 1.9 + 1), ay: A.y, ty: T.y, i })
      // where this heading's underline ends, in page coordinates
      const end = under.getPointAtLength(under.getTotalLength())
      A = { x: o.x + ((end.x - vb.x) / vb.width) * sw, y: o.y + ((end.y - vb.y) / vb.height) * sh }
      el.dataset.hand = i
    })
    setGeo({ h: main.scrollHeight, links })
  }

  // (the page's <main> only gets its ref after its children's layout effects, so wait for a plain effect)
  useEffect(() => {
    measure()
    const main = rootRef.current
    const again = () => measure()
    ScrollTrigger.addEventListener('refresh', again)
    window.addEventListener('resize', again)
    window.addEventListener('load', again)
    const ro = new ResizeObserver(again)
    ro.observe(main)
    return () => { ScrollTrigger.removeEventListener('refresh', again); window.removeEventListener('resize', again); window.removeEventListener('load', again); ro.disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // draw the strokes to match the scroll
  useEffect(() => {
    lens.current = pathRefs.current.map((p) => (p ? p.getTotalLength() : 0))
    let raf = 0
    const update = () => {
      raf = 0
      const vh = window.innerHeight, sy = window.scrollY
      let active = -1, ap = 0
      geo.links.forEach((l, k) => {
        const p = pathRefs.current[k]; if (!p) return
        const len = lens.current[k] || p.getTotalLength()
        // the first stroke starts with the first scroll; the rest set off once the heading above is written
        const raw = k === 0 ? sy / Math.max(1, l.ty - vh * 0.9) : (sy + vh * 0.9 - l.ay) / Math.max(1, l.ty - l.ay)
        const prog = (k === 0 || hand.isDone(k - 1)) ? Math.max(0, Math.min(1, raw)) : 0
        p.style.strokeDasharray = `${len}`
        p.style.strokeDashoffset = `${len * (1 - prog)}`
        if (prog > 0 && prog < 1) { active = k; ap = prog }
      })
      const t = tip.current
      if (t) {
        if (active >= 0) {
          const p = pathRefs.current[active], pt = p.getPointAtLength(ap * (lens.current[active] || p.getTotalLength()))
          t.setAttribute('transform', `translate(${pt.x} ${pt.y})`); t.setAttribute('opacity', '1')
        } else t.setAttribute('opacity', '0')
      }
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', kick, { passive: true })
    const off = hand.subscribe(kick)
    return () => { window.removeEventListener('scroll', kick); off(); cancelAnimationFrame(raf) }
  }, [geo])

  return (
    <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0" style={{ width: '100%', height: geo.h, overflow: 'visible', zIndex: 4 }}>
      {geo.links.map((l, k) => (
        <path key={`${l.i}-${l.d.length}`} ref={(el) => { pathRefs.current[k] = el }} d={l.d} fill="none" stroke={GRAPHITE} strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <g ref={tip} opacity="0">
        <path d="M0 0 L12 -18" stroke={GRAPHITE} strokeWidth="3" strokeLinecap="round" />
        <path d="M0 0 L2.8 -4.2" stroke="#1f1d1a" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  )
}
