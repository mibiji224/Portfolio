import { useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { hand } from '../lib/hand'
import { intro } from '../lib/intro'
import { pencilLine } from '../lib/pencilLine'

// graphite: a cool mid-grey, lighter than the near-black text so the two never blend
const GRAPHITE = '#7b7f8a'
const LEAD = '#5a5d66'

const offsetPos = (el) => { let x = 0, y = 0; for (let n = el; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop } return { x, y } }
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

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

// A simple, freely drawn line from A (where the last heading's underline ended) to T (where the
// next heading's first letter starts). It sweeps out to the far side of the page and back in one
// long S, with a single loop-the-loop somewhere along it, and a faint tremor so it reads as a hand
// and not a ruler. The loop is a cycloid segment: u = a*t - B*sin(t), v = B*(1 + cos(t)).
function link(A, T, vw, i) {
  const dir = i % 2 ? -1 : 1
  const L = Math.hypot(T.x - A.x, T.y - A.y)
  const c1 = { x: vw - 70, y: A.y + L * 0.27 }
  const c2 = { x: 70, y: T.y - L * 0.27 }
  const base = [], N = 220
  for (let k = 0; k <= N; k++) {
    const s = k / N, u = 1 - s
    base.push({ x: u ** 3 * A.x + 3 * u * u * s * c1.x + 3 * u * s * s * c2.x + s ** 3 * T.x, y: u ** 3 * A.y + 3 * u * u * s * c1.y + 3 * u * s * s * c2.y + s ** 3 * T.y })
  }
  const cum = [0]; for (let k = 1; k <= N; k++) cum.push(cum[k - 1] + Math.hypot(base[k].x - base[k - 1].x, base[k].y - base[k - 1].y))
  const total = cum[N]
  const at = (len) => { // point and normal at a distance along the base
    const d = Math.max(0, Math.min(total, len))
    let k = 1; while (k < N && cum[k] < d) k++
    const f = (d - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]), p0 = base[k - 1], p1 = base[k]
    const tx = p1.x - p0.x, ty = p1.y - p0.y, m = Math.hypot(tx, ty) || 1
    return { x: p0.x + tx * f, y: p0.y + ty * f, nx: -ty / m, ny: tx / m }
  }
  const B = 50, Lw = 2 * Math.PI * B * 0.78 // the loop: B is its size, Lw the stretch of line it uses
  const u0 = total * (0.46 + (i % 3) * 0.05)
  const tremor = (u) => 4 * Math.sin(u / 85 + i * 1.7) * smoothstep(0, 120, u) * (1 - smoothstep(total - 120, total, u))
  const pts = []
  const put = (u, v) => { const p = at(u); pts.push([p.x + p.nx * v, p.y + p.ny * v]) }
  for (let u = 0; u < u0 - Lw / 2; u += 30) put(u, tremor(u))
  for (let k = 0; k <= 16; k++) {
    const ph = -Math.PI + (k / 16) * 2 * Math.PI
    put(u0 + (Lw / (2 * Math.PI)) * ph - B * Math.sin(ph), dir * B * (1 + Math.cos(ph)) * 0.95)
  }
  for (let u = u0 + Lw / 2 + 30; u < total - 20; u += 30) put(u, tremor(u))
  pts.push([T.x, T.y])
  return smooth(pts)
}

// A page-wide pencil line, BEHIND the content (it is the first thing in <main>, so the sections and
// their pictures paint over it): one cursive, looping stroke per heading, drawn as the visitor
// scrolls, with the pencil tip at its leading end. When a stroke arrives, the heading is written.
export default function Scribble({ rootRef }) {
  const [geo, setGeo] = useState({ h: 0, links: [] })
  const pathRefs = useRef([])
  const pathRefs2 = useRef([])
  const tip = useRef(null)
  const lens = useRef([])
  const frac = useRef([]) // how much of each line has been drawn, kept across re-measures

  const measure = () => {
    const main = rootRef.current
    if (!main) return
    const titles = [...main.querySelectorAll('.hand')]
    const intro = document.getElementById('top')
    if (!titles.length || !intro) return
    const vw = main.clientWidth
    const top = offsetPos(main).y
    const rel = (el) => { const p = offsetPos(el); return { x: p.x, y: p.y - top } }
    let A = { x: vw / 2, y: intro.offsetTop + intro.offsetHeight - top - 40 }
    const links = []
    titles.forEach((el, i) => {
      const svg = el.querySelector('svg'), under = el.querySelector('.hand-underline')
      // (SVG elements have no offsetLeft/offsetTop, so measure the HTML span around the drawing)
      const vb = svg.viewBox.baseVal, sw = el.offsetWidth, sh = el.offsetHeight
      const o = rel(el)
      // the line ends exactly where the pen will start writing this heading: the first point of its first letter
      const first = el.querySelector('.hand-m').getPointAtLength(0)
      const T = { x: o.x + ((first.x - vb.x) / vb.width) * sw, y: o.y + ((first.y - vb.y) / vb.height) * sh }
      links.push({ d: link(A, T, vw, i), ay: A.y, ty: T.y, i })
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

  // Draw the strokes in real time, like a hand: each one sets off when the heading above has been
  // written and moves at a pen's pace (so it takes a few seconds to cross the page), never faster
  // than that however fast the visitor scrolls. It also never draws below the bottom of the screen:
  // if the visitor has not scrolled far enough, the pencil waits for them. When it reaches the next
  // heading it hands the pen over, and that heading is written.
  useEffect(() => {
    lens.current = pathRefs.current.map((p) => (p ? p.getTotalLength() : 0))
    hand.linking = geo.links.length > 0
    let raf = 0, last = 0
    const SPEED = 560 // pixels of line per second
    const apply = (k, f) => {
      const len = lens.current[k]
      for (const q of [pathRefs.current[k], pathRefs2.current[k]]) { if (!q) continue; q.style.strokeDasharray = `${len}`; q.style.strokeDashoffset = `${len * (1 - f)}` }
    }
    const tick = (now) => {
      raf = 0
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now
      const vh = window.innerHeight, sy = window.scrollY, limit = sy + vh * 0.94
      let active = -1, busy = false
      geo.links.forEach((l, k) => {
        const p = pathRefs.current[k]; if (!p) return
        const len = lens.current[k]
        let f = frac.current[k] || 0
        if (hand.isLinked(k) && f < 1) f = 1 // its heading is already written: the line is simply there
        const go = f < 1 && (k === 0 ? (intro.done && sy > 12) : hand.isDone(k - 1))
        if (go) {
          const next = Math.min(1, f + (SPEED * dt) / Math.max(1, len))
          const pt = p.getPointAtLength(next * len)
          if (pt.y <= limit) {
            // the pencil is down and moving: its direction is read off the line itself
            const a2 = p.getPointAtLength(Math.min(1, next + 0.004) * len)
            f = next; pencilLine.touch(0.85, Math.atan2(a2.y - pt.y, a2.x - pt.x))
          } // otherwise the pencil waits at the edge of the screen, silent
          busy = true; active = k
        }
        frac.current[k] = f
        apply(k, f)
        if (f >= 1 && !hand.isLinked(k)) hand.markLinked(k)
      })
      const tp = tip.current
      if (tp) {
        if (active >= 0 && (frac.current[active] || 0) < 1) {
          const p = pathRefs.current[active], pt = p.getPointAtLength((frac.current[active] || 0) * lens.current[active])
          tp.setAttribute('transform', `translate(${pt.x} ${pt.y})`); tp.setAttribute('opacity', '1')
        } else tp.setAttribute('opacity', '0')
      }
      if (busy && !raf) raf = requestAnimationFrame(tick)
    }
    const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } }
    kick()
    window.addEventListener('scroll', kick, { passive: true })
    const off = hand.subscribe(kick), offIntro = intro.subscribe(kick)
    return () => { window.removeEventListener('scroll', kick); off(); offIntro(); cancelAnimationFrame(raf); hand.linking = false }
  }, [geo])

  return (
    <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0" style={{ width: '100%', height: geo.h, overflow: 'visible', zIndex: 0 }}>
      <defs>
        {/* pencil on paper: the line breaks up into graphite grain and its edge wavers a little */}
        <filter id="pencil-grain" x="-5%" y="-2%" width="110%" height="104%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="5" result="wob" />
          <feDisplacementMap in="SourceGraphic" in2="wob" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="9" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.6 -0.75" result="speck" />
          <feComposite in="rough" in2="speck" operator="in" />
        </filter>
      </defs>
      <g filter="url(#pencil-grain)">
        {geo.links.map((l, k) => (
          <g key={`${l.i}-${l.d.length}`}>
            {/* a broad, soft pass and a thin, darker pass laid just beside it, like a pencil gone over twice */}
            <path ref={(el) => { pathRefs.current[k] = el }} d={l.d} fill="none" stroke={GRAPHITE} strokeOpacity="0.85" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <path ref={(el) => { pathRefs2.current[k] = el }} d={l.d} transform="translate(0.9 0.7)" fill="none" stroke={LEAD} strokeOpacity="0.55" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
      </g>
      <g ref={tip} opacity="0">
        <path d="M0 0 L13 -20" stroke="#b98b4e" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M0 0 L3 -4.6" stroke={LEAD} strokeWidth="4.2" strokeLinecap="round" />
        <path d="M11 -17 L14.5 -22.5" stroke="#d9a7a0" strokeWidth="4.2" strokeLinecap="round" />
      </g>
    </svg>
  )
}
