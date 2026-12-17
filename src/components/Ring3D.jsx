import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import ScrollDots from './ScrollDots'
import useTilt, { TILT } from '../hooks/useTilt'
import { sfx } from '../lib/sound'

/*
 * A scroll-driven 3D ring of cards (the "Selected Work" scene from the first version of this
 * site), now with every card built as a stretched painting canvas that has real thickness.
 *
 *  - The component is a tall wrapper holding a sticky stage. Scrolling the wrapper turns the
 *    ring under a 1400px perspective (1000px on phones).
 *  - Cards sit on the far side of a cylinder and face inward, zigzagging up and down so
 *    neighbours never overlap. They fade out past the edge of a ~66 degree arc, so about
 *    three are visible at a time.
 *  - The whole ring takes at most ~3 screens of scrolling, however many cards.
 *  - A card is a small 3D object: a front face (the painted surface, `renderCard`), a back,
 *    and four sides, so as the ring turns you see the edge of the stretcher bars.
 */

const SPACING_DESKTOP = 46 // degrees between neighbouring cards
const SPACING_PHONE = 40
const VISIBLE = 66 // degrees either side of the front that stay visible
const GESSO = '#f8f5ed'

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const usePhone = () => {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640)
  useEffect(() => {
    const on = () => setPhone(window.innerWidth < 640)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return phone
}

// One canvas on the ring. Scroll places it on the cylinder; hovering adds the mouse tilt on top.
// Fading is applied to each face, not the card: an element with opacity below 1 is flattened,
// which would squash the sides into the front.
function RingCard({ dims, depth, visible, away, spacing, calm, base, angle, zig, fade, ariaLabel, onOpen, children }) {
  const { ref, tilt, active, bind } = useTilt()
  const { width: W, height: H } = dims
  const D = depth
  const side = { position: 'absolute', opacity: fade, backfaceVisibility: 'hidden' }
  return (
    <div
      ref={ref}
      role="button"
      tabIndex={visible && away < spacing / 2 + 1 ? 0 : -1}
      aria-label={ariaLabel}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen()
        }
      }}
      {...bind}
      className="absolute cursor-pointer focus-visible:outline-none"
      style={{
        width: W,
        height: H,
        marginLeft: -W / 2,
        marginTop: -H / 2,
        transformStyle: 'preserve-3d',
        transform: `rotateY(${angle}deg) translateZ(${-base.radius}px) translateY(${zig}px) ${tilt}`,
        zIndex: Math.round(100 - away),
        visibility: visible ? 'visible' : 'hidden',
        pointerEvents: visible ? 'auto' : 'none',
        willChange: active ? 'transform' : undefined,
        transition: calm ? 'none' : `transform ${active ? `${TILT.speed}ms ${TILT.easing}` : '0.15s ease-out'}`,
      }}
    >
      {/* front: the painted surface */}
      <div style={{ position: 'absolute', inset: 0, transform: `translateZ(${D / 2}px)`, opacity: fade, backfaceVisibility: 'hidden', overflow: 'hidden', background: GESSO, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.7), inset 0 0 24px rgba(87,83,79,0.18)' }}>
        {children}
        {/* the linen weave, multiplied over everything, so even the picture looks painted on canvas */}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" style={{ mixBlendMode: 'multiply', opacity: 0.45 }}>
          <rect width="100%" height="100%" fill="#fff" filter="url(#canvas-weave)" />
        </svg>
      </div>
      {/* back and the four sides: the canvas wrapped round its stretcher bars */}
      <div style={{ ...side, inset: 0, transform: `translateZ(${-D / 2}px) rotateY(180deg)`, background: '#cfc8b4' }} />
      <div style={{ ...side, top: 0, left: W - D / 2, width: D, height: H, transform: 'rotateY(90deg)', background: 'linear-gradient(90deg, #cfc8b4, #e8e2d1)' }} />
      <div style={{ ...side, top: 0, left: -D / 2, width: D, height: H, transform: 'rotateY(-90deg)', background: 'linear-gradient(90deg, #e8e2d1, #d9d2bf)' }} />
      <div style={{ ...side, left: 0, top: -D / 2, width: W, height: D, transform: 'rotateX(90deg)', background: 'linear-gradient(180deg, #ece6d6, #ddd6c3)' }} />
      <div style={{ ...side, left: 0, top: H - D / 2, width: W, height: D, transform: 'rotateX(-90deg)', background: 'linear-gradient(180deg, #c9c2ae, #bdb5a0)' }} />
    </div>
  )
}

export default function Ring3D({ items, getKey, renderCard, onOpen, label, hint = 'Scroll to turn the ring. Click a project to open it.', size }) {
  const phone = usePhone()
  const calm = reduced()
  const wrapRef = useRef(null)
  const stageRef = useRef(null)
  const [position, setPosition] = useState(0) // which card is at the front, as a fraction
  const count = items.length

  const base = phone
    ? { width: 290, height: 380, lift: 44, depth: 16, ...size?.phone }
    : { width: 600, height: 420, lift: 70, depth: 26, ...size?.desktop }
  // The ring's radius follows the card width, so the gap between neighbours stays a little
  // over half a card however big the cards are: close, but never touching.
  base.radius = size?.[phone ? 'phone' : 'desktop']?.radius ?? Math.round(base.width * (phone ? 1.5 : 1.4))
  const SPACING = phone ? SPACING_PHONE : SPACING_DESKTOP
  const perspective = phone ? 1000 : 1400
  // As tall as the cards need (the card, plus how far the zigzag takes it, plus room for the
  // dots and for a hovered card's tilt to grow), but never taller than the screen allows.
  const STAGE = `min(${base.height + base.lift * 2 + 40}px, calc(100dvh - 13rem))`
  const HEAD = 44
  // However many cards there are, the ring never takes more than ~3 screens to turn.
  const perCard = count > 1 ? Math.min(34, 280 / (count - 1)) : 0

  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const stage = stageRef.current
    if (!wrap || !stage) return undefined
    let queued = false
    const update = () => {
      queued = false
      const stuckAt = parseFloat(getComputedStyle(stage).top) || 0
      const travel = wrap.offsetHeight - stage.offsetHeight
      if (travel <= 0) return setPosition(0)
      const progress = Math.max(0, Math.min(1, (stuckAt - wrap.getBoundingClientRect().top) / travel))
      return setPosition(progress * (count - 1))
    }
    const queue = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(update)
    }
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    update()
    return () => {
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
    }
  }, [count, phone])

  // a soft tick each time a new project comes to the front
  const front = Math.round(position)
  const lastFront = useRef(front)
  useEffect(() => {
    if (front !== lastFront.current) { lastFront.current = front; sfx.tick() }
  }, [front])

  if (!count) return null

  // `centers` is how far along the ring (in px) each card's middle sits.
  const ARC_GAP = base.width * 0.14
  const centers = items.map((_, i) => i * (base.width + ARC_GAP))
  const lo = Math.floor(position)
  const hi = Math.min(count - 1, lo + 1)
  const here = centers[lo] + (centers[hi] - centers[lo]) * (position - lo)

  return (
    <div ref={wrapRef} className="relative" style={{ height: `calc(${STAGE} + ${HEAD}px + ${(count - 1) * perCard}dvh)` }}>
      <div ref={stageRef} className="sticky" style={{ top: `max(4.5rem, calc((100dvh - ${STAGE} - ${HEAD}px) / 2))` }}>
        <div style={{ height: HEAD }} className="flex flex-col justify-end pb-3">
          {hint && <p className="text-center text-xs" style={{ color: '#6b665f' }}>{hint}</p>}
        </div>
        <div className="relative overflow-hidden" style={{ height: STAGE, perspective: `${perspective}px`, perspectiveOrigin: '50% 50%' }}>
          <div className="absolute left-1/2 top-[calc(50%-20px)]" style={{ transformStyle: 'preserve-3d', transform: `translateZ(${base.radius * 0.7}px)` }}>
            {items.map((item, i) => {
              const angle = ((here - centers[i]) / base.radius) * (180 / Math.PI)
              const away = Math.abs(angle)
              const visible = away < VISIBLE
              // Every card on the front arc is fully solid; only the ones leaving it fade out.
              const fade = visible ? Math.min(1, (VISIBLE - away) / (VISIBLE - SPACING)) : 0
              // Neighbours zigzag; the card at the front settles toward the middle.
              const zig = (i % 2 === 0 ? -1 : 1) * base.lift * (0.35 + 0.65 * Math.min(1, away / SPACING))
              return (
                <RingCard
                  key={getKey(item, i)}
                  dims={{ width: base.width, height: base.height }}
                  depth={base.depth}
                  visible={visible}
                  away={away}
                  spacing={SPACING}
                  calm={calm}
                  base={base}
                  angle={angle}
                  zig={zig}
                  fade={fade}
                  ariaLabel={label(item)}
                  onOpen={() => onOpen(item, i)}
                >
                  {renderCard(item, i)}
                </RingCard>
              )
            })}
          </div>
          <ScrollDots count={count} position={position} className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2" />
        </div>
      </div>
    </div>
  )
}
