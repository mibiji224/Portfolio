import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { usePortfolioData } from '../hooks/usePortfolioData'
import {
  WORK_EXPERIENCE, LEADERSHIP_ROLES, FALLBACK_EDUCATION, CERTIFICATIONS, FALLBACK_PROJECTS,
} from '../data/profile'
import ToolChip from './ToolChip'
import { SERVICES, PROJECT_TAGS, PROCESS, STACK, ABOUT, ALSO_BRINGS } from '../data/services'
import { SANS, MONO } from '../lib/fonts'
import ProjectModal from './ProjectModal'
import HandTitle from './HandTitle'
import { writeOn } from '../lib/handWrite'
import Scribble from './Scribble'
import { sound, useMuted } from '../lib/sound'

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin)

const INK = '#1f1d1a'
const SOFT = '#6b665f'
const PENCIL = '#57534f'
const LINE = 'rgba(87,83,79,0.32)'
const PASTELS = ['#ff9ec9', '#ffc09a', '#ffe58f', '#9fe6c4', '#9ccdff', '#c3a9ff']
const h = { fontFamily: SANS, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.05, color: INK }
const label = { fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: SOFT }

// ---- data: the CMS rows win, the built-in content is the fallback -----------------------
const lines = (text) => String(text || '').split(/\n+/).map((s) => s.replace(/^[-•]\s*/, '').trim()).filter(Boolean)

function useContent() {
  const d = usePortfolioData()
  return useMemo(() => ({
    loading: d.loading,
    experience: d.experience.length
      ? d.experience.map((r) => ({
        title: r.title, company: r.company, date: r.date, note: r.type,
        // rows with no description borrow the built-in bullets for the same company
        points: lines(r.description).length ? lines(r.description) : (WORK_EXPERIENCE.find((w) => w.company.split(' ')[0] === r.company.split(' ')[0])?.points || []),
      }))
      : WORK_EXPERIENCE,
    education: d.education.length
      ? d.education.map((r) => ({ school: r.institution, degree: r.degree, year: r.period, status: r.description }))
      : FALLBACK_EDUCATION,
    certifications: d.certifications?.length
      ? d.certifications.map((r) => ({ title: r.title, issuer: r.issuer, date: r.date, url: r.url || r.credential_url }))
      : CERTIFICATIONS,
    projects: (d.projects.length ? d.projects : FALLBACK_PROJECTS).map((p) => ({
      id: p.id, title: p.title, subtitle: p.subtitle, description: p.description, category: p.category || 'development',
      stack: [...(p.tech_stack || []), ...(p.tools || [])], image: p.images?.[0]?.src, images: (p.images || []).map((x) => x.src).filter(Boolean), extra: (p.images || []).length,
      demo: p.demo_url, github: p.github_url, soon: p.is_coming_soon, created: p.created_at,
      tags: PROJECT_TAGS[String(p.title).toLowerCase()] || [],
    })),
  }), [d])
}

// ---- small pieces -------------------------------------------------------------------------
function Section({ id, n, name, title, lead, children, flush, compact }) {
  return (
    <section id={id} className={`relative mx-auto w-full max-w-6xl px-6 ${compact ? 'pt-14 md:pt-16' : 'pt-20 md:pt-28'} ${flush ? 'pb-0' : 'pb-20 md:pb-28'}`} style={{ scrollMarginTop: 40 }}>
      <header className={compact ? 'mb-5' : flush ? 'mb-8' : 'mb-12 md:mb-16'} data-reveal>
        <p style={label}>{n} — {name}</p>
        <h2 className={`${compact ? 'mt-2 text-3xl md:text-4xl' : 'mt-4 text-4xl md:text-6xl'} max-w-4xl`} style={h}><HandTitle text={title} /></h2>
        {lead && <p className={`${compact ? 'mt-3 text-[15px]' : 'mt-5 text-[17px]'} max-w-2xl leading-relaxed`} style={{ color: SOFT }}>{lead}</p>}
      </header>
      {children}
    </section>
  )
}

const Tag = ({ children, i = 0 }) => (
  <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1" style={{ ...label, textTransform: 'none', letterSpacing: '0.02em', fontSize: 12, borderColor: LINE, color: INK, background: 'rgba(255,255,255,0.35)' }}>
    <i className="h-1.5 w-1.5 rounded-full" style={{ background: PASTELS[i % PASTELS.length] }} />
    {children}
  </span>
)

const goTo = (id) => (e) => {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
}

function Nav() {
  const [on, setOn] = useState(false)
  const muted = useMuted()
  useEffect(() => {
    const f = () => setOn(window.scrollY > window.innerHeight * 0.6)
    f()
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  const items = [['services', 'Services'], ['work', 'Work'], ['process', 'Process'], ['about', 'About']]
  return (
    <nav aria-label="Main" className="fixed left-0 right-0 top-0 z-40 flex items-center justify-between px-6 py-4 transition-all duration-500"
      style={{ opacity: on ? 1 : 0, transform: on ? 'none' : 'translateY(-12px)', pointerEvents: on ? 'auto' : 'none', background: 'rgba(241,240,234,0.86)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderBottom: `1px solid ${LINE}`, fontFamily: SANS }}>
      <a href="#top" onClick={goTo('top')} style={{ ...h, fontSize: 17 }}>Desiree Soronio</a>
      <div className="flex items-center gap-6 text-[14px]" style={{ color: INK }}>
        {items.map(([id, t]) => <a key={id} href={`#${id}`} onClick={goTo(id)} className="hidden underline-offset-4 hover:underline md:inline">{t}</a>)}
        <button type="button" onClick={() => sound.setMuted(!muted)} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Sound off' : 'Sound on'} className="glass-btn glass-icon" style={{ width: 36, height: 36 }}>
          <svg width="18" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1.5 5.5h3L8.5 2v12L4.5 10.5h-3z" />
            {muted ? <path d="M12 5.5l4.5 5M16.5 5.5l-4.5 5" /> : <path d="M11.5 5.2a4 4 0 0 1 0 5.6M13.8 3a7 7 0 0 1 0 10" />}
          </svg>
        </button>
        <a href="#contact" onClick={goTo('contact')} className="glass-btn glass-btn-dark px-5 py-2" style={{ fontWeight: 500 }}>Start a project</a>
      </div>
    </nav>
  )
}

// the services: a 3D pile of folders, one per service. Loaded on demand: three.js is heavy.
const FolderStack3D = lazy(() => import('./FolderStack3D'))

function ServiceStack() {
  const [near, setNear] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '600px' })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={box} style={{ minHeight: 'clamp(460px, calc(100svh - 240px), 780px)' }}>
      {near && (
        <Suspense fallback={<p style={{ ...label, textAlign: 'center', paddingTop: 120 }}>Stacking the folders…</p>}>
          <FolderStack3D />
        </Suspense>
      )}
    </div>
  )
}

// the projects: a 3D library with a section each for software, graphics and creative arts; opening
// one gives a pile of hardbound books, one per project. Loaded on demand: three.js is heavy.
const BookShelf3D = lazy(() => import('./BookShelf3D'))

function ProjectShelf({ shelves }) {
  const [open, setOpen] = useState(null)
  const [near, setNear] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '700px' })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])
  return (
    // full width of the screen and a full screen tall, so the shelf fills the page
    <div ref={box} style={{ minHeight: 'max(100svh, 640px)', marginLeft: 'calc(50% - 50vw)', marginRight: 'calc(50% - 50vw)' }}>
      {near && (
        <Suspense fallback={<p style={{ ...label, textAlign: 'center', paddingTop: 120 }}>Setting up the shelf…</p>}>
          <BookShelf3D shelves={shelves} onOpen={setOpen} />
        </Suspense>
      )}
      {open && <ProjectModal project={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function Contact() {
  const [state, setState] = useState('idle') // idle | sending | sent | error
  const submit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form))
    setState('sending')
    try {
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // the endpoint takes four fields, so the kind of work rides along in the subject
        body: JSON.stringify({ name: f.name, email: f.email, subject: `[${f.service}] ${f.subject}`.slice(0, 200), message: f.message }),
      })
      if (!res.ok) throw new Error(String(res.status))
      form.reset()
      setState('sent')
    } catch {
      setState('error')
    }
  }
  const field = 'w-full border-b bg-transparent py-3 text-[16px] outline-none placeholder:text-[#8d877e] focus:border-[#1f1d1a]'
  const st = { borderColor: PENCIL, color: INK, fontFamily: SANS, borderRadius: 0 }
  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-6" data-reveal>
      <label className="grid gap-1" style={label}>What do you need?
        <select name="service" required defaultValue="" className={field} style={st}>
          <option value="" disabled>Choose a service</option>
          {SERVICES.map((s) => <option key={s.id} value={s.title}>{s.title}</option>)}
          <option value="Something else">Something else</option>
        </select>
      </label>
      <div className="grid gap-6 md:grid-cols-2">
        <input name="name" required maxLength={120} placeholder="Your name" aria-label="Your name" className={field} style={st} />
        <input name="email" type="email" required maxLength={254} placeholder="Your email" aria-label="Your email" className={field} style={st} />
      </div>
      <input name="subject" required maxLength={150} placeholder="Project in a line" aria-label="Project in a line" className={field} style={st} />
      <textarea name="message" required maxLength={5000} rows={5} placeholder="Tell me about it: what you need, who it is for, and when." aria-label="Message" className={field} style={st} />
      <div className="flex items-center gap-6">
        <button disabled={state === 'sending'} className="glass-btn glass-btn-dark px-9 py-3 text-[15px]"
          style={{ fontFamily: SANS, fontWeight: 500 }}>
          {state === 'sending' ? 'Sending…' : 'Send message'}
        </button>
        <p role="status" className="text-sm" style={{ color: SOFT }}>
          {state === 'sent' && 'Thank you, your message was sent.'}
          {state === 'error' && 'Sorry, that did not go through. Please try again.'}
        </p>
      </div>
    </form>
  )
}

// ---- the page -----------------------------------------------------------------------------
export default function Page() {
  const root = useRef(null)
  const c = useContent()
  // newest on top: the date the project was added (editable in the admin), oldest at the bottom
  const newest = (a, b) => (Date.parse(b.created) || 0) - (Date.parse(a.created) || 0)
  const code = c.projects.filter((p) => p.category === 'development')
  const shelves = useMemo(() => [
    { id: 'dev', kind: 'dev', title: 'Software development', blurb: 'Apps and sites, built end to end',
      items: [...code].sort(newest) },
    { id: 'graphics', kind: 'media', title: 'Graphics & media', blurb: 'Posts, layouts and brand work',
      items: c.projects.filter((p) => p.category === 'graphics' && p.image).sort(newest) },
    { id: 'art', kind: 'media', title: 'Creative arts', blurb: 'Illustration and artwork',
      items: c.projects.filter((p) => p.category !== 'development' && p.category !== 'graphics' && p.image).sort(newest) },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [c.projects])
  // the role with the fullest software-relevant detail goes first, the rest are listed compactly
  const featured = c.experience.find((r) => r.points?.length)
  const otherRoles = c.experience.filter((r) => r !== featured)

  // Scroll reveals. Runs again when the data arrives, so late-loaded rows reveal too.
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const ctx = gsap.context(() => {
      // Anything already revealed stays revealed when this runs again (the data arriving late must
      // not hide a heading that was already written); anything on screen or above it shows at once.
      const vh = window.innerHeight
      const waiting = gsap.utils.toArray('[data-reveal]').filter((el) => {
        if (el.dataset.revealed) return false
        if (el.getBoundingClientRect().top < vh * 0.9 && window.scrollY > 0) { el.dataset.revealed = '1'; return false }
        return true
      })
      gsap.set(waiting, { autoAlpha: 0, y: 28 })
      ScrollTrigger.batch(waiting, {
        start: 'top 90%',
        once: true,
        onEnter: (els) => { els.forEach((e) => { e.dataset.revealed = '1' }); gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out' }) },
      })
      // each heading is written out by hand as it arrives; the scribble behind the page leads to the next
      gsap.utils.toArray('.hand').forEach((el, i) => writeOn(el, i))
      ScrollTrigger.refresh()
    }, root)
    return () => ctx.revert()
  }, [c.loading, c.projects.length, c.experience.length])

  // Images load after the scroll triggers were measured and push everything down, so measure
  // again whenever one finishes (load events do not bubble, hence the capture phase).
  useEffect(() => {
    let t
    const again = () => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 150) }
    const el = root.current
    el.addEventListener('load', again, true)
    window.addEventListener('load', again)
    return () => { clearTimeout(t); el.removeEventListener('load', again, true); window.removeEventListener('load', again) }
  }, [])

  return (
    <main ref={root} className="relative" style={{ color: INK, fontFamily: SANS, overflowX: 'clip' }}>
      {/* the scribble is the first thing in the page, so everything else paints over it */}
      {!window.matchMedia('(prefers-reduced-motion: reduce)').matches && <Scribble rootRef={root} />}
      <Nav />

      <Section id="services" compact n="01" name="Services" title="What I can build for you"
        lead="Software and web development come first. Design, mobile and AI build on them.">
        <ServiceStack />
      </Section>

      <Section id="work" flush n="02" name="Selected work" title="Things I have built" lead="Each project is tagged with the services it shows.">
        <ProjectShelf shelves={shelves} />
      </Section>

      <Section id="process" n="03" name="How I work" title="From idea to handoff">
        <ol className="grid gap-10 md:grid-cols-4">
          {PROCESS.map((s) => (
            <li key={s.n} data-reveal>
              <p style={label}>{s.n}</p>
              <h3 className="mt-3 text-2xl" style={h}>{s.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed" style={{ color: '#3a3733' }}>{s.text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="stack" n="04" name="Stack" title="Tools I work with">
        <div className="grid gap-x-10 gap-y-9 md:grid-cols-3">
          {STACK.map((g) => (
            <div key={g.group} data-reveal>
              <p className="mb-3" style={label}>{g.group}</p>
              <div className="flex flex-wrap gap-2">{g.items.map((t) => <ToolChip key={t} name={t} />)}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="about" n="05" name="About" title="The person behind the code">
        <div className="grid gap-14 md:grid-cols-[1.2fr_1fr]">
          <div data-reveal>
            <p className="text-xl leading-relaxed md:text-2xl" style={{ fontWeight: 300, letterSpacing: '-0.01em' }}>{ABOUT}</p>
            <p className="mb-3 mt-10" style={label}>Also brings</p>
            <ul className="space-y-1.5 text-[15px]" style={{ color: '#3a3733' }}>
              {ALSO_BRINGS.map((a) => <li key={a} className="flex gap-3"><span aria-hidden="true" style={{ color: PASTELS[3] }}>—</span>{a}</li>)}
            </ul>
          </div>
          <div className="grid content-start gap-10">
            <div data-reveal>
              <p className="mb-3" style={label}>Education</p>
              {c.education.map((e, i) => (
                <div key={i} className="border-t py-4" style={{ borderColor: LINE }}>
                  <p className="text-[16px]" style={{ fontWeight: 500 }}>{e.degree}</p>
                  <p className="text-[14px]" style={{ color: SOFT }}>{[e.school, e.year, e.status].filter(Boolean).join(' · ')}</p>
                </div>
              ))}
            </div>
            <div data-reveal>
              <p className="mb-3" style={label}>Certifications</p>
              {c.certifications.slice(0, 5).map((x, i) => (
                <div key={i} className="border-t py-3" style={{ borderColor: LINE }}>
                  <p className="text-[15px]">{x.url ? <a href={x.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">{x.title}</a> : x.title}</p>
                  <p className="text-[13px]" style={{ color: SOFT }}>{[x.issuer, x.date].filter(Boolean).join(' · ')}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* career history, kept compact: Inventiv in full (it includes QA and technical support), the rest in a line each */}
        {featured && (
          <div className="mt-20" data-reveal>
            <p className="mb-4" style={label}>Background</p>
            <article className="grid gap-4 border-t py-8 md:grid-cols-[220px_1fr] md:gap-10" style={{ borderColor: LINE }}>
              <div>
                <p style={label}>{featured.date}</p>
                {featured.note && <p className="mt-1 text-xs" style={{ color: SOFT }}>{featured.note}</p>}
              </div>
              <div>
                <h3 className="text-xl" style={{ ...h, lineHeight: 1.2 }}>{featured.title}</h3>
                <p className="mt-1 text-[15px]" style={{ color: SOFT }}>{featured.company}</p>
                <ul className="mt-4 space-y-2 text-[15px] leading-relaxed" style={{ color: '#3a3733' }}>
                  {featured.points?.map((p, i) => <li key={i} className="flex gap-3"><span aria-hidden="true" style={{ color: PASTELS[1] }}>—</span><span>{p}</span></li>)}
                </ul>
              </div>
            </article>
            <details className="border-t py-5" style={{ borderColor: LINE }}>
              <summary className="cursor-pointer text-[15px]" style={{ fontWeight: 500 }}>All other roles and leadership</summary>
              <ul className="mt-5 space-y-3 text-[15px]">
                {[...otherRoles, ...LEADERSHIP_ROLES].map((r, i) => (
                  <li key={i} className="grid gap-1 md:grid-cols-[220px_1fr] md:gap-10">
                    <span style={{ ...label, paddingTop: 3 }}>{r.date}</span>
                    <span>{r.title}<span style={{ color: SOFT }}> · {r.company}</span></span>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        )}
      </Section>

      <Section id="contact" n="06" name="Contact" title="Let's build something" lead="Tell me what you need and I will reply with how I would approach it.">
        <Contact />
        <p className="mt-16 text-[15px]" data-reveal>
          <a href="https://github.com/mibiji224" target="_blank" rel="noreferrer" className="underline underline-offset-4" style={{ fontWeight: 500 }}>GitHub ↗</a>
        </p>
      </Section>
    </main>
  )
}
