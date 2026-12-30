import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { SANS, MONO } from '../lib/fonts'
import { sfx } from '../lib/sound'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import ProjectBook from './ProjectBook'
import { spine as hardboundSpine, pickMark, BANDS as SPINE_BANDS } from '../lib/hardbound'

/*
 * The projects, as a shelf of books you can pick up.
 *
 *  1. A wide wooden shelf in three sections. Each section is stocked with the real projects of
 *     one kind (software, graphics and media, creative arts), shown as books with their titles on
 *     the spines. Hover a section and it slides forward; click it to open it.
 *  2. The section's projects become a stack of landscape booklets, each with a cover made from
 *     the project's own image. Swipe (or drag, or press an arrow key) to flip through: the top
 *     booklet slides off and goes under the stack, and the rest rise one level, like dealing
 *     from a pile. Swiping the other way brings the bottom one back to the top.
 *
 * Plain three.js, no wrappers. Covers and spines are drawn on canvases from the project data, so
 * there are no image assets of books to ship. Booklets use a box with a material per face
 * (+x, -x, +y, -y, +z, -z): the cover on top, the spine on the left, page edges on the other
 * three sides.
 */

const PASTELS = ['#ff9ec9', '#ffc09a', '#ffe58f', '#9fe6c4', '#9ccdff', '#c3a9ff']
const LEATHERS = ['#7d3d42', '#315a61', '#ad7541', '#3e4d69', '#65734d', '#685174']
const FOIL = '#e7c889'
const INK = '#1f1d1a'
const SOFT = '#6b665f'
const PAPER = '#f8f6f0'
// the wooden roller at each end of a label scroll
// Bento: every project of the section at once. Eight tiles tile a 4 x 4 block exactly, then it repeats.
const BENTO = [[2, 2], [1, 1], [1, 2], [1, 1], [1, 2], [2, 2], [1, 1], [1, 1]]
function Bento({ items, onOpen }) {
  return (
    <div className="absolute inset-0 overflow-y-auto" style={{ padding: '58px clamp(16px, 3vw, 40px) 40px', WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, transparent 40px, #000 56px)', maskImage: 'linear-gradient(to bottom, transparent 0, transparent 40px, #000 56px)', scrollbarWidth: 'thin' }}>
      <style>{`
        @keyframes bk-tile-in { from { opacity: 0; transform: translateY(18px) scale(0.98) } to { opacity: 1; transform: none } }
        .bk-tile { border-radius: 20px; isolation: isolate; transition: box-shadow .35s, border-color .25s }
        .bk-tile img { border-radius: inherit; transition: transform 0.7s cubic-bezier(.2,.7,.2,1) }
        .bk-tile:hover, .bk-tile:focus-visible { border-color: rgba(31,29,26,.3); box-shadow: 0 20px 32px -18px rgba(40,28,12,.48) !important }
        .bk-tile:hover img, .bk-tile:focus-visible img { transform: scale(1.045) }
        .bk-tile:focus-visible { outline: 3px solid ${FOIL}; outline-offset: 3px }
        .bk-tile-caption { color: #fbf3df; background: linear-gradient(to top, rgba(26,16,8,.86) 0%, rgba(26,16,8,.62) 55%, rgba(26,16,8,0) 100%); padding-top: 46px !important }
        .bk-tile-no { display: inline-flex; align-items: center; gap: 8px; color: #e6c987; font-size: 10.5px; letter-spacing: .16em }
        .bk-tile-no::after { content: ''; width: 26px; height: 1px; background: linear-gradient(90deg, #e6c987, rgba(230,201,135,0)) }
        .bk-tile-title { display: block; margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 1px 8px rgba(0,0,0,.45) }
        .bk-tile-sub { display: block; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgba(251,243,223,.72); font-size: 12px }
        .bk-tile .bk-open { opacity: 0; transform: translateY(4px); transition: opacity 0.3s, transform 0.3s }
        .bk-tile:hover .bk-open, .bk-tile:focus-visible .bk-open { opacity: 1; transform: none }
        @media (prefers-reduced-motion: reduce) { .bk-tile { animation: none !important } .bk-tile img { transition: none } }
      `}</style>
      <div className="mx-auto grid w-full max-w-[1500px] grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" style={{ gridAutoRows: 'clamp(120px, 14vw, 190px)', gridAutoFlow: 'row dense' }}>
        {items.map((pr, i) => {
          const [cs, rs] = BENTO[i % BENTO.length]
          const leather = LEATHERS[i % LEATHERS.length]
          return (
            <button key={`${pr.title}-${i}`} type="button" onClick={() => onOpen(pr)} aria-label={`Open ${pr.title}`} className="bk-tile group relative block overflow-hidden text-left"
              style={{ gridColumn: `span ${Math.min(cs, 2)}`, gridRow: `span ${rs}`, background: leather, border: '1px solid rgba(31,29,26,0.18)', boxShadow: '0 10px 24px -14px rgba(40,28,12,0.5)', cursor: 'pointer', animation: `bk-tile-in 0.55s cubic-bezier(.2,.8,.2,1) ${Math.min(i * 35, 500)}ms both` }}>
              {pr.image
                ? <img src={pr.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                : <span className="absolute inset-0 grid place-items-center p-5 text-center" style={{ fontFamily: SANS, fontWeight: 600, fontSize: 'clamp(18px, 1.8vw, 26px)', letterSpacing: '-0.025em', color: '#f3e6c4' }}>{pr.title}</span>}
              <span className="bk-tile-caption absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-3 pb-3 md:px-4 md:pb-4" style={{ fontFamily: SANS }}>
                <span className="min-w-0">
                  <span className="bk-tile-no" style={{ fontFamily: MONO }}>{String(i + 1).padStart(2, '0')}</span>
                  <span className="bk-tile-title" style={{ fontSize: 'clamp(16px, 1.6vw, 22px)', fontWeight: 650, letterSpacing: '-0.02em', lineHeight: 1.1 }}>{pr.title}</span>
                  {pr.subtitle && <span className="bk-tile-sub">{pr.subtitle}</span>}
                </span>
                <span className="bk-open shrink-0 rounded-full px-3 py-1" style={{ background: 'rgba(251,243,223,.95)', color: INK, fontSize: 12, fontWeight: 600 }}>Open ↗</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const scrollRod = {
  width: 15, flex: 'none', borderRadius: 8, margin: '-5px 0',
  background: 'linear-gradient(90deg, #6a4521 0%, #c8955a 38%, #e6bb82 52%, #8a5a2b 100%)',
  boxShadow: 'inset 0 0 0 1px rgba(60,35,12,0.35)',
}

// stack geometry
const BW = 4.4 // booklet width (landscape)
const BD = 3.1 // depth
const BT = 0.15 // thickness
const SHOWN = 7 // booklets visible in the stack; deeper ones wait underneath
const MAX_COVERS = 5 // covers are drawn for this many booklets from the top, no more

const seeded = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// ---- canvases: wood, page edges, spines, covers --------------------------------------------
const canvasOf = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return c
}

// A richer wood: long grain lines that wander and thin out, tight growth rings, pores, medullary
// flecks and a faint sheen, on a plank wide enough that the repeat does not show.
function woodTextureV2() {
  const W = 2048, H = 512
  const c = canvasOf(W, H)
  const g = c.getContext('2d')
  const base = g.createLinearGradient(0, 0, 0, H)
  base.addColorStop(0, '#c2975f'); base.addColorStop(0.3, '#b48a56'); base.addColorStop(0.62, '#c39a63'); base.addColorStop(1, '#ad8350')
  g.fillStyle = base; g.fillRect(0, 0, W, H)
  const r = seeded(21)
  // broad tonal drift, as in a real board
  for (let i = 0; i < 26; i++) {
    const y = r() * H, h = 18 + r() * 70
    const q = g.createLinearGradient(0, y - h, 0, y + h)
    const dark = r() > 0.5
    q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, dark ? `rgba(70,42,20,${0.05 + r() * 0.08})` : `rgba(255,222,170,${0.05 + r() * 0.07})`); q.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = q; g.fillRect(0, y - h, W, h * 2)
  }
  // the grain: hundreds of fine lines that follow gentle, shared undulations
  for (let i = 0; i < 700; i++) {
    const y0 = r() * H, amp = 2 + r() * 14, ph = r() * 9, fr = 0.0025 + r() * 0.004
    g.strokeStyle = `rgba(${r() > 0.5 ? '70,42,22' : '238,200,148'},${0.03 + r() * 0.1})`
    g.lineWidth = 0.4 + r() * 1.7
    g.beginPath()
    const x0 = r() * W * 0.4, x1 = x0 + W * (0.5 + r() * 0.7)
    for (let x = x0; x <= x1; x += 32) g.lineTo(x, y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 3.1 + ph * 2) * amp * 0.25 + (r() - 0.5) * 1.2)
    g.stroke()
  }
  // a cathedral figure or two, the arches that flat-sawn boards show
  for (let k = 0; k < 2; k++) {
    const cx = 250 + r() * (W - 500), cy = 60 + r() * (H - 120)
    for (let ring = 0; ring < 9; ring++) {
      g.strokeStyle = `rgba(86,54,28,${0.1 - ring * 0.009})`; g.lineWidth = 1.1
      g.beginPath(); g.ellipse(cx, cy, 70 + ring * 26, 12 + ring * 9, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke()
    }
  }
  // pores: short dark dashes along the grain
  for (let i = 0; i < 3600; i++) {
    const x = r() * W, y = r() * H
    g.strokeStyle = `rgba(52,30,14,${0.05 + r() * 0.13})`; g.lineWidth = 0.6 + r() * 0.8
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3 + r() * 9, y + (r() - 0.5) * 0.8); g.stroke()
  }
  // a knot, quietly
  { const x = 300 + r() * 1400, y = 90 + r() * 330
    g.save(); g.translate(x, y); g.scale(2.2, 0.62)
    for (let ring = 0; ring < 7; ring++) { g.strokeStyle = `rgba(66,40,20,${0.2 - ring * 0.025})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, 0, 3 + ring * 4.5, 2.5 + ring * 3.4, 0, 0, Math.PI * 2); g.stroke() }
    g.fillStyle = 'rgba(52,30,14,0.45)'; g.beginPath(); g.ellipse(0, 0, 3.5, 2.6, 0, 0, Math.PI * 2); g.fill(); g.restore() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

// The back of the cabinet: tongue-and-groove planks, each its own tone, with dark grooves between.
function plankTexture() {
  const S = 1024, n = 8, pw = S / n
  const c = canvasOf(S, S)
  const g = c.getContext('2d')
  const r = seeded(33)
  for (let i = 0; i < n; i++) {
    const x = i * pw
    const tone = 128 + r() * 22
    g.fillStyle = `rgb(${tone + 20},${tone - 14},${tone - 52})`; g.fillRect(x, 0, pw, S)
    for (let k = 0; k < 90; k++) {
      const gx = x + 4 + r() * (pw - 8), len = 160 + r() * 520, y0 = r() * S
      g.strokeStyle = `rgba(${r() > 0.5 ? '58,34,16' : '218,176,122'},${0.04 + r() * 0.1})`; g.lineWidth = 0.5 + r() * 1.5
      g.beginPath()
      for (let y = y0; y < y0 + len; y += 24) g.lineTo(gx + Math.sin(y * 0.01 + k) * 2.2, y)
      g.stroke()
    }
    // the groove: a dark line with a lit lip beside it
    g.fillStyle = 'rgba(30,16,6,0.62)'; g.fillRect(x, 0, 3, S)
    g.fillStyle = 'rgba(255,225,170,0.18)'; g.fillRect(x + 3, 0, 2, S)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

// A small painted room to reflect, so varnish and metal have something to catch.
function envTexture() {
  const c = canvasOf(512, 256)
  const g = c.getContext('2d')
  const q = g.createLinearGradient(0, 0, 0, 256)
  q.addColorStop(0, '#fff6df'); q.addColorStop(0.45, '#b99a6a'); q.addColorStop(0.55, '#5e4430'); q.addColorStop(1, '#2c1f16')
  g.fillStyle = q; g.fillRect(0, 0, 512, 256)
  g.fillStyle = '#fffdf4'
  for (const [x, y, w, h] of [[30, 40, 80, 80], [180, 24, 100, 60], [340, 50, 56, 84], [440, 32, 56, 92]]) g.fillRect(x, y, w, h)
  const t = new THREE.CanvasTexture(c)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// The outline of the nameplate: a long cartouche with stepped corners and rounded ends. Works on a
// THREE.Shape and on a canvas path alike. (w, h) is the straight part; the ends bulge out past it.
const PLATE_BULGE = 0.5 // how far the ends bulge, as a share of the height
function plateOutline(p, w, h) {
  const x = w / 2, y = h / 2, a = w * 0.03, s = h * 0.13, bu = h * PLATE_BULGE
  p.moveTo(-x + a, y)
  p.lineTo(x - a, y); p.lineTo(x - a, y - s); p.lineTo(x, y - s)
  p.quadraticCurveTo(x + bu, 0, x, -(y - s))
  p.lineTo(x - a, -(y - s)); p.lineTo(x - a, -y)
  p.lineTo(-x + a, -y); p.lineTo(-x + a, -(y - s)); p.lineTo(-x, -(y - s))
  p.quadraticCurveTo(-x - bu, 0, -x, y - s)
  p.lineTo(-x + a, y - s)
  p.closePath()
}
// the enamelled face of the plate, with its double rule and the category in capitals
function plateFaceTexture(title, w, h) {
  const S = 260, bu = h * PLATE_BULGE
  const Wc = Math.round((w + bu) * S), Hc = Math.round(h * S)
  const c = canvasOf(Wc, Hc)
  const g = c.getContext('2d')
  const path = (iw, ih) => { const p = new Path2D(); const o = { moveTo: (x, y) => p.moveTo(Wc / 2 + x * S, Hc / 2 - y * S), lineTo: (x, y) => p.lineTo(Wc / 2 + x * S, Hc / 2 - y * S), quadraticCurveTo: (cx, cy, x, y) => p.quadraticCurveTo(Wc / 2 + cx * S, Hc / 2 - cy * S, Wc / 2 + x * S, Hc / 2 - y * S), closePath: () => p.closePath() }; plateOutline(o, iw, ih); return p }
  g.fillStyle = '#f3f1e9'; g.fillRect(0, 0, Wc, Hc)
  // a little paper grain in the enamel
  const r = seeded(5)
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,110,90,${r() * 0.05})`; g.fillRect(r() * Wc, r() * Hc, 1 + r() * 3, 1) }
  g.lineJoin = 'round'
  g.strokeStyle = '#b9b2a6'; g.lineWidth = 5; g.stroke(path(w - 0.1, h - 0.1))
  g.strokeStyle = '#cbc4b8'; g.lineWidth = 2.5; g.stroke(path(w - 0.2, h - 0.2))
  g.fillStyle = '#2b241c'; g.textBaseline = 'middle'
  const text = title.toUpperCase()
  const room = Wc * 0.7, font = (s) => { g.font = `700 ${s}px Georgia, "Times New Roman", serif` }
  const spacedW = (s, str) => { font(s); const gap = s * 0.07; return [...str].reduce((a, ch) => a + g.measureText(ch).width + gap, -gap) }
  const fit = (str, maxS) => { let s = maxS; while (spacedW(s, str) > room && s > 10) s -= 1; return s }
  // one line, or two when the title is long: whichever lets the letters be bigger
  const words = text.split(' ')
  let lines = [text], fs = fit(text, Hc * 0.4)
  if (words.length > 1) {
    let best = null
    for (let i = 1; i < words.length; i++) { const ls = [words.slice(0, i).join(' '), words.slice(i).join(' ')]; const s = Math.min(fit(ls[0], Hc * 0.3), fit(ls[1], Hc * 0.3)); if (!best || s > best.s) best = { ls, s } }
    if (best.s > fs * 1.12) { lines = best.ls; fs = best.s }
  }
  const lh = fs * 1.12
  lines.forEach((ln, li) => {
    const gap = fs * 0.07, w = spacedW(fs, ln)
    let X = Wc / 2 - w / 2; g.textAlign = 'left'; font(fs)
    const Y = Hc / 2 + (li - (lines.length - 1) / 2) * lh + fs * 0.04
    for (const ch of ln) { g.fillText(ch, X, Y); X += g.measureText(ch).width + gap }
  })
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// the edge of a block of paper: cream, finely striped, one stripe per sheet
function pagesTexture() {
  const c = canvasOf(16, 128)
  const g = c.getContext('2d')
  const paper = g.createLinearGradient(0, 0, 16, 0)
  paper.addColorStop(0, '#d9d0bd'); paper.addColorStop(0.18, '#fffdf5'); paper.addColorStop(0.82, '#f0eadc'); paper.addColorStop(1, '#d6cbb5')
  g.fillStyle = paper; g.fillRect(0, 0, 16, 128)
  g.fillStyle = 'rgba(136,124,102,0.38)'
  for (let y = 0; y < 128; y += 2) g.fillRect(0, y, 16, 0.65)
  g.fillStyle = 'rgba(255,255,255,0.5)'
  for (let y = 1; y < 128; y += 6) g.fillRect(0, y, 16, 0.6)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

function fitText(g, text, maxW, size, weight = 700) {
  let s = size
  g.font = `${weight} ${s}px ${SANS}`
  while (g.measureText(text).width > maxW && s > 10) { s -= 2; g.font = `${weight} ${s}px ${SANS}` }
  return s
}

function wrap(g, text, x, y, maxW, lh, maxLines) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w } else line = test
  }
  if (line) lines.push(line)
  lines.slice(0, maxLines).forEach((l, i) => g.fillText(i === maxLines - 1 && lines.length > maxLines ? `${l}…` : l, x, y + i * lh))
  return Math.min(lines.length, maxLines)
}

function stackSpineTexture(title, color, i) {
  const c = canvasOf(1024, 56)
  const g = c.getContext('2d')
  const shade = g.createLinearGradient(0, 0, 0, 56)
  shade.addColorStop(0, '#fff'); shade.addColorStop(0.18, color); shade.addColorStop(0.78, color); shade.addColorStop(1, '#201b18')
  g.fillStyle = shade; g.fillRect(0, 0, 1024, 56)
  g.strokeStyle = 'rgba(231,200,137,0.85)'; g.lineWidth = 1.5
  g.strokeRect(8, 5, 1008, 46)
  g.fillStyle = FOIL; g.font = `600 13px ${MONO}`; g.textAlign = 'left'; g.textBaseline = 'middle'
  g.fillText(String(i + 1).padStart(2, '0'), 22, 28)
  g.fillStyle = '#fff1cf'
  let label = String(title).trim()
  let size = 22
  g.font = `600 ${size}px Georgia, serif`
  while (g.measureText(label).width > 920 && size > 14) { size -= 1; g.font = `600 ${size}px Georgia, serif` }
  while (g.measureText(label).width > 920 && label.length > 3) label = `${label.slice(0, -2).trimEnd()}…`
  g.fillText(label, 62, 28)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// the cover of a booklet in the stack. `img` may be null (not loaded yet, or it failed).
function drawCover(canvas, p, i, total, kind, img) {
  const w = canvas.width
  const h = canvas.height
  const g = canvas.getContext('2d')
  const pastel = PASTELS[i % PASTELS.length]
  g.fillStyle = PAPER
  g.fillRect(0, 0, w, h)

  const cover = (x, y, bw, bh) => { // draw img to fill a box, like object-fit: cover
    const s = Math.max(bw / img.width, bh / img.height)
    g.save(); g.beginPath(); g.rect(x, y, bw, bh); g.clip() // the overflow of the scaled image is cut off
    g.drawImage(img, x + (bw - img.width * s) / 2, y + (bh - img.height * s) / 2, img.width * s, img.height * s)
    g.restore()
  }

  if (kind === 'dev') {
    // circle of the project's image, a solid pastel disc overlapping it, fine arches below
    const cx = w * 0.7; const cy = h * 0.34; const r = h * 0.3
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip()
    if (img) cover(cx - r, cy - r, r * 2, r * 2); else { g.fillStyle = pastel; g.globalAlpha = 0.5; g.fillRect(cx - r, cy - r, r * 2, r * 2) }
    g.restore()
    g.strokeStyle = 'rgba(120,112,98,0.55)'; g.lineWidth = 2
    g.beginPath(); g.arc(cx, cy, r + 10, 0, Math.PI * 2); g.stroke()
    g.fillStyle = pastel
    g.beginPath(); g.arc(w * 0.62, h * 0.55, h * 0.15, 0, Math.PI * 2); g.fill()
    g.strokeStyle = 'rgba(120,112,98,0.5)'; g.lineWidth = 1.6
    for (let k = 0; k < 6; k++) { // nested arches
      const aw = h * (0.17 + k * 0.028)
      g.beginPath(); g.moveTo(w * 0.62 - aw, h * 0.98); g.lineTo(w * 0.62 - aw, h * 0.55); g.arc(w * 0.62, h * 0.55, aw, Math.PI, 0); g.lineTo(w * 0.62 + aw, h * 0.98); g.stroke()
    }
    // dots: a tall column by the spine and a block under the title
    g.fillStyle = 'rgba(60,56,50,0.75)'
    for (let a = 0; a < 3; a++) for (let b = 0; b < 12; b++) { g.beginPath(); g.arc(w * 0.1 + a * 13, h * 0.1 + b * 13, 3.2, 0, 7); g.fill() }
    g.fillStyle = pastel
    for (let a = 0; a < 11; a++) for (let b = 0; b < 4; b++) { g.beginPath(); g.arc(w * 0.1 + a * 17, h * 0.79 + b * 17, 4.6, 0, 7); g.fill() }
    // text
    g.fillStyle = '#7a7468'; g.font = `600 22px ${SANS}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'
    g.fillText('Portfolio', w * 0.1, h * 0.46)
    g.fillStyle = '#34312d'; g.font = `700 ${Math.round(h * 0.108)}px ${SANS}`
    const n = wrap(g, p.title, w * 0.1, h * 0.46 + h * 0.115, w * 0.44, h * 0.115, 2)
    const by = h * 0.46 + h * 0.115 * n + 14
    g.fillStyle = pastel
    g.beginPath(); g.roundRect(w * 0.1, by, w * 0.4, 46, 23); g.fill()
    g.fillStyle = '#34312d'; g.font = `600 20px ${SANS}`
    g.fillText((p.tags[0] || 'Software development').toUpperCase(), w * 0.1 + 24, by + 30)
  } else {
    // a poster or a piece of art: the work fills the cover, a white label under it
    const ph = h * 0.8
    if (img) cover(0, 0, w, ph); else { g.fillStyle = pastel; g.globalAlpha = 0.5; g.fillRect(0, 0, w, ph); g.globalAlpha = 1 }
    g.fillStyle = pastel; g.fillRect(0, ph, w * 0.22, 8)
    g.fillStyle = '#34312d'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    g.font = `700 ${Math.round(h * 0.062)}px ${SANS}`
    fitText(g, p.title, w * 0.7, Math.round(h * 0.062))
    g.fillText(p.title, w * 0.06, ph + h * 0.1)
    g.fillStyle = '#7a7468'; g.font = `600 20px ${MONO}`
    g.fillText(`NO. ${String(i + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, w * 0.06, ph + h * 0.165)
  }
  // the hinge: a darker, softer strip where the cover folds along the spine
  const gr = g.createLinearGradient(0, 0, w * 0.045, 0)
  gr.addColorStop(0, 'rgba(60,52,38,0.22)'); gr.addColorStop(0.5, 'rgba(60,52,38,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0.0)')
  g.fillStyle = gr; g.fillRect(0, 0, w * 0.045, h)
  g.fillStyle = 'rgba(60,52,38,0.12)'; g.fillRect(w * 0.045, 0, 2, h)
  // A restrained print grain keeps the cover from reading as a perfectly digital plane.
  const grain = seeded(i * 97 + 23)
  for (let n = 0; n < 900; n++) {
    const alpha = 0.018 + grain() * 0.025
    g.fillStyle = grain() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(52,42,31,${alpha})`
    g.fillRect(grain() * w, grain() * h, 1.3, 1.3)
  }
}

const loadImage = (src) => new Promise((res) => {
  if (!src) return res(null)
  const im = new Image()
  im.crossOrigin = 'anonymous'
  im.onload = () => res(im)
  im.onerror = () => res(null) // no CORS, or gone: the cover is drawn without it
  im.src = src
})

// ---- the component ---------------------------------------------------------------------------
export default function BookShelf3D({ shelves, onOpen }) {
  const mount = useRef(null)
  const labelRefs = useRef([])
  const engine = useRef(null)
  const [ui, setUi] = useState({ layout: 'books', mode: 'shelf', section: null, hover: null, top: 0, swiped: false, transitioning: false, failed: false })

  const onOpenRef = useRef(onOpen)
  useEffect(() => { onOpenRef.current = onOpen }, [onOpen])

  useEffect(() => {
    const host = mount.current
    const wheelSurface = host.parentElement
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const speed = reduce ? 40 : 1
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setUi((u) => ({ ...u, failed: true }))
      return undefined
    }
    // 1.5 is indistinguishable from 2 for soft, painted surfaces but draws 44% fewer pixels; the
    // loop below drops to 1 on its own if the machine cannot keep up.
    let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
    renderer.setPixelRatio(pixelRatio)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    const dom = renderer.domElement
    dom.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;outline:none'
    host.appendChild(dom)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
    scene.add(new THREE.HemisphereLight(0xfffbf2, 0x77614d, 0.95))
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.4)
    sun.position.set(-6, 9, 12)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -8.5, right: 8.5, top: 9.6, bottom: -7.5, near: 1, far: 32 })
    sun.shadow.radius = 5
    sun.shadow.bias = -0.0004
    scene.add(sun)
    const fill = new THREE.DirectionalLight(0xd8e4ff, 0.45)
    fill.position.set(7, 4, 8)
    scene.add(fill)

    const pages = pagesTexture()
    const wood = woodTextureV2()
    // the same plank, turned a quarter, for the uprights and dividers so their grain runs up and down
    const woodUp = wood.clone()
    woodUp.rotation = Math.PI / 2; woodUp.center.set(0.5, 0.5); woodUp.needsUpdate = true
    const plank = plankTexture()
    plank.repeat.set(3.1, 1.5)
    const room = envTexture()
    scene.environment = room
    scene.environmentIntensity = 0.5 // varnish and brass get a little reflection; the books stay matte
    const disposables = [pages, wood, woodUp, plank, room]
    const keep = (x) => { disposables.push(x); return x }
    const pagesMat = keep(new THREE.MeshStandardMaterial({ map: pages, roughness: 0.96 }))
    const varnished = (map) => keep(new THREE.MeshPhysicalMaterial({ map, bumpMap: map, bumpScale: 0.06, roughness: 0.56, clearcoat: 0.42, clearcoatRoughness: 0.4, envMapIntensity: 0.9 }))
    const woodMat = varnished(wood)
    const woodUpMat = varnished(woodUp)
    const backMat = keep(new THREE.MeshStandardMaterial({ map: plank, bumpMap: plank, bumpScale: 0.35, roughness: 0.92 }))
    const darkWoodMat = keep(new THREE.MeshStandardMaterial({ map: wood, color: '#9c7a58', roughness: 0.66, envMapIntensity: 0.6 }))
    const brassMat = keep(new THREE.MeshStandardMaterial({ color: '#b88d4f', metalness: 0.85, roughness: 0.3, envMapIntensity: 1.2 }))
    const plateMetal = keep(new THREE.MeshStandardMaterial({ color: '#a89c84', metalness: 0.88, roughness: 0.34, envMapIntensity: 1.25 }))

    // ============================== the shelf ==============================
    const shelf = new THREE.Group()
    scene.add(shelf)
    const shadeMats = []
    const shelfMats = [woodMat, woodUpMat, backMat, darkWoodMat, brassMat, plateMetal]
    const CW = 3.9 // inner width of a section
    const DIV = 0.22
    const RH = 5.7 // height of a section: tall enough that the shelf fills a screen
    const ROWS = 1 // three sections side by side, one row each
    const HS = RH / 3.5 // how much taller the books are than the original proportions
    const MID = 0.26 // thickness of the board between the rows
    const IH = RH * ROWS + MID * (ROWS - 1) // inner height
    const DEPTH = 1.5
    const HEAD_H = 1.0 // the headboard above the cabinet
    const CENTERS = [-(CW + DIV), 0, CW + DIV]
    const TOTAL_W = CW * 3 + DIV * 2 + 0.5
    const board = (w, h, d, x, y, z = 0, up = false) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.02, w / 4, h / 4, d / 4)), up ? woodUpMat : woodMat)
      m.position.set(x, y, z)
      m.castShadow = true; m.receiveShadow = true
      keep(m.geometry)
      shelf.add(m)
      return m
    }
    board(TOTAL_W, 0.24, DEPTH + 0.1, 0, -0.12) // base
    board(TOTAL_W, 0.24, DEPTH + 0.1, 0, IH + 0.12) // top
    board(0.25, IH + 0.48, DEPTH, -TOTAL_W / 2 + 0.125, IH / 2, 0, true) // sides
    board(0.25, IH + 0.48, DEPTH, TOTAL_W / 2 - 0.125, IH / 2, 0, true)
    board(DIV, IH, DEPTH, -(CW + DIV) / 2 - 0.0, IH / 2, 0, true)
    board(DIV, IH, DEPTH, (CW + DIV) / 2, IH / 2, 0, true)
    // the boards between the rows, one per section so the dividers stay unbroken
    for (let row = 1; row < ROWS; row++) {
      for (const cx of CENTERS) board(CW, MID, DEPTH, cx, row * (RH + MID) - MID / 2)
    }
    // A slim front nosing gives the boards a finished, furniture-like edge.
    const lip = (w, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.085, 0.1), darkWoodMat)
      m.position.set(x, y, DEPTH / 2 + 0.045); m.castShadow = true; m.receiveShadow = true
      keep(m.geometry); shelf.add(m)
    }
    lip(TOTAL_W - 0.12, 0, -0.045)
    lip(TOTAL_W - 0.12, 0, IH + 0.045)
    // The inner backing is stained darker than the outer frame, with fine inset battens.
    const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(TOTAL_W - 0.4, IH), backMat)
    backPanel.position.set(0, IH / 2, -DEPTH / 2 + 0.02)
    backPanel.receiveShadow = true
    keep(backPanel.geometry)
    shelf.add(backPanel)
    for (const x of [-CW - DIV, -CW / 2, 0, CW / 2, CW + DIV]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.018, IH - 0.12, 0.016), darkWoodMat)
      seam.position.set(x, IH / 2, -DEPTH / 2 + 0.025)
      keep(seam.geometry); shelf.add(seam)
    }
    // Small brass pins set into the front uprights catch the light as the view moves.
    for (const x of [-TOTAL_W / 2 + 0.125, TOTAL_W / 2 - 0.125]) {
      for (const y of [0.2, IH + 0.12]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), brassMat)
        pin.rotation.x = Math.PI / 2; pin.position.set(x, y, DEPTH / 2 + 0.11)
        keep(pin.geometry); shelf.add(pin)
      }
    }

    // ---- a skirting along the foot, and a thick headboard with a cornice and a nameplate per section
    {
      const part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; keep(geo); shelf.add(m); return m }
      const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3))
      part(rbox(TOTAL_W + 0.08, 0.17, 0.12, 0.03), darkWoodMat, 0, -0.1, DEPTH / 2 + 0.06)

      const TOP = IH + 0.24
      const hbDepth = DEPTH - 0.1
      const zf = -0.04 + hbDepth / 2 // the front face of the headboard
      part(rbox(TOTAL_W - 0.04, HEAD_H, hbDepth), woodMat, 0, TOP + HEAD_H / 2, -0.04)
      // a raised-panel frame over each section, with the panel inside it a shade deeper
      for (const cx of CENTERS) {
        const fw = CW - 0.12, fh = HEAD_H - 0.28, bar = 0.07
        part(new THREE.PlaneGeometry(fw - bar, fh - bar), darkWoodMat, cx, TOP + HEAD_H / 2, zf + 0.006)
        for (const s of [-1, 1]) {
          part(rbox(fw, bar, 0.07, 0.02), woodMat, cx, TOP + HEAD_H / 2 + s * (fh / 2), zf + 0.025)
          part(rbox(bar, fh, 0.07, 0.02), woodUpMat, cx + s * (fw / 2 - bar / 2), TOP + HEAD_H / 2, zf + 0.025)
        }
      }
      // the cornice: three boards, each stepping further out, with a row of dentils under the first
      const yC = TOP + HEAD_H
      part(rbox(TOTAL_W + 0.12, 0.14, DEPTH + 0.1, 0.03), woodMat, 0, yC + 0.07, 0)
      part(rbox(TOTAL_W + 0.3, 0.11, DEPTH + 0.28, 0.035), woodMat, 0, yC + 0.14 + 0.055, 0)
      part(rbox(TOTAL_W + 0.42, 0.07, DEPTH + 0.38, 0.03), darkWoodMat, 0, yC + 0.25 + 0.035, 0)
      const dent = new THREE.InstancedMesh(rbox(0.085, 0.1, 0.1, 0.012), woodMat, 120)
      keep(dent.geometry)
      const dm = new THREE.Matrix4()
      let nd = 0
      for (let x = -TOTAL_W / 2 + 0.3; x <= TOTAL_W / 2 - 0.3 && nd < 120; x += 0.17, nd++) { dm.makeTranslation(x, yC - 0.055, zf + 0.06); dent.setMatrixAt(nd, dm) }
      dent.count = nd; dent.castShadow = dent.receiveShadow = true
      shelf.add(dent)

      // the nameplates: a pewter-brass frame with an enamel face carrying the category
      const PW = 2.35, PH = 0.62, FD = 0.03
      const outer = new THREE.Shape(); plateOutline(outer, PW, PH)
      const frameGeo = new THREE.ExtrudeGeometry(outer, { depth: FD, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 14 })
      keep(frameGeo)
      const w2 = PW - 0.1, h2 = PH - 0.1
      const innerShape = new THREE.Shape(); plateOutline(innerShape, w2, h2)
      const faceGeo = new THREE.ShapeGeometry(innerShape, 14)
      {
        faceGeo.computeBoundingBox()
        const bb = faceGeo.boundingBox, uv = faceGeo.attributes.uv, pos = faceGeo.attributes.position
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y))
      }
      keep(faceGeo)
      shelves.forEach((sec, k) => {
        const cx = CENTERS[k], cy = TOP + HEAD_H / 2
        part(frameGeo.clone(), plateMetal, cx, cy, zf + 0.06)
        const faceTex = keep(plateFaceTexture(sec.title, w2, h2))
        const faceMat = keep(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.5, envMapIntensity: 0.4 }))
        shelfMats.push(faceMat)
        const face = part(faceGeo, faceMat, cx, cy, zf + 0.06 + FD + 0.013)
        face.castShadow = false
      })
    }

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.16 }))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.24
    ground.receiveShadow = true
    scene.add(ground)
    const stackGround = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.2 }))
    stackGround.rotation.x = -Math.PI / 2
    stackGround.position.y = -0.006
    stackGround.receiveShadow = true
    stackGround.visible = false
    keep(stackGround.geometry); keep(stackGround.material)
    scene.add(stackGround)

    // A hardbound book standing on the shelf, drawn like the ones in the opened piles: a rounded spine
    // with raised bands, gilt rules, an emblem, the title in a panel and the author, between two
    // leather boards, with the paper block between them. Built lying along local x (spine at x = 0,
    // fore-edge at x = depth), y up the book, z across its thickness, then turned to face the front.
    const standingBook = (p, color, th, len, depth) => {
      const bk = { title: p.title, author: 'Soronio', color, mark: pickMark(p) }
      const [a, m] = hardboundSpine(bk, (th * 3.6) / len)
      const tex = (c, data) => { const x = keep(new THREE.CanvasTexture(c)); if (!data) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x }
      const spineMat = keep(new THREE.MeshStandardMaterial({ map: tex(a), roughnessMap: tex(m, true), metalnessMap: tex(m, true), bumpMap: tex(m, true), bumpScale: 1.7, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 1.1 }))
      const boardMat = keep(new THREE.MeshStandardMaterial({ color, roughness: 0.74, metalness: 0.05, envMapIntensity: 0.5 }))
      const k = Math.min(1, th / 0.45) // thin books are rounded less
      const lift = (u) => SPINE_BANDS.reduce((s, b) => s + 0.045 * k * Math.exp(-(((u - b) / 0.0085) ** 4)), 0)
      const U = 80, V = 12, pos = [], uv = [], ix = []
      for (let r = 0; r <= U * 2; r++) for (let j = 0; j <= V; j++) {
        const u = r / (U * 2), w = (j / V) * 2 - 1, ang = w * 1.25
        pos.push(-(0.02 + (Math.cos(ang) - Math.cos(1.25)) * 0.34 * k + lift(u) * (1 - w ** 6)), len / 2 - u * len, (Math.sin(ang) / Math.sin(1.25)) * (th / 2)); uv.push(u, j / V)
        if (r < U * 2 && j < V) { const q = r * (V + 1) + j, q2 = q + V + 1; ix.push(q, q + 1, q2, q2, q + 1, q2 + 1) }
      }
      const geo = keep(new THREE.BufferGeometry())
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals()
      const root = new THREE.Group()
      root.add(new THREE.Mesh(geo, spineMat))
      const BD2 = Math.min(0.04, th * 0.18)
      for (const s of [-1, 1]) {
        const board = new THREE.Mesh(keep(new THREE.BoxGeometry(depth, len, BD2)), boardMat)
        board.position.set(depth / 2, 0, s * (th / 2 - BD2 / 2)); root.add(board)
      }
      const block = new THREE.Mesh(keep(new THREE.BoxGeometry(depth - 0.1, len - 0.1, th - BD2 * 2 - 0.006)), pagesMat)
      block.position.set(depth / 2 - 0.02, 0, 0); root.add(block)
      root.rotation.y = Math.PI / 2
      root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
      shelfMats.push(spineMat, boardMat)
      return { root, bulge: 0.02 + 0.685 * 0.34 * k + 0.045 * k }
    }

    // Soft shading that gives the cabinet depth: a blob of contact shadow under and behind each book, a
    // dark gradient where the top board overhangs, and darker edges where the back meets the dividers.
    const blobTex = keep((() => { const c = canvasOf(64, 64), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,0.55)'); q.addColorStop(0.6, 'rgba(0,0,0,0.2)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const x = new THREE.CanvasTexture(c); return x })())
    const edgeTex = (dir) => keep((() => { const c = canvasOf(64, 64), g = c.getContext('2d'); const q = dir === 'v' ? g.createLinearGradient(0, 0, 0, 64) : g.createLinearGradient(0, 0, 64, 0); q.addColorStop(0, 'rgba(20,10,2,0.62)'); q.addColorStop(1, 'rgba(20,10,2,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })())
    const topShade = edgeTex('v'), sideShade = edgeTex('h')
    // (these stay transparent whatever the shelf's fade is doing, so they are faded separately)
    const shade = (tex, w, h, x, y, z, rot = [0, 0, 0], flipX = false) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })))
      m.position.set(x, y, z); m.rotation.set(...rot); if (flipX) m.scale.x = -1
      keep(m.geometry); shelf.add(m); shadeMats.push(m.material); return m
    }
    for (const cx of CENTERS) {
      shade(topShade, CW, 1.5, cx, IH - 0.75, -DEPTH / 2 + 0.035) // under the top board, on the back
      shade(sideShade, 0.7, IH, cx - CW / 2 + 0.35, IH / 2, -DEPTH / 2 + 0.035) // by the left divider
      shade(sideShade, 0.7, IH, cx + CW / 2 - 0.35, IH / 2, -DEPTH / 2 + 0.035, [0, 0, 0], true) // by the right
    }

    const comps = shelves.map((sec, k) => {
      const g = new THREE.Group()
      g.position.x = CENTERS[k]
      shelf.add(g)
      const tint = PASTELS[(k * 2 + 1) % PASTELS.length]
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(CW, IH), new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0, depthWrite: false }))
      glow.position.set(0, IH / 2, -DEPTH / 2 + 0.04)
      shelf.add(glow)
      glow.position.x = CENTERS[k]
      keep(glow.geometry); keep(glow.material)

      const hit = new THREE.Mesh(new THREE.BoxGeometry(CW, IH, DEPTH), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
      hit.position.set(CENTERS[k], IH / 2, 0)
      hit.userData.k = k
      hit.layers.set(1) // raycast only: the camera (layer 0) never draws it
      shelf.add(hit)
      keep(hit.geometry); keep(hit.material)

      // books standing on the shelf, packed from the left; the section's projects are split
      // between its rows (the lower row first), and the lower row also holds a flat pile
      const r = seeded(k * 31 + 5)
      const items = sec.items.slice(0, 14)
      const perRow = Math.ceil(items.length / ROWS)
      for (let row = 0; row < ROWS; row++) {
        const rowItems = items.slice(row * perRow, (row + 1) * perRow)
        const y0 = row * (RH + MID)
        let x = -CW / 2 + 0.14
        const room = CW / 2 - (row === 0 && items.length ? 1.55 : 0.2)
        rowItems.forEach((p, j) => {
          const i = row * perRow + j
          const w = (0.2 + r() * 0.16) * (1 + (HS - 1) * 0.3)
          const hgt = (2.2 + r() * 1.0) * HS
          const dep = (0.9 + r() * 0.42) * 1.1
          if (x + w > room) return
          const color = LEATHERS[(i + k * 2) % LEATHERS.length]
          const zFront = -DEPTH / 2 + 0.12 + dep // where the old flat spine sat
          const { root, bulge } = standingBook(p, color, w, hgt, dep - 0.12)
          // some books sit a little proud of their neighbours, a few lean a touch, none quite in line
          const proud = r() < 0.35 ? 0.05 + r() * 0.13 : 0
          const lean = (r() - 0.5) * 0.03
          root.position.set(x + w / 2, y0 + hgt / 2, zFront - bulge + proud)
          root.rotation.y += (r() - 0.5) * 0.03
          root.rotation.z = lean
          g.add(root)
          // contact shadows: on the shelf under the book, and on the back panel behind it
          const under = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.5, dep + 0.2), keep(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })))
          under.rotation.x = -Math.PI / 2; under.position.set(x + w / 2, y0 + 0.006, zFront - dep / 2 + proud); keep(under.geometry); g.add(under); shadeMats.push(under.material)
          const behind = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.55, hgt + 0.5), keep(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })))
          behind.position.set(x + w / 2 + 0.06, y0 + hgt / 2, -DEPTH / 2 + 0.04); keep(behind.geometry); g.add(behind); shadeMats.push(behind.material)
          x += w + 0.012
        })
      }
      // a few booklets lying flat at the right of the lower row, a hint of what is inside
      if (items.length) {
        for (let b = 0; b < 3; b++) {
          const col = keep(new THREE.MeshStandardMaterial({ color: LEATHERS[(k + b * 2) % LEATHERS.length], roughness: 0.8 }))
          const m = new THREE.Mesh(keep(new THREE.BoxGeometry(1.4, 0.12, 1.0)), [pagesMat, col, col, col, pagesMat, pagesMat])
          m.position.set(CW / 2 - 0.85 + (b - 1) * 0.06, 0.06 + b * 0.125, 0.25 + (b - 1) * 0.04)
          m.rotation.y = 0.28 + b * 0.08
          m.castShadow = true; m.receiveShadow = true
          g.add(m)
          shelfMats.push(col)
        }
      }
      return { k, g, glow, hit, lift: 0, glowV: 0, sec }
    })
    const hits = comps.map((c) => c.hit)

    // ============================== the stack ==============================
    const stack = new THREE.Group()
    stack.visible = false
    scene.add(stack)
    let books = [] // all booklets of the open section
    let order = [] // top to bottom
    const bookGeo = keep(new THREE.BoxGeometry(BW, BT, BD))

    const makeCover = (b) => {
      if (b.covered) return
      b.covered = true
      const c = canvasOf(1024, 726)
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
      b.tex = tex
      drawCover(c, b.p, b.i, books.length, b.kind, null)
      b.mats[2] = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, metalness: 0.015 })
      b.mesh.material = b.mats
      loadImage(b.p.image).then((img) => {
        if (!img || b.dead) return
        drawCover(c, b.p, b.i, books.length, b.kind, img)
        tex.needsUpdate = true
        wake(300) // a cover image arrived: draw it
      })
    }
    const ensureCovers = () => order.slice(0, MAX_COVERS).forEach(makeCover)

    const buildStack = (sec) => {
      const r = seeded(sec.id.length * 77 + 3)
      books = sec.items.map((p, i) => {
        const spineTex = stackSpineTexture(p.title, LEATHERS[i % LEATHERS.length], i)
        const spineMat = new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.84 })
        const backMat2 = new THREE.MeshStandardMaterial({ color: '#eee7d9', roughness: 0.88 })
        const plain = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.76 })
        // +x fore-edge, -x spine, +y cover (drawn on demand), -y back, +z and -z page edges
        const mats = [pagesMat, spineMat, plain, backMat2, pagesMat, pagesMat]
        const mesh = new THREE.Mesh(bookGeo, mats)
        mesh.castShadow = true; mesh.receiveShadow = true
        mesh.userData.book = true
        stack.add(mesh)
        return { p, i, kind: sec.kind, mesh, mats, slot: i, off: 0, lift: 0, peek: 0, rot: 0, jx: (r() - 0.5) * 0.07, jz: (r() - 0.5) * 0.06, jr: (r() - 0.5) * 0.008, covered: false, tex: null, dead: false, own: [spineMat, backMat2, plain, spineTex] }
      })
      order = [...books]
      ensureCovers()
    }
    const clearStack = () => {
      books.forEach((b) => { gsap.killTweensOf(b); b.dead = true; stack.remove(b.mesh); b.tex?.dispose(); b.mats[2]?.dispose(); b.own.forEach((m) => m.dispose()) })
      books = []; order = []
      hoverBook = null
    }

    const place = (b) => {
      const n = Math.min(order.length || 1, SHOWN)
      const s = Math.min(b.slot, SHOWN - 1)
      const sc = clamp(SHOWN - b.slot, 0, 1)
      b.mesh.visible = sc > 0.01
      b.mesh.scale.setScalar(Math.max(sc, 0.0001))
      b.mesh.position.set(b.off + b.jx, BT / 2 + (n - 1 - s) * (BT + 0.004) + b.lift + (b.peek || 0), b.jz)
      b.mesh.rotation.y = b.rot + b.jr
      b.mesh.rotation.z = b.off * 0.012 // leans a touch as it slides
    }

    // ============================== camera poses ==============================
    const cam = { px: 0, py: 4, pz: 16, tx: 0, ty: 1.7, tz: 0 }
    const shelfPose = () => {
      const aspect = camera.aspect
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const topY = IH + 0.24 + HEAD_H + 0.32 // the top of the cornice
      const dist = Math.max((TOTAL_W / 2 + 0.55) / (t * aspect), ((topY + 0.24) / 2 + 0.7) / t) // the shelf reaches the edges
      const ty = (topY - 0.24) / 2
      return { px: 0, py: ty, pz: dist, tx: 0, ty, tz: 0 } // level with the middle of the shelf, looking straight at it
    }
    const stackPose = () => {
      const aspect = camera.aspect
      const k = Math.max(0.84, 1.2 / aspect) // narrower screens pull back
      return { px: 4.8 * k, py: 7.4 * k, pz: 8.6 * k, tx: 0, ty: 0.1, tz: 0 }
    }

    // ============================== state & interaction ==============================
    let mode = 'shelf'
    let busy = false
    let hoverK = -1
    let hoverBook = null
    let visible = true
    let raf = 0
    let awakeUntil = 0
    let disposed = false
    let lastT = 0
    let frameAvg = 16
    let labelHalf = 140
    // The scene is drawn only while something is moving. `wake` keeps the loop alive for `ms`.
    const wake = (ms = 1000) => {
      if (disposed) return
      awakeUntil = Math.max(awakeUntil, performance.now() + ms)
      if (!raf) raf = requestAnimationFrame(frame)
    }
    let wheelTimer = 0
    let wheelLock = false // one scroll gesture = one book, however long a trackpad coasts
    let lastMag = 0
    let lastStepAt = 0
    let pendingWheel = 0 // a scroll that arrived mid-flip: played once, right after it
    let bentoOn = false // the bento view is showing, so the 3D scene sleeps
    let paused = false
    const view = { x: 0, y: 0 }
    const ptr = { x: 0, y: 0 } // the cursor, in pixels inside the stage
    const cur = { x: 0, y: 0 } // where the label scroll is, easing after the cursor
    const viewTarget = { x: 0, y: 0 }
    const ray = new THREE.Raycaster()
    ray.layers.enable(1)
    const ndc = new THREE.Vector2()

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      labelHalf = (Math.min(260, w * 0.24) + 30) / 2
      if (!busy) Object.assign(cam, mode === 'shelf' ? shelfPose() : stackPose())
      wake(400)
    }

    let fadeV = 1
    const setShelfFade = (v) => {
      fadeV = v
      shelfMats.forEach((m) => { m.transparent = v < 0.999; m.opacity = v })
      shadeMats.forEach((m) => { m.userData.base ??= m.opacity; m.opacity = m.userData.base * v })
      shelf.visible = v > 0.01
      ground.visible = v > 0.01
    }

    const setHover = (k) => {
      if (k === hoverK) return
      wake(800)
      if (hoverK < 0) { cur.x = ptr.x; cur.y = ptr.y } // a fresh scroll starts at the cursor
      hoverK = k
      comps.forEach((c) => {
        const on = c.k === k && c.sec.items.length > 0
        gsap.to(c, { lift: on ? 1 : 0, glowV: on ? 1 : 0, duration: 0.5 * (reduce ? 0.02 : 1), ease: 'power3.out' })
      })
      if (k >= 0 && shelves[k].items.length) sfx.hover(k * 2 + 1)
      setUi((u) => ({ ...u, hover: k >= 0 ? k : null }))
      dom.style.cursor = k >= 0 && shelves[k].items.length ? 'pointer' : 'default'
    }
    const setBookPeek = (book, value) => {
      if (!book) return
      wake(600)
      if (reduce) gsap.set(book, { peek: value })
      else gsap.to(book, { peek: value, duration: value ? 0.3 : 0.22, ease: 'power3.out' })
    }

    // The case clears upward first; then the books drop into a full-size stack on the stage.
    // Closing lifts the stack away before the case lowers back into place.
    let activeK = 0
    const pileSpot = (k) => ({ x: CENTERS[k] + CW / 2 - 0.85, y: 0.12, z: 0.45 })
    const stackGroundOpacity = stackGround.material.opacity

    const enter = (k) => {
      const sec = shelves[k]
      if (mode !== 'shelf' || busy || !sec?.items.length) return
      busy = true
      wake(1500)
      mode = 'stack'
      activeK = k
      setLayout('stack')
      viewTarget.x = 0; viewTarget.y = 0
      setHover(-1)
      buildStack(sec)
      setUi((u) => ({ ...u, transitioning: true, hover: null, layout: 'books' }))
      dom.style.cursor = 'default'
      const tl = gsap.timeline({ onComplete: () => {
        busy = false
        setUi((u) => ({ ...u, transitioning: false }))
        setLayout('books') // the hardbound pile (drawn by its own canvas) takes over; this scene sleeps
      } })
      tl.timeScale(speed)
      // Clear the shelf upward first. Only after it leaves the scene do the project books appear.
      tl.to(shelf.position, { y: 8, duration: 0.72, ease: 'power2.in' }, 0)
      tl.add(() => {
        shelf.visible = false
        ground.visible = false
        setShelfFade(0)
        shelf.position.y = 0
        stack.position.set(0, 0, 0)
        stack.scale.setScalar(1)
        stack.visible = false // the section's books are the hardbound pile, in the overlay
        stackGround.visible = false
        setUi((u) => ({ ...u, mode: 'stack', section: k, top: 0, hover: null, swiped: false, transitioning: true }))
        dom.style.cursor = 'grab'
      }, 0.74)
      tl.to(cam, { ...stackPose(), duration: 0.95, ease: 'power3.inOut' }, 0.74)
      sfx.open()
    }

    const back = () => {
      if (mode !== 'stack' || busy) return
      busy = true
      wake(1500)
      mode = 'closing'
      window.clearTimeout(wheelTimer)
      wheelTimer = 0; wheelLock = false; pendingWheel = 0
      setUi((u) => ({ ...u, transitioning: true }))
      const to = pileSpot(activeK)
      const tl = gsap.timeline({
        onComplete: () => {
          clearStack(); stack.visible = false; stackGround.visible = false
          stack.position.set(0, 0, 0); stack.scale.setScalar(1)
          stackGround.material.opacity = stackGroundOpacity
          mode = 'shelf'; dom.style.cursor = 'default'; busy = false
          setUi((u) => ({ ...u, mode: 'shelf', section: null, hover: null, transitioning: false, layout: 'books' }))
        },
      })
      tl.timeScale(speed)
      // Lift the pile out first, then let the bookcase return and catch it on its small book stack.
      order.slice(0, SHOWN).forEach((b, j) => tl.to(b, { lift: 6, duration: 0.34, ease: 'power2.out' }, j * 0.045))
      tl.add(() => {
        stackGround.visible = false
        shelf.position.y = 8
        shelf.visible = true
        ground.visible = true
        setShelfFade(0)
        shelf.visible = true
        ground.visible = true
      }, 0.64)
      const f = { v: 0 }
      tl.to(f, { v: 1, duration: 0.8, ease: 'power1.inOut', onUpdate: () => setShelfFade(f.v) }, 0.64)
      tl.to(stackGround.material, { opacity: 0, duration: 0.5 }, 0)
      tl.to(shelf.position, { y: 0, duration: 0.72, ease: 'power2.out' }, 0.64)
      tl.to(cam, { ...shelfPose(), duration: 0.95, ease: 'power3.inOut' }, 0.64)
      tl.to(stack.position, { x: to.x, y: to.y, z: to.z, duration: 1.15, ease: 'power2.inOut' }, 0.64)
      tl.to(stack.scale, { x: 0.26, y: 0.26, z: 0.26, duration: 1.15, ease: 'power2.inOut' }, 0.64)
      order.slice(0, SHOWN).forEach((b, j) => tl.to(b, { lift: 0, duration: 0.52, ease: 'power2.in' }, 0.64 + j * 0.025))
    }

    // Flip through the stack, one book per call. 'next': the top booklet slides off to one side and
    // goes under the pile while the rest rise a level. 'prev': the bottom one comes in from the
    // side and lands on top while the rest sink a level. `side` is -1 (left) or 1 (right).
    // Kept short (about 0.7 s) so the flip answers the hand instead of trailing behind it.
    const step = (dir, side = dir === 'next' ? -1 : 1) => {
      if (mode !== 'stack' || bentoOn || busy || order.length < 2) return
      busy = true
      wake(1200)
      setBookPeek(hoverBook, 0)
      hoverBook = null
      const n = order.length
      const tl = gsap.timeline({ onComplete: () => {
        busy = false
        setUi((u) => ({ ...u, top: books.indexOf(order[0]), swiped: true }))
        drainWheel()
      } })
      tl.timeScale(speed)
      if (dir === 'next') {
        const t = order[0]
        order.push(order.shift())
        tl.to(t, { off: side * 5, lift: 0.5, rot: -side * 0.2, duration: 0.24, ease: 'power2.out' }, 0)
        tl.to(t, { slot: n - 1, lift: 0.05, duration: 0.3, ease: 'power2.inOut' }, 0.14)
        tl.to(t, { off: 0, rot: 0, duration: 0.3, ease: 'power3.out' }, 0.36)
        tl.to(t, { lift: 0.09, duration: 0.06, ease: 'power1.out' }, 0.62)
        tl.to(t, { lift: 0, duration: 0.1, ease: 'power2.inOut' }, 0.68)
        order.slice(0, n - 1).forEach((bk, j) => tl.to(bk, { slot: j, duration: 0.4, ease: 'power2.inOut' }, 0.08))
      } else {
        const t = order[n - 1]
        order.unshift(order.pop())
        gsap.set(t, { slot: -0.95, off: -side * 5, lift: 0.42, rot: -side * 0.18 })
        tl.to(t, { slot: 0, off: 0, lift: 0.05, rot: 0, duration: 0.4, ease: 'power3.out' }, 0.03)
        tl.to(t, { lift: 0.09, duration: 0.06, ease: 'power1.out' }, 0.43)
        tl.to(t, { lift: 0, duration: 0.1, ease: 'power2.inOut' }, 0.49)
        order.slice(1).forEach((bk, j) => tl.to(bk, { slot: j + 1, duration: 0.4, ease: 'power2.inOut' }, 0.03))
      }
      ensureCovers()
      sfx.tick()
    }

    // A scroll that landed during a flip is remembered (just one) and played when it ends.
    function drainWheel() {
      if (mode !== 'stack' || bentoOn || busy || !pendingWheel) return
      const dir = pendingWheel
      pendingWheel = 0
      step(dir > 0 ? 'next' : 'prev', dir > 0 ? -1 : 1)
    }

    // One scroll gesture moves exactly one book. A mouse wheel notch, or a whole trackpad swipe with
    // its coasting tail, counts once; the gesture ends when the wheel has been quiet for a moment.
    // A clearly stronger push while coasting is taken as a new gesture.
    const onWheel = (e) => {
      if (mode !== 'stack' || bentoOn || order.length < 2 || e.ctrlKey) return
      e.preventDefault()
      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX
      const mag = Math.abs(raw)
      const now = performance.now()
      window.clearTimeout(wheelTimer)
      wheelTimer = window.setTimeout(() => { wheelLock = false; lastMag = 0 }, 130)
      const fresh = wheelLock && mag >= 40 && mag > lastMag * 1.7 && now - lastStepAt > 260
      lastMag = mag
      if (mag < 3 || (wheelLock && !fresh)) return
      wheelLock = true
      lastStepAt = now
      const dir = raw > 0 ? 1 : -1
      if (busy) { pendingWheel = dir; return }
      step(dir > 0 ? 'next' : 'prev', dir > 0 ? -1 : 1)
    }

    // pointer: hover a shelf section; click it; in the stack, drag to flip, click the top to open
    let drag = null
    const toNdc = (e) => {
      const r = dom.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    }
    const onMove = (e) => {
      wake(700)
      if (mode === 'shelf' && !busy) {
        const box = dom.getBoundingClientRect()
        ptr.x = e.clientX - box.left; ptr.y = e.clientY - box.top
        toNdc(e)
        // the camera drifts a little with the pointer, so the books and boards shift against each other
        viewTarget.x = ndc.x
        viewTarget.y = ndc.y
        ray.setFromCamera(ndc, camera)
        const hit = ray.intersectObjects(hits, false)[0]
        setHover(hit ? hit.object.userData.k : -1)
      } else if (mode === 'stack' && drag) {
        const dx = e.clientX - drag.x
        drag.dx = dx
        drag.moved = Math.max(drag.moved, Math.abs(dx))
        const top = order[0]
        if (top && !busy) {
          const unit = host.clientWidth / 9
          top.off = dx / unit
          top.lift = Math.min(Math.abs(dx) / 260, 1) * 0.5
          top.rot = -(dx / unit) * 0.05
        }
      } else if (mode === 'stack' && !busy) {
        viewTarget.x = 0; viewTarget.y = 0
        toNdc(e)
        ray.setFromCamera(ndc, camera)
        const top = order[0]
        const hit = top && ray.intersectObject(top.mesh, false)[0]
        if (hoverBook !== (hit ? top : null)) {
          setBookPeek(hoverBook, 0)
          hoverBook = hit ? top : null
          if (hoverBook) setBookPeek(hoverBook, 0.11)
        }
        dom.style.cursor = hit ? 'pointer' : 'grab'
      }
    }
    const onDown = (e) => {
      wake(700)
      if (mode === 'shelf') {
        toNdc(e)
        ray.setFromCamera(ndc, camera)
        const hit = ray.intersectObjects(hits, false)[0]
        if (hit) { sfx.click(); enter(hit.object.userData.k) }
      } else if (mode === 'stack' && !busy) {
        drag = { x: e.clientX, t: performance.now(), dx: 0, moved: 0 }
        dom.setPointerCapture?.(e.pointerId)
        dom.style.cursor = 'grabbing'
      }
    }
    const onUp = () => {
      if (!drag) return
      wake(900)
      const d = drag
      drag = null
      dom.style.cursor = 'grab'
      const top = order[0]
      const v = Math.abs(d.dx) / Math.max(performance.now() - d.t, 1)
      if (d.moved < 6) { // a tap: open the project
        if (top) onOpenRef.current?.(top.p)
      } else if (Math.abs(d.dx) > 70 || v > 0.6) {
        // the book is already out by dx; hand over to the flip from where it is
        const side = Math.sign(d.dx)
        // dragged left: the top booklet carries on off to the left. Dragged right: it settles
        // back and the bottom one comes round to the top instead.
        if (side > 0 && top) gsap.to(top, { off: 0, lift: 0, rot: 0, duration: 0.35, ease: 'power3.out' })
        step(side < 0 ? 'next' : 'prev', side)
      } else if (top) {
        gsap.to(top, { off: 0, lift: 0, rot: 0, duration: 0.4, ease: 'power3.out' })
      }
    }
    const onLeave = () => {
      viewTarget.x = 0; viewTarget.y = 0
      if (mode === 'shelf') setHover(-1)
      setBookPeek(hoverBook, 0)
      hoverBook = null
    }
    dom.addEventListener('pointermove', onMove)
    dom.addEventListener('pointerdown', onDown)
    dom.addEventListener('pointerup', onUp)
    dom.addEventListener('pointercancel', onUp)
    dom.addEventListener('pointerleave', onLeave)
    wheelSurface.addEventListener('wheel', onWheel, { passive: false })

    // Stack <-> bento. In bento the canvas fades out and stops drawing entirely.
    const setLayout = (v) => {
      if (v === 'bento' || v === 'books') {
        bentoOn = true
        drag = null
        setBookPeek(hoverBook, 0)
        hoverBook = null
        dom.style.transition = 'opacity 0.35s ease'
        dom.style.opacity = '0'
        dom.style.pointerEvents = 'none'
        wake(450)
        window.setTimeout(() => { if (bentoOn) paused = true }, 420)
      } else {
        bentoOn = false
        paused = false
        dom.style.transition = 'opacity 0.35s ease'
        dom.style.opacity = '1'
        dom.style.pointerEvents = 'auto'
        wake(600)
      }
    }

    engine.current = { enter, back, step, setLayout, openTop: () => order[0] && onOpenRef.current?.(order[0].p) }

    // ============================== loop ==============================
    function frame() {
      raf = 0
      if (!visible || disposed || paused) { lastT = 0; return }
      const now = performance.now()
      if (busy) awakeUntil = Math.max(awakeUntil, now + 250) // a transition: keep going until it has settled
      // If frames are taking far too long, trade resolution for smoothness (once, never back up).
      if (lastT && now - lastT < 60) {
        frameAvg = frameAvg * 0.92 + (now - lastT) * 0.08
        if (frameAvg > 30 && pixelRatio > 1) {
          pixelRatio = 1
          renderer.setPixelRatio(1)
          renderer.setSize(host.clientWidth, host.clientHeight, false)
          frameAvg = 16
        }
      }
      lastT = now
      view.x += (viewTarget.x - view.x) * 0.035
      view.y += (viewTarget.y - view.y) * 0.035
      const shelfView = mode === 'shelf'
      camera.position.set(cam.px + (shelfView ? view.x * 1.5 : 0), cam.py + (shelfView ? 0.8 + view.y * 0.4 : 0), cam.pz)
      camera.lookAt(cam.tx, cam.ty, cam.tz)
      comps.forEach((c) => {
        c.g.position.z = c.lift * 0.32
        c.g.position.y = c.lift * 0.04
        c.glow.material.opacity = c.glowV * 0.5 * fadeV
        c.glow.visible = c.glowV > 0.004 // a fully clear plane costs a draw for nothing
      })
      if (mode === 'stack' || mode === 'closing') books.forEach(place)
      // the label scroll follows the cursor: a little above it, easing after it, and kept on stage.
      // Only the hovered one moves, and its width is known, so nothing is measured per frame.
      cur.x += (ptr.x - cur.x) * 0.2
      cur.y += (ptr.y - cur.y) * 0.2
      const el = hoverK >= 0 ? labelRefs.current[hoverK] : null
      if (el) {
        const x = clamp(cur.x, labelHalf + 8, host.clientWidth - labelHalf - 8)
        el.style.transform = `translate(${x}px, ${cur.y}px) translate(-50%, calc(-100% - 30px))`
      }
      renderer.render(scene, camera)
      const following = el && (Math.abs(ptr.x - cur.x) > 0.4 || Math.abs(ptr.y - cur.y) > 0.4)
      if (now < awakeUntil || drag || following) raf = requestAnimationFrame(frame)
      else lastT = 0
    }

    const ro = new ResizeObserver(resize)
    ro.observe(host)
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) wake(600) }, { rootMargin: '120px' })
    io.observe(host)
    resize()
    setShelfFade(1)
    wake(1500)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect(); io.disconnect()
      dom.removeEventListener('pointermove', onMove)
      dom.removeEventListener('pointerdown', onDown)
      dom.removeEventListener('pointerup', onUp)
      dom.removeEventListener('pointercancel', onUp)
      dom.removeEventListener('pointerleave', onLeave)
      wheelSurface.removeEventListener('wheel', onWheel)
      window.clearTimeout(wheelTimer)
      gsap.killTweensOf(cam)
      gsap.killTweensOf(comps)
      gsap.killTweensOf(books)
      clearStack()
      disposables.forEach((d) => d.dispose?.())
      shelfMats.forEach((m) => m.dispose?.())
      renderer.dispose()
      dom.remove()
      engine.current = null
    }
  }, [shelves])

  const e = engine
  const sec = ui.section != null ? shelves[ui.section] : null
  const current = sec?.items[ui.top]

  const pick = (v) => {
    if (v === ui.layout) return
    sfx.click()
    setUi((u) => ({ ...u, layout: v }))
    e.current?.setLayout(v)
  }
  // From the bento view, bring the 3D stack back first so the books can go back onto the shelf.
  const goBack = () => {
    if (ui.layout === 'bento' || ui.layout === 'books') {
      setUi((u) => ({ ...u, layout: 'books' }))
      e.current?.setLayout('stack')
      window.setTimeout(() => e.current?.back(), 380)
    } else e.current?.back()
  }

  if (ui.failed) {
    return <p style={{ fontFamily: SANS, color: SOFT }}>The 3D shelf needs WebGL, which this browser has turned off.</p>
  }

  return (
    <div className="relative select-none" style={{ height: '100svh', minHeight: 640 }} tabIndex={0} aria-label="Project shelf"
      onKeyDown={(ev) => {
        if (ui.mode !== 'stack' || ui.transitioning) return
        if (ev.key === 'Escape') { goBack(); return }
        if (ui.layout !== 'stack') return
        if (ev.key === 'ArrowLeft') { ev.preventDefault(); e.current?.step('prev', 1) }
        if (ev.key === 'ArrowRight') { ev.preventDefault(); e.current?.step('next', -1) }
      }}>
      <style>{`
        @keyframes bk-swipe { 0% { transform: translateX(-26px); opacity: 0 } 18% { opacity: 1 } 82% { opacity: 1 } 100% { transform: translateX(26px); opacity: 0 } }
        @keyframes bk-books-in { from { opacity: 0; transform: translateY(40px) scale(0.97) } to { opacity: 1; transform: none } }
        @keyframes bk-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-7px) } }
        /* buttons, after shadcn/ui: soft border, small radius, subtle shadow, visible focus ring */
        .bk-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 38px; padding: 0 18px; border-radius: 9999px; border: 1px solid rgba(31,29,26,0.16); background: rgba(252,251,247,0.94); color: ${INK}; font-family: ${SANS}; font-size: 14px; font-weight: 500; cursor: pointer; white-space: nowrap; box-shadow: 0 1px 2px rgba(31,29,26,0.08); transition: background-color .15s, border-color .15s, transform .15s }
        .bk-btn:hover { background: #fff; border-color: rgba(31,29,26,0.28) }
        .bk-btn:active { transform: scale(0.97) }
        .bk-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px ${PAPER}, 0 0 0 4px rgba(31,29,26,0.6) }
        .bk-btn svg { flex: none }
        .bk-icon { width: 40px; height: 40px; padding: 0 }
        /* segmented toggle: a capsule with round buttons */
        .bk-seg { display: inline-flex; gap: 2px; padding: 3px; border-radius: 9999px; background: rgba(233,230,221,0.94); border: 1px solid rgba(31,29,26,0.08) }
        .bk-seg button { display: grid; place-items: center; width: 36px; height: 30px; border-radius: 9999px; color: ${SOFT}; cursor: pointer; transition: background-color .15s, color .15s, box-shadow .15s }
        .bk-seg button:hover { color: ${INK} }
        .bk-seg button[aria-pressed='true'] { background: #fcfbf7; color: ${INK}; box-shadow: 0 1px 2px rgba(31,29,26,0.14), 0 0 0 1px rgba(31,29,26,0.05) }
        .bk-seg button:focus-visible { outline: none; box-shadow: 0 0 0 2px ${PAPER}, 0 0 0 4px rgba(31,29,26,0.6) }
        /* previous / next only appear when the cursor is near them (always shown on touch screens) */
        .bk-edge .bk-fade { opacity: 0; pointer-events: none }
        .bk-edge-l .bk-fade { transform: translateX(-8px) }
        .bk-edge-r .bk-fade { transform: translateX(8px) }
        .bk-edge:hover .bk-fade, .bk-edge:focus-within .bk-fade { opacity: 1; transform: none; pointer-events: auto }
        @media (hover: none) { .bk-edge .bk-fade { opacity: 1; transform: none; pointer-events: auto } }
        @media (prefers-reduced-motion: reduce) { .bk-motion { animation: none !important } }
      `}</style>
      <div ref={mount} className="absolute inset-0" />

      {/* shelf: a label scroll for each section. It only unrolls while that section is hovered, and
          follows the cursor, floating just above it. The outer box is placed every frame by the
          3D loop; the inner one bobs and unrolls. */}
      {shelves.map((s, k) => {
        const on = ui.mode === 'shelf' && !ui.transitioning && ui.hover === k
        return (
          <div key={s.id} ref={(el) => { labelRefs.current[k] = el }} className="pointer-events-none absolute left-0 top-0" aria-hidden={!on}>
            <div style={{ opacity: on ? 1 : 0, transition: 'opacity 0.35s ease', animation: on ? 'bk-float 3.2s ease-in-out infinite' : 'none' }}>
              <div style={{ display: 'flex', alignItems: 'stretch', filter: 'drop-shadow(0 14px 14px rgba(60,40,20,0.35))', transform: `scale(${on ? 1 : 0.85})`, transition: 'transform 0.5s cubic-bezier(.2,.9,.3,1.2)' }}>
                <span style={scrollRod} />
                <div style={{ maxWidth: on ? 'min(260px, 24vw)' : 0, overflow: 'hidden', transition: 'max-width 0.6s cubic-bezier(.3,.8,.2,1)', background: 'linear-gradient(180deg, #e9d6a8 0%, #f6ecd0 14%, #f6ecd0 86%, #e1cb97 100%)', borderTop: '1px solid rgba(120,84,40,0.35)', borderBottom: '1px solid rgba(120,84,40,0.35)' }}>
                  <div style={{ width: 'min(260px, 24vw)', padding: '16px 18px 15px', textAlign: 'center', fontFamily: SANS }}>
                    {/* the nameplate above already says what the shelf is, so the scroll only describes it and invites a click */}
                    <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 'clamp(14px, 1.3vw, 17px)', color: '#4a3820', lineHeight: 1.35 }}>{s.items.length ? s.blurb : 'Nothing here yet'}</p>
                    {s.items.length > 0 && (
                      <p className="mt-2.5 inline-flex items-center justify-center gap-1.5" style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#7b4e1f', borderTop: '1px solid rgba(123,91,52,0.35)', paddingTop: 8 }}>
                        Click to view
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
                      </p>
                    )}
                  </div>
                </div>
                <span style={scrollRod} />
              </div>
            </div>
          </div>
        )
      })}
      {ui.mode === 'shelf' && !ui.transitioning && (
        <p className="pointer-events-none absolute bottom-3 left-0 right-0 text-center" style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: SOFT }}>
          Move to browse · Select a shelf to open
        </p>
      )}

      {/* the section's projects as a pile of hardbound books (its own canvas, over this sleeping one) */}
      {ui.mode === 'stack' && !ui.transitioning && sec && ui.layout === 'books' && (
        <div className="bk-motion absolute inset-0 overflow-hidden" style={{ padding: '52px clamp(16px, 3vw, 40px) 16px', animation: 'bk-books-in 0.8s cubic-bezier(.2,.8,.2,1) both' }}>
          <div className="mx-auto h-full w-full max-w-[1500px]">
            <ProjectBook key={sec.id} items={sec.items} onOpen={(pr) => { sfx.click(); onOpen?.(pr) }} />
          </div>
        </div>
      )}
      {ui.mode === 'stack' && !ui.transitioning && sec && ui.layout === 'bento' && (
        <Bento key={sec.id} items={sec.items} onOpen={(pr) => { sfx.click(); onOpen?.(pr) }} />
      )}

      {/* stack: back, section name, arrows, caption, swipe guide */}
      {ui.mode === 'stack' && !ui.transitioning && sec && (
        <>
          <button type="button" onClick={goBack} className="bk-btn" style={{ position: 'absolute', left: 'clamp(16px, 3vw, 40px)', top: -8 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>
            Go back to library
          </button>
          <div role="group" aria-label="View" className="bk-seg absolute" style={{ left: '50%', top: -8, transform: 'translateX(-50%)' }}>
            {[
              ['books', 'Hardbound books', <><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" /><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" /><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" /></>],
              ['bento', 'Bento grid', <><rect width="7" height="9" x="3" y="3" rx="1" /><rect width="7" height="5" x="14" y="3" rx="1" /><rect width="7" height="9" x="14" y="12" rx="1" /><rect width="7" height="5" x="3" y="16" rx="1" /></>],
            ].map(([v, label, icon]) => (
              <button key={v} type="button" aria-pressed={ui.layout === v} aria-label={label} title={label} onClick={() => pick(v)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
              </button>
            ))}
          </div>
          <p className="pointer-events-none absolute text-right" style={{ right: 'clamp(16px, 3vw, 40px)', top: 0, fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: SOFT }}>{sec.title}</p>
          {ui.layout === 'stack' && sec.items.length > 1 && (
            <>
              <div className="bk-edge bk-edge-l absolute flex items-center" style={{ left: 0, top: '26%', height: '48%', width: 'clamp(120px, 15vw, 200px)', paddingLeft: 'clamp(16px, 3vw, 40px)' }}>
                <button type="button" aria-label="Previous project" onClick={() => e.current?.step('prev', 1)} className="bk-btn bk-icon bk-fade">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                </button>
              </div>
              <div className="bk-edge bk-edge-r absolute flex items-center justify-end" style={{ right: 0, top: '26%', height: '48%', width: 'clamp(120px, 15vw, 200px)', paddingRight: 'clamp(16px, 3vw, 40px)' }}>
                <button type="button" aria-label="Next project" onClick={() => e.current?.step('next', -1)} className="bk-btn bk-icon bk-fade">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                </button>
              </div>
            </>
          )}
          {ui.layout === 'stack' && (
          <div className="absolute bottom-6 left-0 right-0 flex flex-col items-center gap-4 text-center" style={{ fontFamily: SANS }} aria-live="polite">
            {current && (
              <div>
                <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', color: SOFT }}>{String(ui.top + 1).padStart(2, '0')} / {String(sec.items.length).padStart(2, '0')}{current.tags?.length ? ` · ${current.tags.slice(0, 2).join(' · ').toUpperCase()}` : ''}</p>
                <p className="mt-1" style={{ fontSize: 'clamp(20px, 2.4vw, 30px)', fontWeight: 600, letterSpacing: '-0.02em', color: INK }}>{current.title}</p>
                <button type="button" onClick={() => e.current?.openTop()} className="bk-btn mt-3">
                  Open project
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 7h10v10" /><path d="M7 17 17 7" /></svg>
                </button>
                <p className="mt-1" style={{ fontSize: 12, color: SOFT }}>Hover the cover to lift it · Click to view</p>
              </div>
            )}
            {sec.items.length > 1 && (
              <div className="flex items-center gap-3 rounded-full px-5 py-2" style={{ background: 'rgba(248,246,240,0.9)', border: '1px solid rgba(31,29,26,0.25)', opacity: ui.swiped ? 0.65 : 1, transition: 'opacity 0.6s' }}>
                <span aria-hidden="true" style={{ color: SOFT }}>‹</span>
                <span aria-hidden="true" className="relative inline-block h-5 w-16">
                  <i className="bk-motion" style={{ position: 'absolute', left: '50%', top: 2, marginLeft: -8, width: 16, height: 16, borderRadius: 8, background: INK, animation: 'bk-swipe 1.9s ease-in-out infinite' }} />
                </span>
                <span aria-hidden="true" style={{ color: SOFT }}>›</span>
                <span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: INK }}>Scroll, swipe, drag, or use arrow keys</span>
              </div>
            )}
          </div>
          )}
        </>
      )}
    </div>
  )
}
