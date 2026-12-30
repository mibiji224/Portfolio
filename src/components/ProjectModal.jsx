import { useEffect, useMemo, useState } from 'react'
import { SANS, MONO } from '../lib/fonts'
import { sfx } from '../lib/sound'

const INK = '#1f1d1a'
const SOFT = '#6b665f'
const PASTELS = ['#ff9ec9', '#ffc09a', '#ffe58f', '#9fe6c4', '#9ccdff', '#c3a9ff']
const modalMotion = `
  @keyframes project-modal-in { from { opacity: 0; transform: translateY(12px) scale(.975) } to { opacity: 1; transform: translateY(0) scale(1) } }
  @keyframes project-modal-img { from { opacity: 0 } to { opacity: 1 } }
  .pm-thumbs-zone { position: absolute; left: 0; right: 0; bottom: 0; height: 30%; display: flex; align-items: flex-end; justify-content: center; padding: 0 14px 12px; background: linear-gradient(to top, rgba(31,29,26,0) 0%, rgba(31,29,26,0) 100%); transition: background .25s }
  .pm-bar { display: flex; align-items: center; gap: 8px; max-width: 100%; padding: 6px; border-radius: 16px; background: rgba(31,29,26,.5); backdrop-filter: blur(6px); opacity: 0; transform: translateY(14px); pointer-events: none; transition: opacity .25s, transform .25s }
  .pm-thumbs { display: flex; gap: 8px; min-width: 0; overflow-x: auto; scrollbar-width: none }
  .pm-step { display: grid; place-items: center; flex: none; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 50%; background: rgba(255,255,255,.9); color: #1f1d1a; cursor: pointer; transition: background .15s, transform .15s }
  .pm-step:hover { background: #fff; transform: scale(1.06) }
  .pm-thumbs-zone:hover, .pm-thumbs-zone:focus-within { background: linear-gradient(to top, rgba(31,29,26,.35), rgba(31,29,26,0)) }
  .pm-thumbs-zone:hover .pm-bar, .pm-thumbs-zone:focus-within .pm-bar { opacity: 1; transform: none; pointer-events: auto }
  @media (hover: none) { .pm-bar { opacity: 1; transform: none; pointer-events: auto } }
  /* the card's scrollbar stays out of sight until the pointer is over it, or it is being scrolled */
  .project-modal-card { scrollbar-width: none }
  .project-modal-card:hover { scrollbar-width: thin; scrollbar-color: rgba(31,29,26,.35) transparent }
  .project-modal-card::-webkit-scrollbar { width: 0 }
  .project-modal-card:hover::-webkit-scrollbar { width: 8px }
  .project-modal-card:hover::-webkit-scrollbar-thumb { background: rgba(31,29,26,.35); border-radius: 8px }
  @media (prefers-reduced-motion: reduce) { .project-modal-card { animation: none !important } }
`

// The full story of one project, opened from a canvas on the ring.
export default function ProjectModal({ project, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    sfx.open()
    return () => {
      sfx.close()
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const p = project
  // every picture of the project, with a pagination bar to move between them
  const pics = useMemo(() => (p.images?.length ? p.images : p.image ? [p.image] : []), [p])
  const [at, setAt] = useState(0)
  const go = (d) => setAt((a) => (a + d + pics.length) % pics.length)
  useEffect(() => {
    if (pics.length < 2) return
    const onKey = (e) => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pics.length]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="dialog" aria-modal="true" aria-label={p.title} onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: 'rgba(31,29,26,0.48)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', fontFamily: SANS }}>
      <style>{modalMotion}</style>
      <div onClick={(e) => e.stopPropagation()} className="project-modal-card relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[24px] border"
        style={{ background: '#f8f5ed', color: INK, borderColor: 'rgba(255,255,255,.65)', boxShadow: '0 32px 90px -24px rgba(0,0,0,0.48)', animation: 'project-modal-in .32s cubic-bezier(.2,.8,.2,1) both' }}>
        <button onClick={onClose} aria-label="Close" className="glass-btn absolute right-3 top-3 z-10" style={{ width: 38, height: 38, padding: 0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
        {pics.length > 0 && (
          <div>
            {/* the picture fills the card edge to edge, as tall as it naturally is; the buttons and the
                thumbnails float over it, so they never take room from it */}
            <div className="pm-pic relative" style={{ background: '#ebe6d8' }}>
              <img key={pics[at]} src={pics[at]} alt={`${p.title}, picture ${at + 1} of ${pics.length}`} className="block w-full" style={{ height: 'auto', maxHeight: '68vh', minHeight: 200, objectFit: 'cover', objectPosition: 'top center', animation: 'project-modal-img .3s ease both' }} />
              {pics.length > 1 && (
                /* hover the lower part of the picture and the thumbnails slide up over it */
                <div className="pm-thumbs-zone">
                  <div className="pm-bar">
                    <button type="button" onClick={() => go(-1)} aria-label="Previous picture" className="pm-step"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button>
                    <div role="tablist" aria-label="Pictures" className="pm-thumbs">
                      {pics.map((src, n) => (
                        <button key={src + n} type="button" role="tab" aria-selected={n === at} aria-label={`Picture ${n + 1}`} onClick={() => setAt(n)}
                          style={{ width: 72, height: 48, padding: 0, flex: 'none', overflow: 'hidden', borderRadius: 8, background: '#fff', border: 0, opacity: n === at ? 1 : 0.7, boxShadow: n === at ? '0 0 0 2px #fff, 0 4px 10px rgba(0,0,0,.35)' : '0 0 0 1px rgba(255,255,255,.7)', cursor: 'pointer' }}>
                          <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => go(1)} aria-label="Next picture" className="pm-step"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        <div className="p-7 md:p-9">
          {p.tags.length > 0 && <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: SOFT }}>{p.tags.join(' · ')}</p>}
          <h3 className="mt-2 text-3xl md:text-4xl" style={{ fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.05 }}>{p.title}</h3>
          {p.subtitle && <p className="mt-1 text-[15px]" style={{ color: SOFT }}>{p.subtitle}</p>}
          {p.description && <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed" style={{ color: '#34312d' }}>{p.description}</p>}
          {p.stack.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {p.stack.map((t, i) => (
                <span key={t} className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12px]" style={{ borderColor: 'rgba(87,83,79,0.32)' }}>
                  <i className="h-1.5 w-1.5 rounded-full" style={{ background: PASTELS[i % PASTELS.length] }} />{t}
                </span>
              ))}
            </div>
          )}
          {(p.demo || p.github) && (
            <div className="mt-8 flex gap-6 text-[15px]" style={{ fontWeight: 500 }}>
              {p.demo && <a href={p.demo} target="_blank" rel="noreferrer" className="underline underline-offset-4">View live ↗</a>}
              {p.github && <a href={p.github} target="_blank" rel="noreferrer" className="underline underline-offset-4">Source ↗</a>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
