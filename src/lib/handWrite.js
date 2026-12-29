import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { hand } from './hand'

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin)

// Writes one heading out when it scrolls into view. Call inside a gsap.context.
export function writeOn(el, index) {
  const q = (s) => el.querySelector(s)
  const trace = q('.hand-trace'), fill = q('.hand-fill'), under = q('.hand-underline'), nib = q('.hand-nib'), clip = q('.hand-clip')
  if (!trace || !clip) { hand.markDone(index); return }
  const full = +clip.getAttribute('width')
  const x0 = +clip.getAttribute('x')
  const len = trace.getTotalLength(), ulen = under.getTotalLength()
  const dur = Math.min(3.6, Math.max(1.5, len / 1500))
  let maxX = -Infinity

  gsap.set(trace, { drawSVG: '0%' })
  gsap.set(under, { drawSVG: '0%' })
  clip.setAttribute('width', 0)
  fill.style.visibility = 'visible'

  const put = (p) => nib.setAttribute('transform', `translate(${p.x} ${p.y})`)
  const tl = gsap.timeline({ paused: true, onComplete: () => hand.markDone(index) })
  tl.to(nib, { attr: { opacity: 1 }, duration: 0.12 }, 0)
  tl.fromTo({ p: 0 }, { p: 0 }, {
    p: 1, duration: dur, ease: 'none',
    onUpdate() {
      const p = trace.getPointAtLength(this.targets()[0].p * len)
      put(p)
      maxX = Math.max(maxX, p.x)
      clip.setAttribute('width', Math.max(0, Math.min(full, maxX - 12 - x0)))
    },
  }, 0.1)
  tl.to(trace, { drawSVG: '100%', duration: dur, ease: 'none' }, 0.1)
  // the ink catches up fully, the pencil rules the underline, then lifts away
  tl.to(clip, { attr: { width: full }, duration: 0.25, ease: 'power1.out' }, 0.1 + dur)
  tl.to(trace, { opacity: 0, duration: 0.5 }, 0.2 + dur)
  tl.fromTo({ p: 0 }, { p: 0 }, {
    p: 1, duration: 0.75, ease: 'power2.inOut',
    onUpdate() { put(under.getPointAtLength(this.targets()[0].p * ulen)) },
  }, 0.15 + dur)
  tl.to(under, { drawSVG: '100%', duration: 0.75, ease: 'power2.inOut' }, 0.15 + dur)
  tl.to(nib, { attr: { opacity: 0 }, duration: 0.3 }, 0.95 + dur)

  clip.setAttribute('width', 0) // (the first update above already let a sliver through)
  put(trace.getPointAtLength(0))
  ScrollTrigger.create({ trigger: el, start: 'top 80%', once: true, onEnter: () => tl.play() })
}
