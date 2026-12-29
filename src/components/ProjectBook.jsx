import { useEffect, useMemo, useRef, useState } from 'react'
import { MONO, SANS } from '../lib/fonts'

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
const SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif'
const LEATHERS = ['#7d3d42', '#315a61', '#ad7541', '#3e4d69', '#65734d', '#685174']
const INK = '#2b1d16'
const GILT = '#c9a24e'
const OFFSETS = [0, 7, -4, 9, -2, 5, -6, 3]
const kindOf = (p) => (p.category === 'development' ? 'Software development' : p.category === 'graphics' ? 'Graphics and media' : 'Creative arts')

const Out = ({ size = 18, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', alignSelf: 'center' }}><path d="M7 17 17 7" /><path d="M8 7h9v9" /></svg>
)

const css = `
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
.pb-leaf { position: absolute; z-index: 2; left: 50%; top: 0; width: 50%; height: 100%; transform-origin: left center; transform-style: preserve-3d; backface-visibility: hidden; will-change: transform; transition: transform .82s cubic-bezier(.22,.72,.18,1) }
.pb-face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden }
.pb-face.back { transform: rotateY(180deg) }
.pb-enter { position: absolute; inset: 0; animation: pb-in .42s cubic-bezier(.2,.8,.2,1) both }
.pb-page { position: absolute; inset: 0; padding: clamp(16px, 2.6vw, 34px) clamp(18px, 2.8vw, 40px); display: flex; flex-direction: column; overflow: hidden; color: ${INK}; font-family: ${SANS}; line-height: 1.5;
  background: radial-gradient(ellipse at 50% 40%, #fbf3dd 0%, #f4e8cb 80%, #ebdcb8 100%) }
.pb-page.left { border-radius: 10px 0 0 10px; box-shadow: inset -26px 0 26px -20px rgba(70,40,15,.45) }
.pb-page.right { border-radius: 0 10px 10px 0; box-shadow: inset 26px 0 26px -20px rgba(70,40,15,.45) }
.pb-display { font-family: ${SERIF} }
.pb-scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(70,40,15,.35) transparent; min-height: 0 }
.pb-link { display: flex; align-items: baseline; gap: 10px; padding: 14px 0; border-bottom: 1px solid rgba(70,40,15,.3); color: ${INK}; text-decoration: none; transition: padding .25s, color .2s }
.pb-link:hover { padding-left: 10px; color: #7d3d42 }
.pb-turn { background: none; border: 0; padding: 4px 2px; cursor: pointer; font-family: ${SANS}; font-weight: 500; font-style: normal; font-size: 14px; color: #765828; display: inline-flex; gap: 8px; align-items: center; transition: color .2s, gap .2s }
.pb-turn:hover { color: #7d3d42; gap: 11px }
.pb-turn:focus-visible { outline: 2px solid #1f1d1a; outline-offset: 3px }
@media (prefers-reduced-motion: reduce) { .pb-leaf, .pb-spine, .pb-turn, .pb-link { transition: none } }
`

export default function ProjectBook({ items, onOpen }) {
  const [i, setI] = useState(0)
  const [spread, setSpread] = useState(0) // 0: picture and description; 1: part-of and links
  const box = useRef(null)
  const cur = items[Math.min(i, items.length - 1)]
  const color = LEATHERS[i % LEATHERS.length]
  const gap = items.length > 12 ? 3 : 6
  // each spine is as tall as the column allows, between 30 and 56 px
  const spineH = `clamp(30px, calc((100svh - 330px) / ${Math.max(1, items.length)} - ${gap}px), 56px)`

  const choose = (n) => { if (n === i || n < 0 || n >= items.length) return; setSpread(0); setI(n) }
  const turn = (to) => setSpread(to)
  useEffect(() => { box.current?.focus({ preventScroll: true }) }, [])
  const keys = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); choose(i + 1) } else if (e.key === 'ArrowUp') { e.preventDefault(); choose(i - 1) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); turn(1) } else if (e.key === 'ArrowLeft') { e.preventDefault(); turn(0) }
  }
  const tools = useMemo(() => (cur?.stack || []).filter(Boolean), [cur])

  if (!cur) return null

  // ---- the four pages ----
  const picture = (
    <div className="pb-page left">
      <div style={{ flex: '1 1 auto', minHeight: 0, display: 'grid', placeItems: 'center', padding: '10px 8px' }}>
        {cur.image
          ? <img src={cur.image} alt={`${cur.title}, a screenshot`} style={{ width: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 6, boxShadow: '0 6px 14px -6px rgba(40,24,8,.55), 0 0 0 5px #fdf8ea, 0 0 0 6px rgba(70,40,15,.35)' }} />
          : <div style={{ width: '70%', aspectRatio: '4 / 3', background: color, display: 'grid', placeItems: 'center', color: '#ecd08a', fontSize: 'clamp(22px, 2.6vw, 34px)', fontWeight: 700, boxShadow: 'inset 0 0 0 5px rgba(0,0,0,.2), inset 0 0 0 7px rgba(236,208,138,.5)' }}>{cur.title}</div>}
      </div>
      <div style={{ marginTop: 'clamp(10px, 1.6vw, 18px)', textAlign: 'center' }}>
        <h3 className="pb-display" style={{ fontSize: 'clamp(24px, 2.9vw, 38px)', fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.01em' }}>{cur.title}</h3>
        <p style={{ marginTop: 6, fontStyle: 'italic', fontSize: 'clamp(13px, 1.25vw, 16px)', color: '#6e5a3c' }}>{cur.subtitle || kindOf(cur)}</p>
      </div>
      <p style={{ position: 'absolute', bottom: 10, left: 0, right: 0, textAlign: 'center', fontSize: 13, color: '#8a7550' }}>1</p>
    </div>
  )
  const about = (
    <div className="pb-page right">
      <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#8a7550' }}>{kindOf(cur)}{cur.soon ? ' · coming soon' : ''}</p>
      <div className="pb-scroll" style={{ marginTop: 10, flex: '1 1 auto' }}>
        <p style={{ fontSize: 'clamp(14px, 1.35vw, 18px)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
          <span style={{ float: 'left', fontSize: 'clamp(46px, 5.2vw, 68px)', lineHeight: 0.82, fontWeight: 700, color, margin: '4px 10px 0 0' }}>{(cur.description || cur.subtitle || cur.title).trim()[0]}</span>
          {(cur.description || cur.subtitle || '').trim().slice(1)}
        </p>
        {tools.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <p style={{ fontSize: 'clamp(15px, 1.4vw, 18px)', fontWeight: 700, fontStyle: 'italic', borderBottom: '1px solid rgba(70,40,15,.35)', paddingBottom: 5 }}>Tools used</p>
            <ul style={{ marginTop: 9, columns: tools.length > 5 ? 2 : 1, columnGap: 24, fontSize: 'clamp(13px, 1.2vw, 16px)', lineHeight: 1.75, listStyle: 'none', padding: 0 }}>
              {tools.map((t) => <li key={t} style={{ breakInside: 'avoid' }}><span aria-hidden="true" style={{ color: GILT, marginRight: 9 }}>✦</span>{t}</li>)}
            </ul>
          </div>
        )}
      </div>
      <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="pb-turn" onClick={() => turn(1)}>Turn the page <span aria-hidden="true">→</span></button>
      </div>
    </div>
  )
  const partOf = (
    <div className="pb-page left">
      <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#8a7550' }}>Where it fits</p>
      <h3 className="pb-display" style={{ marginTop: 8, fontSize: 'clamp(22px, 2.5vw, 32px)', fontWeight: 700, lineHeight: 1.1 }}>{cur.title}</h3>
      <div className="pb-scroll" style={{ marginTop: 16, flex: '1 1 auto', fontSize: 'clamp(14px, 1.3vw, 17px)', lineHeight: 1.65 }}>
        <p style={{ fontStyle: 'italic', color: '#6e5a3c' }}>Filed under {kindOf(cur).toLowerCase()}.</p>
        {cur.tags?.length > 0 && (
          <>
            <p style={{ marginTop: 16, fontWeight: 700, borderBottom: '1px solid rgba(70,40,15,.35)', paddingBottom: 4 }}>It shows these services</p>
            <ul style={{ marginTop: 8, listStyle: 'none', padding: 0 }}>
              {cur.tags.map((t) => <li key={t}><span aria-hidden="true" style={{ color: GILT, marginRight: 9 }}>✦</span>{t}</li>)}
            </ul>
          </>
        )}
        <button type="button" className="pb-turn" style={{ marginTop: 20 }} onClick={() => onOpen?.(cur)}>Read the whole story <Out size={15} /></button>
      </div>
      <button type="button" className="pb-turn" style={{ alignSelf: 'flex-start', marginTop: 10 }} onClick={() => turn(0)}><span aria-hidden="true">←</span> Back a page</button>
    </div>
  )
  const links = (
    <div className="pb-page right">
      <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#8a7550' }}>Go and see it</p>
      <div style={{ marginTop: 14, flex: '1 1 auto' }}>
        {cur.demo && (
          <a className="pb-link" href={cur.demo} target="_blank" rel="noreferrer">
            <span style={{ fontSize: 'clamp(20px, 2.1vw, 28px)', fontWeight: 700 }}>View it live</span><span style={{ color: GILT }}><Out size={24} /></span>
          </a>
        )}
        {cur.github && (
          <a className="pb-link" href={cur.github} target="_blank" rel="noreferrer">
            <span style={{ fontSize: 'clamp(20px, 2.1vw, 28px)', fontWeight: 700 }}>Read the source</span><span style={{ color: GILT }}><Out size={24} /></span>
            <span style={{ marginLeft: 'auto', fontStyle: 'italic', fontSize: 14, color: '#6e5a3c' }}>on GitHub</span>
          </a>
        )}
        {!cur.demo && !cur.github && (
          <p style={{ fontStyle: 'italic', fontSize: 'clamp(16px, 1.5vw, 20px)', lineHeight: 1.6, color: '#6e5a3c' }}>{cur.soon ? 'This one is still being written. Check back soon.' : 'There is no public link for this one, but I am happy to walk you through it.'}</p>
        )}
      </div>
      <p style={{ position: 'absolute', bottom: 10, left: 0, right: 0, textAlign: 'center', fontSize: 13, color: '#8a7550' }}>{2}</p>
    </div>
  )

  return (
    <div ref={box} tabIndex={0} onKeyDown={keys} aria-label="Projects in this section" className="grid h-full min-h-0 items-center gap-x-8 gap-y-4 outline-none md:grid-cols-[minmax(230px,300px)_1fr]">
      <style>{css}</style>

      {/* the track of books: a pile seen from the spines, the open one drawn out of it */}
      <nav aria-label="Projects" className="pb-track order-2 md:order-1" style={{ maxHeight: 'calc(100svh - 300px)', overflowY: 'auto', overflowX: 'hidden', padding: '8px 40px 14px 6px', display: 'flex', flexDirection: 'column', gap }}>
        {items.map((p, n) => (
          <button key={`${p.id || p.title}-${n}`} type="button" className="pb-spine" aria-current={n === i} onClick={() => choose(n)} title={p.title}
            style={{ '--c': LEATHERS[n % LEATHERS.length], '--h': spineH, '--off': `${OFFSETS[n % OFFSETS.length]}px` }}>{p.title}</button>
        ))}
        <p style={{ marginTop: 8, fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', color: '#6b665f' }}>{String(i + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}</p>
      </nav>

      {/* the open book */}
      <div className="order-1 md:order-2" style={{ display: 'grid', placeItems: 'center', minHeight: 0 }}>
        <div style={{ width: 'min(100%, 1240px)', perspective: 2600 }}>
          <div style={{ position: 'relative', padding: 'clamp(10px, 1.4vw, 18px)', borderRadius: 16, background: `linear-gradient(135deg, rgba(255,255,255,.14), rgba(0,0,0,.28)), ${color}`, boxShadow: '0 30px 40px -22px rgba(30,16,4,.65), 0 0 0 1px rgba(0,0,0,.35), inset 0 0 0 2px rgba(236,208,138,.4)', transition: 'background .5s' }}>
            {/* the stack of page edges, either side */}
            <div style={{ position: 'relative', height: 'clamp(380px, calc(100svh - 330px), 700px)', borderRadius: 10, overflow: 'hidden', boxShadow: '-5px 0 0 -1px #e9dcb9, -9px 0 0 -2px #d9c9a0, 5px 0 0 -1px #e9dcb9, 9px 0 0 -2px #d9c9a0, 0 0 0 1px rgba(70,40,15,.4)' }}>
              {/* base left page: the picture (first spread) ... */}
              <div style={{ position: 'absolute', left: 0, top: 0, width: '50%', height: '100%' }}>
                <div key={`${i}-pic`} style={{ position: 'absolute', inset: 0, animation: 'pb-in .5s ease both' }}>{picture}</div>
              </div>
              {/* base right page: the links (second spread), uncovered when the leaf turns */}
              <div style={{ position: 'absolute', right: 0, top: 0, width: '50%', height: '100%' }}>
                <div key={`${i}-links`} style={{ position: 'absolute', inset: 0, animation: 'pb-in .5s ease both' }}>{links}</div>
              </div>
              {/* the turning leaf: front is the description, back is the "where it fits" page */}
              <div className="pb-leaf" style={{ transform: `rotateY(${spread ? -180 : 0}deg)` }}>
              <div className="pb-face front"><div key={`${i}-about`} className="pb-enter">{about}</div></div>
              <div className="pb-face back"><div key={`${i}-part`} className="pb-enter">{partOf}</div></div>
              </div>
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
