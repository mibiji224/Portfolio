import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { usePortfolioData } from '../hooks/usePortfolioData'
import {
  WORK_EXPERIENCE, LEADERSHIP_ROLES, FALLBACK_EDUCATION, CERTIFICATIONS, FALLBACK_PROJECTS,
} from '../data/profile'
import { SERVICES, PROJECT_TAGS, PROCESS, STACK, ABOUT, ALSO_BRINGS } from '../data/services'
import { SANS, MONO } from '../lib/fonts'
import Ring3D from './Ring3D'
import ProjectModal from './ProjectModal'
import { sound, sfx, useMuted } from '../lib/sound'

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
      stack: [...(p.tech_stack || []), ...(p.tools || [])], image: p.images?.[0]?.src, extra: (p.images || []).length,
      demo: p.demo_url, github: p.github_url, soon: p.is_coming_soon,
      tags: PROJECT_TAGS[String(p.title).toLowerCase()] || [],
    })),
  }), [d])
}

// ---- small pieces -------------------------------------------------------------------------
function Section({ id, n, name, title, lead, children }) {
  return (
    <section id={id} className="relative mx-auto w-full max-w-6xl px-6 py-20 md:py-28" style={{ scrollMarginTop: 40 }}>
      <header className="mb-12 md:mb-16" data-reveal>
        <p style={label}>{n} — {name}</p>
        <h2 className="mt-4 max-w-4xl text-4xl md:text-6xl" style={h}>{title}</h2>
        {lead && <p className="mt-5 max-w-2xl text-[17px] leading-relaxed" style={{ color: SOFT }}>{lead}</p>}
        {/* a pencil rule that draws itself as the section arrives */}
        <svg className="rule mt-8 block w-full" height="6" viewBox="0 0 1000 6" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path d="M0 3 L1000 3" stroke={PENCIL} strokeWidth="1" strokeOpacity="0.7" vectorEffect="non-scaling-stroke" />
        </svg>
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
        <button type="button" onClick={() => sound.setMuted(!muted)} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Sound off' : 'Sound on'} className="p-1" style={{ opacity: 0.8 }}>
          <svg width="18" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1.5 5.5h3L8.5 2v12L4.5 10.5h-3z" />
            {muted ? <path d="M12 5.5l4.5 5M16.5 5.5l-4.5 5" /> : <path d="M11.5 5.2a4 4 0 0 1 0 5.6M13.8 3a7 7 0 0 1 0 10" />}
          </svg>
        </button>
        <a href="#contact" onClick={goTo('contact')} className="border px-4 py-1.5 transition-colors hover:bg-[#1f1d1a] hover:text-[#f3f2ed]" style={{ borderColor: INK, fontWeight: 500 }}>Start a project</a>
      </div>
    </nav>
  )
}

// One shared filter that weaves a linen canvas: fine vertical threads crossed by fine horizontal
// ones, lit from the upper left so each thread has a bright and a shaded side.
function CanvasDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <filter id="canvas-weave" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.95 0.14" numOctaves="2" seed="4" result="vertical" />
        <feTurbulence type="fractalNoise" baseFrequency="0.14 0.95" numOctaves="2" seed="9" result="horizontal" />
        <feComposite in="vertical" in2="horizontal" operator="arithmetic" k1="0" k2="0.5" k3="0.5" k4="0" result="threads" />
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="2" result="grain" />
        <feComposite in="threads" in2="grain" operator="arithmetic" k1="0" k2="0.82" k3="0.18" k4="0" result="height" />
        <feDiffuseLighting in="height" lightingColor="#ffffff" surfaceScale="1.05" diffuseConstant="1.2">
          <feDistantLight azimuth="225" elevation="58" />
        </feDiffuseLighting>
      </filter>
    </svg>
  )
}

// a service, presented as a stretched painting canvas: a plain gesso ground, the linen weave
// over it, and the depth of the stretcher bars
function ServiceCard({ s, i = 0 }) {
  return (
    <article className="relative flex flex-col p-8" data-reveal onPointerEnter={(e) => e.pointerType === 'mouse' && sfx.hover(i)}
      style={{
        background: '#f8f5ed',
        boxShadow: [
          '1px 1px 0 #e6e0d0', '2px 2px 0 #ded8c6', '3px 3px 0 #d6cfbc', '4px 4px 0 #cdc6b2', '5px 6px 0 #c4bda8',
          '16px 22px 30px -8px rgba(31,29,26,0.30)',
          'inset 0 0 0 1px rgba(255,255,255,0.7)', 'inset 0 0 26px rgba(87,83,79,0.16)',
        ].join(', '),
      }}>
      {/* the linen weave, multiplied into the ground so the threads show through it */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" style={{ mixBlendMode: 'multiply', opacity: 0.5 }}>
        <rect width="100%" height="100%" fill="#fff" filter="url(#canvas-weave)" />
      </svg>
      <div className="relative">
        <p style={label}>0{i + 1}</p>
        <h3 className="mt-3 text-2xl md:text-3xl" style={h}>{s.title}</h3>
        <p className="mt-3 text-[15px] leading-relaxed" style={{ color: '#34312d' }}>{s.blurb}</p>
        {s.scope && <p className="mt-3 text-[13px] leading-relaxed" style={{ color: SOFT }}>{s.scope}</p>}
        <ul className="mt-6 space-y-1.5 text-[14px]" style={{ color: '#34312d' }}>
          {s.delivers.map((d) => <li key={d} className="flex gap-3"><span aria-hidden="true" style={{ color: PASTELS[1] }}>—</span>{d}</li>)}
        </ul>
        <div className="mt-5 flex flex-wrap gap-2">{s.stack.map((t, k) => <Tag key={t} i={k}>{t}</Tag>)}</div>
        {s.proof && <p className="mt-5" style={label}>Seen in: {s.proof.join(', ')}</p>}
      </div>
    </article>
  )
}

// the projects, as canvases on a scroll-driven 3D ring; clicking one opens the full story
function ProjectRing({ items }) {
  const [open, setOpen] = useState(null)
  return (
    // full width of the screen, so the canvases swing out past the page margins
    <div style={{ marginLeft: 'calc(50% - 50vw)', marginRight: 'calc(50% - 50vw)' }}>
      <Ring3D
        items={items}
        getKey={(p) => p.id}
        label={(p) => `Open project: ${p.title}`}
        onOpen={setOpen}
        renderCard={(p) => (
          <div className="flex h-full flex-col">
            <div className="relative shrink-0 overflow-hidden" style={{ height: '56%', background: '#e9e4d6' }}>
              {p.image && <img src={p.image} alt="" loading="lazy" decoding="async" draggable="false" className="h-full w-full object-cover" />}
            </div>
            <div className="flex min-h-0 flex-1 flex-col justify-between gap-2 p-4 md:p-5">
              <div className="min-w-0">
                {p.tags.length > 0 && <p className="truncate" style={{ ...label, fontSize: 10 }}>{p.tags.slice(0, 2).join(' · ')}</p>}
                <div className="mt-1 flex items-start justify-between gap-2">
                  <h3 className="truncate text-xl md:text-2xl" style={h}>{p.title}</h3>
                  {p.soon && <span className="mt-1 shrink-0" style={{ ...label, fontSize: 10 }}>In progress</span>}
                </div>
                {p.description && <p className="mt-1 text-[13px] leading-snug md:text-sm" style={{ color: '#34312d', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.description}</p>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {p.stack.slice(0, 3).map((t, i) => <Tag key={t} i={i}>{t}</Tag>)}
                {p.stack.length > 3 && <span className="px-1 py-1" style={{ ...label, fontSize: 10, letterSpacing: '0.04em' }}>+{p.stack.length - 3}</span>}
              </div>
            </div>
          </div>
        )}
      />
      {open && <ProjectModal project={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

// graphics and illustration: kept small, as the creative side of the work
function Gallery({ items }) {
  const [all, setAll] = useState(false)
  const shown = all ? items : items.slice(0, 12)
  if (!items.length) return null
  return (
    <div className="mt-24" data-reveal>
      <p style={label}>Design and illustration</p>
      <p className="mb-6 mt-2 max-w-xl text-[15px]" style={{ color: SOFT }}>Graphics, layouts and artwork from before and alongside software.</p>
      <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
        {shown.map((p) => (
          <img key={p.id} src={p.image} alt={p.title} loading="lazy" className="aspect-square w-full object-cover" style={{ border: `1px solid ${LINE}` }} />
        ))}
      </div>
      {items.length > 12 && (
        <button onClick={() => setAll(!all)} className="mt-6 text-[14px] underline underline-offset-4" style={{ fontWeight: 500 }}>
          {all ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      )}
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
        <button disabled={state === 'sending'} className="border px-8 py-3 text-[15px] transition-colors hover:bg-[#1f1d1a] hover:text-[#f3f2ed] disabled:opacity-50"
          style={{ borderColor: INK, color: INK, fontFamily: SANS, fontWeight: 500 }}>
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
  const core = SERVICES.filter((s) => s.tier === 'core')
  const more = SERVICES.filter((s) => s.tier === 'more')
  const code = c.projects.filter((p) => p.category === 'development')
  const creative = c.projects.filter((p) => p.category !== 'development' && p.image)
  // the role with the fullest software-relevant detail goes first, the rest are listed compactly
  const featured = c.experience.find((r) => r.points?.length)
  const otherRoles = c.experience.filter((r) => r !== featured)

  // Scroll reveals. Runs again when the data arrives, so late-loaded rows reveal too.
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const ctx = gsap.context(() => {
      gsap.set('[data-reveal]', { autoAlpha: 0, y: 28 })
      ScrollTrigger.batch('[data-reveal]', {
        start: 'top 90%',
        once: true,
        onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out' }),
      })
      gsap.utils.toArray('.rule path').forEach((p) => {
        gsap.fromTo(p, { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.4, ease: 'power2.inOut', scrollTrigger: { trigger: p, start: 'top 92%', once: true } })
      })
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
      <Nav />

      <Section id="services" n="01" name="Services" title="What I can build for you"
        lead="Software and web development come first. Design, mobile and AI build on them.">
        <CanvasDefs />
        <div className="grid gap-10 md:grid-cols-3">{core.map((s, i) => <ServiceCard key={s.id} s={s} i={i} />)}</div>
        <div className="mt-10 grid gap-10 md:grid-cols-3">{more.map((s, i) => <ServiceCard key={s.id} s={s} i={i + core.length} />)}</div>
      </Section>

      <Section id="work" n="02" name="Selected work" title="Things I have built" lead="Each project is tagged with the services it shows.">
        <ProjectRing items={[...code.filter((p) => !p.soon), ...code.filter((p) => p.soon)]} />
        <Gallery items={creative} />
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
              <div className="flex flex-wrap gap-2">{g.items.map((t, i) => <Tag key={t} i={i}>{t}</Tag>)}</div>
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
