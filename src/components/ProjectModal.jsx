import { useEffect } from 'react'
import { SANS, MONO } from '../lib/fonts'
import { sfx } from '../lib/sound'

const INK = '#1f1d1a'
const SOFT = '#6b665f'
const PASTELS = ['#ff9ec9', '#ffc09a', '#ffe58f', '#9fe6c4', '#9ccdff', '#c3a9ff']
const modalMotion = `
  @keyframes project-modal-in { from { opacity: 0; transform: translateY(12px) scale(.975) } to { opacity: 1; transform: translateY(0) scale(1) } }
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
  return (
    <div role="dialog" aria-modal="true" aria-label={p.title} onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: 'rgba(31,29,26,0.48)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', fontFamily: SANS }}>
      <style>{modalMotion}</style>
      <div onClick={(e) => e.stopPropagation()} className="project-modal-card relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[24px] border"
        style={{ background: '#f8f5ed', color: INK, borderColor: 'rgba(255,255,255,.65)', boxShadow: '0 32px 90px -24px rgba(0,0,0,0.48)', animation: 'project-modal-in .32s cubic-bezier(.2,.8,.2,1) both' }}>
        <button onClick={onClose} aria-label="Close" className="glass-btn absolute right-3 top-3 z-10" style={{ width: 38, height: 38, padding: 0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
        {p.image && <img src={p.image} alt={`${p.title} screenshot`} className="block w-full object-cover" style={{ maxHeight: '48vh', borderBottom: '1px solid rgba(87,83,79,.14)' }} />}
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
