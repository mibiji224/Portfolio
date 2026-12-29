import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { SANS, MONO } from '../lib/fonts'

/*
 * The projects, as a pile of hardbound books. Each project is a book: its title and the author's
 * name are gilded on the spine, and the cover carries a gilt emblem for the kind of work. Hover a
 * spine (or tap it) and that book slides out of the pile, turns to face you and opens. Its pages
 * turn to a plate on the left, the project's own screenshot with the stack it was built with, and
 * the opening lines on the right, which are the project's description. Click the open book for the
 * whole story. Drag to turn the pile.
 *
 * Plain three.js. Everything on the books is drawn on canvases from the project data.
 */
const SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif'
const INK = '#2b1d16'
const PAPER = '#f6ecd4'
const LEATHERS = ['#7d3d42', '#315a61', '#ad7541', '#3e4d69', '#65734d', '#685174', '#8a4a2d', '#2f5d49']
const THICK = [0.56, 0.4, 0.48, 0.34, 0.46, 0.36, 0.5, 0.42]
const SIZE = [1.05, 1, 1.01, 0.95, 0.98, 0.92, 1.0, 0.97]
const START_OPEN = 0
const MAX_BOOKS = 8
export const PAD_X = 90
export const PAD_Y = 130
export const STAGE_H = 'clamp(460px, calc(100svh - 240px), 780px)'
const BANDS = [0.14, 0.3, 0.7, 0.86]

// ---- gilt emblems, drawn around 0,0 in a 100-unit box ---------------------------------------
const P = (g, d, fill) => { const p = new Path2D(d); fill ? g.fill(p) : g.stroke(p) }
const MARKS = {
  code: (g) => { P(g, 'M-16-30L-48 0L-16 30'); P(g, 'M16-30L48 0L16 30'); P(g, 'M10-44L-10 44') },
  nib: (g) => { P(g, 'M0-48L24 8L0 46L-24 8Z', 1); g.save(); g.globalCompositeOperation = 'destination-out'; P(g, 'M0 4V30'); g.restore(); g.beginPath(); g.arc(0, 2, 5, 0, 7); g.stroke() },
  leaf: (g) => { P(g, 'M0 48C-42 22-32-30 0-48C32-30 42 22 0 48Z', 1); g.save(); g.strokeStyle = '#00000055'; P(g, 'M0 48V-30'); g.restore() },
  spark: (g) => P(g, 'M0-50L11-11L50 0L11 11L0 50L-11 11L-50 0L-11-11Z', 1),
  phone: (g) => { g.beginPath(); g.roundRect(-24, -46, 48, 92, 9); g.stroke(); g.beginPath(); g.arc(0, 33, 4, 0, 7); g.fill(); P(g, 'M-8-34H8') },
}
const pickMark = (p) => {
  if (p.tags?.includes('AI automation')) return 'spark'
  if (p.tags?.includes('Mobile app development')) return 'phone'
  if (p.category === 'graphics') return 'nib'
  if (p.category !== 'development') return 'leaf'
  return 'code'
}
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n); return `${c.slice(0, c.lastIndexOf(' '))}…` }

// ---- canvas helpers -------------------------------------------------------------------------
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

function page(left, draw) {
  const [c, g] = mk(930, 1348)
  g.scale(1.5, 1.5); rect(g, PAPER, 0, 0, 620, 899)
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(150,110,60,${rnd() * 0.07})`; g.fillRect(rnd() * 620, rnd() * 899, 1 + rnd() * 5, 1.5) }
  draw(g); g.setTransform(1.5, 0, 0, 1.5, 0, 0)
  const q = g.createLinearGradient(left ? 620 : 0, 0, left ? 500 : 120, 0)
  q.addColorStop(0, 'rgba(70,40,15,.5)'); q.addColorStop(0.3, 'rgba(90,55,25,.17)'); q.addColorStop(1, 'rgba(90,55,25,0)')
  g.fillStyle = q; g.fillRect(0, 0, 620, 899)
  return c
}
// the left page: the project's own screenshot as a plate, with the stack it was built with
const plate = (b, img) => page(true, (g) => {
  // the picture is shown whole, at its own proportions (a wide screenshot is not cropped)
  const ph = img ? Math.round(Math.min(380, Math.max(220, (480 * img.height) / img.width))) : 300
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(58, 72, 504, 664)
  if (img) g.drawImage(img, 70, 84, 480, ph)
  else {
    g.save(); g.beginPath(); g.rect(70, 84, 480, ph); g.clip()
    rect(g, b.color, 70, 84, 480, ph); g.translate(310, 84 + ph / 2); g.scale(2.2, 2.2); g.fillStyle = g.strokeStyle = '#e7c889'; g.lineWidth = 4; MARKS[b.mark](g); g.restore()
  }
  g.lineWidth = 1; g.strokeRect(70, 84, 480, ph)
  const y0 = 84 + ph + 46
  g.textAlign = 'left'; g.fillStyle = INK; g.font = `700 15px ${SERIF}`; g.fillText('BUILT WITH', 84, y0)
  g.lineWidth = 1.5; g.beginPath(); g.moveTo(84, y0 + 14); g.lineTo(536, y0 + 14); g.stroke()
  g.font = `italic 24px ${SERIF}`
  const rows = Math.max(1, Math.floor((716 - (y0 + 40)) / 36)), cols = 2
  b.stack.slice(0, rows * cols).forEach((t, i) => {
    const x = 84 + (i % cols) * 232, y = y0 + 52 + Math.floor(i / cols) * 36
    g.fillStyle = b.color; g.beginPath(); g.arc(x + 4, y - 8, 4, 0, 7); g.fill(); g.fillStyle = INK; g.fillText(t, x + 20, y, 200)
  })
  g.textAlign = 'center'; g.font = `italic 22px ${SERIF}`; g.fillText(b.title, 310, 790)
})
// the right page: running head, emblem, a heading, then the description set with a drop cap
const opening = (b) => page(false, (g) => {
  g.fillStyle = INK; g.textAlign = 'center'; g.font = `italic 21px ${SERIF}`; g.fillText(b.title, 320, 78)
  g.lineWidth = 1.5; g.strokeStyle = INK; g.beginPath(); g.moveTo(80, 96); g.lineTo(560, 96); g.stroke()
  g.save(); g.translate(320, 178); g.scale(0.9, 0.9); g.fillStyle = g.strokeStyle = b.color; g.lineWidth = 5; MARKS[b.mark](g); g.restore()
  g.fillStyle = INK; g.font = `30px ${SERIF}`; g.fillText(b.head, 320, 278, 480)
  const x0 = 80, W = 480, size = 29, lh = 42, y0 = 345
  g.textAlign = 'left'; g.fillStyle = b.color; g.fillRect(x0, y0 - 27, 86, 86)
  g.fillStyle = PAPER; g.font = `700 74px ${SERIF}`; g.textAlign = 'center'; g.fillText(b.text[0].toUpperCase(), x0 + 43, y0 + 42)
  g.textAlign = 'left'; g.fillStyle = INK; g.font = `${size}px ${SERIF}`
  const words = b.text.slice(1).trimStart().split(' ')
  let line = [], n = 0
  const put = (last) => {
    const x = x0 + (n < 2 ? 98 : 0), w = W - (n < 2 ? 98 : 0)
    const tw = line.reduce((a, s) => a + g.measureText(s).width, 0), sp = last ? 7 : (w - tw) / Math.max(1, line.length - 1)
    let X = x; line.forEach((s) => { g.fillText(s, X, y0 + n * lh); X += g.measureText(s).width + sp }); n++; line = []
  }
  words.forEach((w) => { if (line.length && g.measureText([...line, w].join(' ')).width > W - (n < 2 ? 98 : 0)) put(); line.push(w) })
  put(true)
  g.textAlign = 'center'
  if (y0 + n * lh < 740) { g.save(); g.translate(320, y0 + n * lh + 44); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 2; P(g, 'M-90 0H-18M18 0H90'); P(g, 'M0-10L10 0L0 10L-10 0Z', 1); g.restore() }
  g.font = `20px ${SERIF}`; g.fillText('1', 320, 850)
})
const filler = (left) => page(left, (g) => {
  g.fillStyle = 'rgba(43,29,22,.5)'
  for (let y = 100; y < 800; y += 26) { let x = 76; const end = y % 182 === 48 ? 330 : 548; while (x < end) { const w = 9 + rnd() * 38; g.fillRect(x, y, Math.min(w, end - x + 10), 6); x += w + 7 } }
})

// Binding art is drawn twice: once in colour, once as a surface map (R height, G roughness, B metal).
function binding(w, h, color, draw) {
  const [a, g] = mk(w, h), [m, k] = mk(w, h)
  rect(g, color, 0, 0, w, h); rect(k, 'rgb(140,150,0)', 0, 0, w, h)
  for (let i = 0; i < (w * h) / 160; i++) {
    const x = rnd() * w, y = rnd() * h, r = 1 + rnd() * 3, d = rnd() < 0.5
    g.fillStyle = d ? 'rgba(0,0,0,.07)' : 'rgba(255,240,210,.045)'; g.beginPath(); g.arc(x, y, r * 1.6, 0, 7); g.fill()
    k.fillStyle = d ? 'rgba(90,170,0,.5)' : 'rgba(185,130,0,.5)'; k.beginPath(); k.arc(x, y, r, 0, 7); k.fill()
  }
  const e = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.68)
  e.addColorStop(0, 'rgba(255,235,200,.09)'); e.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = e; g.fillRect(0, 0, w, h)
  for (const [c, s] of [[g, '#ffd777'], [k, 'rgb(60,95,200)']]) { c.fillStyle = c.strokeStyle = s; c.lineCap = c.lineJoin = 'round'; draw(c) }
  return [a, m]
}
const cover = (b) => binding(720, 1040, b.color, (g) => {
  g.save(); g.translate(20, 0); g.lineWidth = 7; g.strokeRect(52, 44, 606, 952); g.lineWidth = 2.5; g.strokeRect(70, 62, 570, 916); g.strokeRect(118, 110, 474, 820)
  for (const [x, y, r] of [[94, 86, 0], [616, 86, 1], [616, 954, 2], [94, 954, 3]]) {
    g.save(); g.translate(x, y); g.rotate((r * Math.PI) / 2); g.lineWidth = 4
    P(g, 'M24 24C40 110 100 60 74 40S36 90 120 130M24 24C110 40 60 100 40 74S90 36 130 120'); P(g, 'M120 130L146 146L130 120Z', 1); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.restore()
  }
  g.save(); g.translate(355, 560); g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 138, 166, 0, 0, 7); g.stroke()
  for (let i = 0; i < 40; i++) { const a = (i * Math.PI) / 20; g.beginPath(); g.arc(Math.cos(a) * 154, Math.sin(a) * 182, 4, 0, 7); g.fill() }
  g.scale(2.1, 2.1); g.lineWidth = 4.5; MARKS[b.mark](g); g.restore()
  g.textAlign = 'center'; g.font = `700 50px ${SERIF}`
  const w = b.title.split(' '), half = b.title.length > 15 ? Math.ceil(w.length / 2) : w.length
  g.fillText(w.slice(0, half).join(' '), 355, 262, 400); if (half < w.length) g.fillText(w.slice(half).join(' '), 355, 322, 400)
  g.font = `italic 38px ${SERIF}`; g.fillText(b.author, 355, 836); g.restore()
})
const spine = (b, h) => {
  const w = 1536, H = Math.round((w * h) / 3.6)
  return binding(w, H, b.color, (g) => {
    const X = (u) => u * w, m = H * 0.17
    for (const u of BANDS) { g.lineWidth = 4; for (const d of [-0.0165, 0.0165]) { g.beginPath(); g.moveTo(X(u + d), 0); g.lineTo(X(u + d), H); g.stroke() } }
    for (const u of [0.018, 0.03, 0.97, 0.982]) { g.lineWidth = u === 0.018 || u === 0.982 ? 7 : 3; g.beginPath(); g.moveTo(X(u), 0); g.lineTo(X(u), H); g.stroke() }
    g.lineWidth = 3; g.strokeRect(X(0.326), m, X(0.348), H - 2 * m); g.textAlign = 'center'; g.textBaseline = 'middle'
    const fs = Math.min(H * 0.44, 72); g.font = `700 ${fs}px ${SERIF}`; g.fillText(b.title, w / 2, H / 2 + fs * 0.06, X(0.32))
    g.font = `italic ${Math.min(fs * 0.82, 52)}px ${SERIF}`; g.fillText(b.author, X(0.78), H / 2 + 2, X(0.12))
    for (const u of [0.22, 0.085, 0.915]) {
      g.save(); g.translate(X(u), H / 2); const s = (H / 100) * (u === 0.22 ? 0.62 : 0.4); g.scale(s, s); g.lineWidth = 6
      u === 0.22 ? MARKS[b.mark](g) : P(g, 'M0-50L16-16L50 0L16 16L0 50L-16 16L-50 0L-16-16Z', 1); g.restore()
    }
  })
}

// ---- the scene --------------------------------------------------------------------------------
function makeStack(host, canvas, books, onOpen, onBook) {
  let gl
  try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }) } catch { return null }
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap
  const N = books.length, rad = Math.PI / 180
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 90)
  seed = 7

  // a painted room for the gilt to reflect
  const [ec, eg] = mk(512, 256)
  const eq = eg.createLinearGradient(0, 0, 0, 256); eq.addColorStop(0, '#fff3d6'); eq.addColorStop(0.45, '#a98a5c'); eq.addColorStop(0.55, '#5a3f28'); eq.addColorStop(1, '#2a1c14'); eg.fillStyle = eq; eg.fillRect(0, 0, 512, 256)
  for (const [x, y, w, h] of [[30, 50, 70, 80], [170, 30, 90, 60], [330, 60, 50, 80], [430, 40, 60, 90]]) rect(eg, '#fffdf4', x, y, w, h)
  const env = new THREE.CanvasTexture(ec); env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace; scene.environment = env
  scene.add(new THREE.HemisphereLight('#fff6e6', '#6b5a44', 0.3))
  const sun = new THREE.DirectionalLight('#fff0d6', 2); sun.position.set(-5, 11, 10); sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -6, near: 1, far: 32 }); scene.add(sun)

  const tex = (c, data) => { const t = new THREE.CanvasTexture(c); if (!data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
  const bound = ([a, m]) => new THREE.MeshStandardMaterial({ map: tex(a), roughnessMap: tex(m, 1), roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 0.9 })
  const skin = (pair) => { const m = bound(pair); m.metalnessMap = m.bumpMap = m.roughnessMap; m.bumpScale = 1.1; return m }
  const mesh = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m }
  const paper = (c) => new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.95, envMapIntensity: 0.35 })
  const backOf = (c) => { const t = tex(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.BackSide, envMapIntensity: 0.35 }) }

  // page edges and wood
  const lines = (v) => { const [c, g] = mk(64, 64); for (let i = 0; i < 64; i++) { const s = (205 + rnd() * 42) | 0; g.fillStyle = `rgb(${s},${s - 14},${s - 48})`; v ? g.fillRect(i, 0, 1, 64) : g.fillRect(0, i, 64, 1) } return new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.9, envMapIntensity: 0.4 }) }
  const foreEdge = lines(true), gilt = new THREE.MeshStandardMaterial({ color: '#eabf60', metalness: 1, roughness: 0.36 }), silk = new THREE.MeshStandardMaterial({ color: '#c22537', roughness: 0.5, side: THREE.DoubleSide })
  const [wc, wg] = mk(1024, 512); rect(wg, '#5b3420', 0, 0, 1024, 512)
  for (let i = 0; i < 240; i++) { wg.strokeStyle = `rgba(${i % 3 ? '30,14,6' : '190,120,70'},${0.05 + rnd() * 0.16})`; wg.lineWidth = 0.6 + rnd() * 3; const y = rnd() * 512, a = 3 + rnd() * 9; wg.beginPath(); for (let x = 0; x <= 1024; x += 32) wg.lineTo(x, y + Math.sin(x / 170 + y / 60) * a); wg.stroke() }

  const world = new THREE.Group(); scene.add(world)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#2b2216', opacity: 0.3 }))
  floor.position.y = -0.3; floor.receiveShadow = true; scene.add(floor)
  const wood = new THREE.MeshStandardMaterial({ map: tex(wc), roughness: 0.42 })
  mesh(new THREE.BoxGeometry(4.5, 0.16, 3.2), wood, world).position.y = -0.08; mesh(new THREE.BoxGeometry(4.2, 0.14, 2.9), wood, world).position.y = -0.23

  // A book. Local axes: y up the spine, +x to the fore-edge, +z out of the front board. It is two
  // half-books hinged at the spine, plus loose leaves that turn between them.
  const W = 2.5, H = 3.6, BD = 0.05, PW = 2.37, PH = 3.42, LEAVES = 5
  const fillers = [paper(filler(false)), filler(true)]
  const fillerBack = backOf(fillers[1]), fillerLeft = paper(fillers[1])
  const flat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)))
  const spineGeo = (hw) => {
    const U = 90, V = 14, pos = [], uv = [], ix = []
    const lift = (u) => BANDS.reduce((a, b) => a + 0.045 * Math.exp(-(((u - b) / 0.0085) ** 4)), 0)
    for (let i = 0; i <= U * 2; i++) for (let j = 0; j <= V; j++) {
      const u = i / (U * 2), w = (j / V) * 2 - 1, a = w * 1.25
      pos.push(-(0.02 + (Math.cos(a) - Math.cos(1.25)) * 0.2 + lift(u) * (1 - w ** 6)), H / 2 - u * H, (Math.sin(a) / Math.sin(1.25)) * hw); uv.push(u, j / V)
      if (i < U * 2 && j < V) { const p = i * (V + 1) + j, q = p + V + 1; ix.push(p, p + 1, q, q, p + 1, q + 1) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g
  }

  const B = []; let yy = 0
  books.forEach((b, i) => {
    const T = b.t, h = T / 2 - BD, g = new THREE.Group(); g.scale.setScalar(b.s); world.add(g)
    const front = skin(cover(b)), plain = skin(binding(256, 360, b.color, () => {})), sp = new THREE.Group(); g.add(sp)
    mesh(spineGeo(T / 2), skin(spine(b, T)), sp)
    const half = (s) => {
      const q = new THREE.Group(); g.add(q) // s = 1 front, -1 back
      const bd = mesh(new THREE.BoxGeometry(W, H, BD), [plain, plain, plain, plain, s > 0 ? front : plain, s < 0 ? front : plain], q); bd.position.set(W / 2, 0, s * (h + BD / 2))
      const face = s > 0 ? fillerLeft : paper(opening(b))
      const bl = mesh(new THREE.BoxGeometry(PW, PH, h - 0.004), [foreEdge, foreEdge, gilt, foreEdge, s < 0 ? face : foreEdge, s > 0 ? face : foreEdge], q); bl.position.set(PW / 2, 0, s * (h / 2 + 0.002)); return q
    }
    const L = half(1), R = half(-1)
    const rib = mesh(new THREE.PlaneGeometry(0.075, PH + 0.42), silk, R); rib.position.set(0.055, -0.2, 0.003)
    // the last leaf carries the plate; it is redrawn once the project's image has loaded
    const plateMat = backOf(plate(b, null))
    const leaves = Array.from({ length: LEAVES }, (_, k) => {
      const geo = new THREE.PlaneGeometry(PW - 0.02, PH - 0.02, 14, 1), o = new THREE.Group(); g.add(o)
      mesh(geo, fillers[0], o); mesh(geo, k === LEAVES - 1 ? plateMat : fillerBack, o); return { o, geo }
    })
    if (b.image) {
      const im = new Image(); im.decoding = 'async'
      im.onload = () => { if (dead) return; plateMat.map.image = plate(b, im); plateMat.map.needsUpdate = true; wake() }
      im.src = b.image
    }
    B.push({ g, sp, L, R, leaves, h, T: T * b.s, y: yy, o: 0, turn: [0.05, -0.06, 0.035, -0.09, 0.07, -0.03][i % 6], x: [0, 0.07, -0.06, 0.1, -0.04, 0.03][i % 6], q0: null })
    yy += T * b.s
  })
  const TALL = yy
  B.forEach((b) => { b.y += b.T / 2; b.q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.turn).multiply(flat) })

  // ---- state ----
  const still = matchMedia('(prefers-reduced-motion:reduce)')
  const px = new THREE.Vector2(), lock = new THREE.Vector2()
  let open = -1, hold = null, yaw = -0.24, yawT = -0.24, pitch = 0, pitchT = 0, last = 0, raf = 0, dead = false
  const setOpen = (i, zone) => {
    if (i === open) return
    open = i; lock.copy(px); hold = zone || (i >= 0 ? [B[i].y - B[i].T / 2, B[i].y + B[i].T / 2, TALL] : null)
    onOpen(i < 0 ? -1 : N - 1 - i); wake()
  }
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10) }, mix = (a, b, t) => a + (b - a) * t
  const qOpen = new THREE.Quaternion()
  const bend = (leaf, p, a0, k) => { // roll the sheet from the right-hand page to the left
    const v = leaf.geo.attributes.position, n = 14, ds = (PW - 0.02) / n, a = mix(a0, Math.PI - a0, p), c = Math.sin(p * Math.PI) * 1.15
    let x = 0.004 + (p < 0.5 ? LEAVES - k : k + 1) * 0.0035, z = 0
    for (let i = 0; i <= n; i++) { const s = i / n, d = a + c * (0.42 - s); for (const r of [0, n + 1]) v.setXYZ(i + r, x, v.getY(i + r), z); x += Math.sin(d) * ds; z -= Math.cos(d) * ds }
    v.needsUpdate = true; leaf.geo.computeVertexNormals()
  }
  const pose = () => {
    let sink = 0
    B.forEach((b, i) => {
      const o = b.o, out = ease(o / 0.26), up = ease((o - 0.13) / 0.4), op = ease((o - 0.36) / 0.36)
      const s = books[i].s, base = new THREE.Vector3(b.x, b.y - sink, 1.27 * s)
      b.g.position.set(mix(base.x, 0, up), mix(base.y, TALL - b.T + 0.42 + (H * s) / 2, up), mix(base.z + out * 2.75, 0.5, up))
      b.g.quaternion.copy(b.q0)
      if (up > 0) {
        const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), -13 * rad)
        const face = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw - mix(0.25, Math.PI / 2, op))
        qOpen.copy(tilt).multiply(face); b.g.quaternion.slerp(qOpen, up)
      }
      const f = op * 84 * rad; b.L.rotation.y = -f; b.R.rotation.y = f; b.sp.position.x = -Math.sin(f) * (b.h + BD * 0.6)
      b.leaves.forEach((l, k) => { l.o.visible = op > 0.12; if (op > 0.12) bend(l, ease((o - 0.55 - k * 0.045) / 0.27), Math.PI / 2 - f, k) })
      sink += b.T * ease((o - 0.16) / 0.26)
    })
  }
  const fit = () => {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return
    const lw = Math.max(1, r.width - PAD_X * 2), lh = Math.max(1, r.height - PAD_Y * 2)
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(r.width, r.height, false); cam.aspect = r.width / r.height
    const t = Math.tan((cam.fov / 2) * rad), half = (TALL + 3.9) / 2 + 0.5
    cam.dist = Math.max(half / t, 2.95 / (t * (lw / lh))) * (r.height / lh); cam.mid = (TALL + 3.6) / 2
    cam.setViewOffset(r.width, r.height, -Math.round(lw * 0.05), 0, r.width, r.height); cam.updateProjectionMatrix(); wake()
  }
  const aim = () => { const e = 15 * rad + pitch, d = cam.dist; cam.position.set(Math.sin(yaw) * Math.cos(e) * d, cam.mid + Math.sin(e) * d, Math.cos(yaw) * Math.cos(e) * d); cam.lookAt(0, cam.mid, 0) }

  // ---- pointer ----
  // The pile closes up when a book leaves it, so another book slides under the pointer. The picked
  // book stays open until the pointer really moves (36px) or leaves that strip; then the book you
  // can see there is picked.
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), hit = new THREE.Vector3(), box3 = new THREE.Box3()
  let over = false, drag = null
  const strike = (top) => { box3.min.set(-1.85, 0, -1.3); box3.max.set(1.85, top, 1.36); return ray.ray.intersectBox(box3, hit) ? hit.y : null }
  const pick = () => {
    ray.setFromCamera(pt, cam)
    if (open >= 0 && B[open].o > 0.55 && ray.intersectObject(B[open].g, true).length) return [open, hold]
    const h0 = hold && (B[open].o < 0.75 || px.distanceTo(lock) < 36) ? strike(hold[2]) : null
    if (h0 !== null && h0 >= hold[0] - 0.001 && h0 <= hold[1] + 0.001) return [open, hold]
    const top = TALL - (open >= 0 ? B[open].T : 0), h = strike(top); if (h === null) return null
    let a = 0
    for (let i = 0; i < N; i++) { if (i === open) continue; if (h <= a + B[i].T + 0.001) return [i, [a, a + B[i].T, top]]; a += B[i].T }
    return null
  }
  const place = (e) => { px.set(e.clientX, e.clientY); const r = canvas.getBoundingClientRect(); pt.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2) }
  const on = (t, ev, fn) => { t.addEventListener(ev, fn); return () => t.removeEventListener(ev, fn) }
  const endDrag = (e) => {
    if (!drag) return
    const tap = !drag.moved && e.type === 'pointerup'; drag = null; host.classList.remove('drag')
    if (tap) {
      const p = pick()
      // a tap on the book that is already open: its whole story
      if (p && p[0] === open && B[open].o > 0.8) { onBook(N - 1 - open); wake(); return }
      if (e.pointerType === 'touch') { p && p[0] !== open ? setOpen(p[0], p[1]) : setOpen(-1) }
    }
    wake()
  }
  const offs = [
    on(host, 'pointermove', (e) => {
      place(e)
      if (drag) {
        const dx = e.clientX - drag.x; if (Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) drag.moved = true
        if (drag.moved) { host.classList.add('drag'); yawT = Math.max(-1.1, Math.min(1.1, drag.yaw - dx * 0.007)) }
        wake(); return
      }
      if (e.pointerType !== 'touch') { over = true; pitchT = -pt.y * 0.04; wake() }
    }),
    on(host, 'pointerdown', (e) => { place(e); drag = { x: e.clientX, y: e.clientY, yaw: yawT, moved: false }; if (e.pointerType !== 'touch') { try { host.setPointerCapture(e.pointerId) } catch { /* not capturable */ } } }),
    on(host, 'pointerup', endDrag), on(host, 'pointercancel', endDrag),
    on(host, 'pointerleave', () => { over = false; host.classList.remove('on') }),
  ]
  const hover = () => {
    if (!over || drag) return
    const p = pick(); host.classList.toggle('on', !!p)
    if (p) setOpen(p[0], p[1]) // (a book stays open when the pointer leaves, like one left on the desk)
  }

  // ---- loop: runs only while something is moving ----
  const frame = (t) => {
    raf = 0; if (dead) return
    const dt = Math.min(0.034, (t - last) / 1000 || 0.016); last = t; let busy = 0
    B.forEach((b, i) => { const to = i === open ? 1 : 0; if (still.matches) b.o = to; else b.o = to ? Math.min(1, b.o + dt / 1.9) : Math.max(0, b.o - dt / 1.05); busy += Math.abs(to - b.o) })
    const k = still.matches ? 1 : 1 - Math.exp(-dt * 9); yaw += (yawT - yaw) * k; pitch += (pitchT - pitch) * k; busy += Math.abs(yawT - yaw) + Math.abs(pitchT - pitch)
    pose(); aim(); scene.updateMatrixWorld(); cam.updateMatrixWorld(); hover(); gl.render(scene, cam)
    if (busy > 0.0006) wake()
  }
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(frame) }
  B.forEach((b) => b.leaves.forEach((l) => l.o.children.forEach((m) => { m.frustumCulled = false })))

  const ro = new ResizeObserver(fit); ro.observe(host); fit()
  setOpen(N - 1 - Math.min(START_OPEN, N - 1))
  return {
    // `si` counts from the top of the pile, the order of the list beside it
    setOpen: (si) => { over = false; setOpen(si < 0 ? -1 : N - 1 - si) },
    destroy: () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); offs.forEach((f) => f())
      scene.traverse((o) => {
        if (!o.isMesh) return
        o.geometry?.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { ['map', 'roughnessMap', 'metalnessMap', 'bumpMap'].forEach((k) => m[k]?.dispose?.()); m.dispose?.() })
      })
      env.dispose(); gl.dispose()
    },
  }
}

export default function BookStack3D({ shelves, onOpen }) {
  const tabs = useMemo(() => shelves.filter((s) => s.items.length), [shelves])
  const [sec, setSec] = useState(0)
  const items = (tabs[Math.min(sec, tabs.length - 1)]?.items || []).slice(0, MAX_BOOKS)
  return <Pile key={tabs[Math.min(sec, tabs.length - 1)]?.id} items={items} tabs={tabs} sec={sec} setSec={setSec} onOpen={onOpen} />
}

function Pile({ items, tabs, sec, setSec, onOpen }) {
  const canvas = useRef(null), host = useRef(null), api = useRef(null), dwell = useRef(0)
  const [open, setOpen] = useState(0)
  const [failed, setFailed] = useState(false)
  const onOpenRef = useRef(onOpen)
  useEffect(() => { onOpenRef.current = onOpen }, [onOpen])
  const label = { fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#6b665f' }

  // list order is the order of the pile from the top; the scene is built from the bottom up
  const books = useMemo(() => items.map((p, i) => ({
    ...p, color: LEATHERS[i % LEATHERS.length], t: THICK[i % THICK.length], s: SIZE[i % SIZE.length], mark: pickMark(p), author: 'Soronio',
    head: clip(p.subtitle || (p.category === 'development' ? 'Software development' : p.category === 'graphics' ? 'Graphics and media' : 'Creative arts'), 34),
    text: clip(p.description || p.subtitle || p.title, 330),
  })), [items])

  useEffect(() => {
    let off = false
    api.current = makeStack(host.current, canvas.current, [...books].reverse(), setOpen, (si) => onOpenRef.current(items[si]))
    if (!api.current) queueMicrotask(() => !off && setFailed(true))
    return () => { off = true; clearTimeout(dwell.current); api.current?.destroy(); api.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // (the scene is built from `books` once; a different shelf remounts this component)

  const keys = (e) => {
    if (e.key === 'Escape') { api.current?.setOpen(-1); return }
    if (!e.target.matches?.(':focus-visible')) return
    const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!d) return
    const i = open + d; if (i < 0 || i >= items.length) return
    e.preventDefault(); document.getElementById(`book-btn-${i}`)?.focus({ preventScroll: true }); api.current?.setOpen(i)
  }
  const cur = items[open]
  return (
    <div className="grid items-start gap-x-6 gap-y-4 md:grid-cols-[minmax(250px,320px)_1fr]">
      <style>{'.book-stage{touch-action:pan-y;cursor:grab;outline:0}.book-stage.on{cursor:pointer}.book-stage.drag{cursor:grabbing}'}</style>
      <div className="order-2 md:order-1">
        {tabs.length > 1 && (
          <div role="tablist" aria-label="Kinds of project" className="mb-4 flex flex-wrap gap-1">
            {tabs.map((t, i) => (
              <button key={t.id} role="tab" type="button" aria-selected={sec === i} onClick={() => setSec(i)}
                className="glass-btn min-h-[36px] px-4 text-[13px]" style={{ fontFamily: SANS, fontWeight: 500 }}>{t.title}</button>
            ))}
          </div>
        )}
        <nav aria-label="Projects" onKeyDown={keys} className="flex flex-wrap gap-1 md:flex-col md:items-start">
          {items.map((p, i) => {
            const c = LEATHERS[i % LEATHERS.length]
            return (
              <button key={`${p.id || p.title}-${i}`} id={`book-btn-${i}`} type="button" aria-pressed={open === i}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') { clearTimeout(dwell.current); dwell.current = setTimeout(() => api.current?.setOpen(i), 120) } }}
                onPointerLeave={() => clearTimeout(dwell.current)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && api.current?.setOpen(i)}
                onClick={() => { clearTimeout(dwell.current); api.current?.setOpen(i) }}
                className="glass-btn min-h-[40px] px-4 text-[14px]" style={{ fontFamily: SANS, fontWeight: 500 }}>
                <i style={{ width: 9, height: 20, borderRadius: 1, background: `linear-gradient(${c} 20%, #e9c572 20% 28%, ${c} 28% 72%, #e9c572 72% 80%, ${c} 80%)`, boxShadow: '0 0 0 1px rgba(31,29,26,.25)', transform: open === i ? 'rotate(-12deg)' : 'none', transition: 'transform .2s' }} />
                {p.title}
              </button>
            )
          })}
        </nav>
        {cur && (
          <div className="mt-5" aria-live="polite" style={{ borderLeft: `4px solid ${LEATHERS[open % LEATHERS.length]}`, paddingLeft: 16 }}>
            <p style={label}>{String(open + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}{cur.soon ? ' · coming soon' : ''}</p>
            <button type="button" onClick={() => onOpenRef.current(cur)} className="glass-btn mt-3 px-4 py-2 text-[14px]" style={{ fontFamily: SANS, fontWeight: 500 }}>Read the whole story ↗</button>
          </div>
        )}
      </div>
      <div ref={host} className="book-stage relative order-1 md:order-2" style={{ height: STAGE_H }}>
        <canvas ref={canvas} aria-hidden="true" className="absolute" style={{ left: -PAD_X, top: -PAD_Y, width: `calc(100% + ${PAD_X * 2}px)`, height: `calc(100% + ${PAD_Y * 2}px)`, zIndex: 20, pointerEvents: 'none' }} />
        {failed && <p className="absolute inset-0 grid place-items-center text-sm" style={{ color: '#6b665f' }}>This needs WebGL, which is unavailable in this browser.</p>}
      </div>
    </div>
  )
}
