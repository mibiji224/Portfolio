import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { hand } from './hand'
import { pencilLine } from './pencilLine'

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// Writes one heading out when it scrolls into view. Call inside a gsap.context.
//
// The heading is solid ink behind a mask. The mask is one fat pen stroke per letter, drawn in
// writing order: each letter takes time in proportion to how much pen it needs, speeds up and slows
// down like a hand does, and the nib glides across the gaps between letters (more slowly between
// words). When the last letter is down, a swash is drawn underneath, the pen lifts away, and the
// mask is taken off so the finished heading is exactly the plain solid lettering.
//
// A heading that has been written stays written: it is marked, and is never hidden or replayed,
// even if the page re-arms its animations later (for example when its data arrives).
export function writeOn(el, index) {
  if (el.dataset.written === '1') { hand.markLinked(index); hand.markDone(index); return }
  const q = (s) => el.querySelector(s)
  const ink = q('.hand-inkwrap'), under = q('.hand-underline'), under2 = q('.hand-underline2'), nib = q('.hand-nib'), pencil = q('.hand-pencil')
  const unders = [under, under2]
  const ms = [...el.querySelectorAll('.hand-m')]
  if (!ms.length || !ink) { hand.markDone(index); return }

  const finish = () => {
    ink.removeAttribute('mask')
    gsap.set([nib, pencil], { attr: { opacity: 0 } })
    gsap.set(unders, { drawSVG: '100%', opacity: 1 })
    el.dataset.written = '1'
    hand.markDone(index)
  }

  const lens = ms.map((p) => p.getTotalLength())
  const total = lens.reduce((a, b) => a + b, 0)
  const boxes = ms.map((p) => p.getBBox())
  const span = clamp(0.075 * ms.length + 0.55, 1.7, 3.6) // seconds of pure writing

  gsap.set(ms, { drawSVG: '0%', opacity: 0 })
  gsap.set(unders, { drawSVG: '0%', opacity: 0 })

  // the nib eases toward wherever the pen should be, so it glides instead of teleporting
  const pos = { x: 0, y: 0, ready: false }
  const aim = (pt, snap) => {
    if (!pos.ready || snap) { pos.x = pt.x; pos.y = pt.y; pos.ready = true } else { pos.x += (pt.x - pos.x) * 0.5; pos.y += (pt.y - pos.y) * 0.5 }
    const tr = `translate(${pos.x.toFixed(2)} ${pos.y.toFixed(2)})`
    nib.setAttribute('transform', tr); pencil.setAttribute('transform', tr)
  }

  const tl = gsap.timeline({ paused: true, onComplete: finish })
  aim(ms[0].getPointAtLength(0), true)
  tl.to(nib, { attr: { opacity: 1 }, duration: 0.2 }, 0)

  let t = 0.15
  ms.forEach((m, i) => {
    const d = Math.max(0.09, (lens[i] / total) * span)
    const prev = boxes[i - 1]
    const gap = prev ? boxes[i].x - (prev.x + prev.width) : 0
    t += i ? (gap > 14 ? 0.17 : 0.035) : 0
    tl.set(m, { opacity: 1 }, t)
    tl.to(m, {
      drawSVG: '100%', duration: d, ease: 'power1.inOut',
      onUpdate() { aim(m.getPointAtLength(this.progress() * lens[i])) },
    }, t)
    t += d
  })

  // the flourish underneath, then the pen lifts off the page
  const ul = under.getTotalLength()
  // the pen is swapped for a pencil for the line underneath
  tl.to(nib, { attr: { opacity: 0 }, duration: 0.12 }, t + 0.04)
  tl.to(pencil, { attr: { opacity: 1 }, duration: 0.12 }, t + 0.08)
  tl.set(unders, { opacity: 1 }, t + 0.12)
  tl.to(unders, {
    drawSVG: '100%', duration: 0.7, ease: 'power2.inOut',
    onUpdate() {
      const p = this.progress(), a = under.getPointAtLength(p * ul), b = under.getPointAtLength(Math.min(ul, p * ul + 4))
      aim(a); pencilLine.touch(0.7, Math.atan2(b.y - a.y, b.x - a.x))
    },
  }, t + 0.12)
  tl.to(pencil, { attr: { opacity: 0 }, duration: 0.35 }, t + 0.92)

  let played = false
  const start = (instant) => {
    if (played) return
    played = true
    if (instant) { tl.progress(1) } else tl.play()
  }
  // The heading is written when the visitor has scrolled to it AND the scribble has finished
  // drawing its way here, so the pencil never skips ahead. (If no scribble ever arrives, it
  // writes anyway after a while.)
  const ready = () => !hand.linking || hand.isLinked(index)
  const tryStart = () => { if (!played && ready()) start(false) }
  let arrived = false
  const st = ScrollTrigger.create({
    trigger: el, start: 'top 82%', once: true,
    onEnter: () => {
      arrived = true
      tryStart()
      if (!played) {
        const off = hand.subscribe(() => { if (arrived) tryStart(); if (played) off() })
        setTimeout(() => { off(); start(false) }, 15000)
      }
    },
  })
  // scrolled past it before it could arm (a fast scroll, or the page re-armed): show it written
  requestAnimationFrame(() => { if (!played && st.scroll() > st.start) start(st.progress >= 1) })
}
