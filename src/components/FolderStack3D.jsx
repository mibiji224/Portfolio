import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { SERVICES } from '../data/services'
import { SANS, MONO } from '../lib/fonts'
import { sfx } from '../lib/sound'

// A pile of paper folders, one per service, in 3D. Hover (or tap) a folder and it swings open
// like a jaw, tipping the folders above it while three sheets stand up inside. Drag to turn the
// pile. Folder colours and tab names are set here; the sheets are drawn from data/services.js.
// plain brown manila folders: one kraft-paper texture, each folder tinted a slightly different brown
const BROWNS = ['#e6bf8a', '#dcb27c', '#ecc795', '#d6aa75', '#e2ba85', '#d1a46e']
const mk = (id, name, i) => ({ name, color: BROWNS[i], text: '#fbf1dc', paper: '#f4e8d2' })
const LOOK = {
  software: mk('software', 'Software', 0),
  web: mk('web', 'Web', 1),
  frontend: mk('frontend', 'Frontend', 2),
  design: mk('design', 'UI/UX', 3),
  mobile: mk('mobile', 'Mobile', 4),
  ai: mk('ai', 'AI', 5),
}
const INK = '#35091f'
const START_OPEN = 0
export const SHIFT = 0.03 // how far the pile is moved right, as a share of the stage width
export const PAD_X = 90
export const PAD_Y = 130
export const STAGE_H = 'clamp(460px, calc(100svh - 240px), 780px)'
const FONT = `${SANS}, "Trebuchet MS", sans-serif`

// ---- the sheets, drawn on small canvases (300 x 440) ---------------------------------------
function wrap(g, text, x, y, maxW, lh) {
  let line = ''
  text.split(' ').forEach((w) => {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w } else line = t
  })
  if (line) { g.fillText(line, x, y); y += lh }
  return y
}
function sheet(paper, draw) {
  const c = document.createElement('canvas')
  c.width = 600; c.height = 880
  const g = c.getContext('2d')
  g.scale(2, 2); g.fillStyle = paper; g.fillRect(0, 0, 300, 440)
  g.lineCap = g.lineJoin = 'round'; g.textBaseline = 'alphabetic'
  draw(g)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
const font = (g, w, s, mono) => { g.font = `${w} ${s}px ${mono ? MONO : FONT}` }

function drawSheet(s, look, n, k) {
  return sheet('#fffdf8', (g) => {
    if (k === 0) {
      g.fillStyle = '#8a5a2e'; g.fillRect(0, 0, 300, 132)
      g.fillStyle = look.text; font(g, 600, 14, true); g.fillText(`0${n + 1}`, 24, 34)
      font(g, 700, 30, false); wrap(g, s.title, 24, 78, 252, 34)
      g.fillStyle = INK; font(g, 500, 17, false); wrap(g, s.blurb, 24, 176, 252, 25)
      if (s.scope) { g.fillStyle = '#6b665f'; font(g, 500, 13, false); wrap(g, s.scope, 24, 372, 252, 18) }
    } else if (k === 1) {
      g.fillStyle = INK; font(g, 700, 26, false); g.fillText('What you get', 24, 56)
      g.fillStyle = look.color; g.fillRect(24, 70, 48, 5)
      let y = 112
      s.delivers.forEach((d) => {
        g.fillStyle = look.color; g.beginPath(); g.arc(30, y - 6, 6, 0, 7); g.fill()
        g.fillStyle = INK; font(g, 500, 17, false); y = wrap(g, d, 48, y, 228, 23) + 20
      })
    } else {
      g.fillStyle = INK; font(g, 700, 26, false); g.fillText('Built with', 24, 56)
      g.fillStyle = look.color; g.fillRect(24, 70, 48, 5)
      let x = 24, y = 112
      font(g, 600, 15, false)
      s.stack.forEach((t) => {
        const w = g.measureText(t).width + 24
        if (x + w > 276) { x = 24; y += 40 }
        g.fillStyle = look.paper; g.beginPath(); g.roundRect(x, y - 21, w, 30, 15); g.fill()
        g.fillStyle = INK; g.fillText(t, x + 12, y); x += w + 8
      })
      if (s.proof) {
        y += 64
        g.fillStyle = '#6b665f'; font(g, 600, 12, true); g.fillText('SEEN IN', 24, y)
        g.fillStyle = INK; font(g, 500, 17, false); wrap(g, s.proof.join(', '), 24, y + 28, 252, 24)
      }
    }
  })
}

// The canvas is drawn larger than the box it sits in (PAD_X / PAD_Y on every side) and floats above
// the rest of the section, so the pile is never cut off by its own frame. The camera is scaled to
// match, so the pile keeps the size it would have in the plain box. Pointer events go to `host`.
function makeStack(host, canvas, onOpen, onCard) {
  let gl
  try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }) } catch { return null }
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap

  // The pile is built from the bottom up, so the list is reversed: the first service in the list
  // (Software) ends up on TOP of the pile, matching the order of the buttons. Inside this function
  // folder numbers count from the bottom; the outside world uses service numbers (list order).
  const FOLDERS = SERVICES.map((s) => ({ s, look: LOOK[s.id] || LOOK.web })).reverse()
  const N = FOLDERS.length
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 80), rad = Math.PI / 180
  scene.add(new THREE.HemisphereLight('#ffffff', '#e8d6c0', 1.5))
  const sun = new THREE.DirectionalLight('#fff4e2', 2.1); sun.position.set(-4.5, 9, 7.5); sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: 1, far: 26 }); scene.add(sun)
  const fill = new THREE.DirectionalLight('#ffe9d6', 0.5); fill.position.set(6, 3, 5); scene.add(fill)

  const owned = [] // everything to dispose later
  const own = (x) => { owned.push(x); return x }

  // kraft cardstock, painted pixel by pixel: very fine paper tooth, a faint low-frequency
  // unevenness in the pulp, thin crossing fibres and a few specks. Used as the colour map (tinted
  // per folder) and, separately, as the bump map. Kept subtle: real card is mostly flat.
  const TS = 1024
  const gc = document.createElement('canvas'); gc.width = gc.height = TS
  const gx = gc.getContext('2d')
  const lat = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a }
  const L1 = lat(16), L2 = lat(64)
  const smp = (A, n, u, v) => { // tileable bilinear value noise
    const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
    const g = (i, j) => A[((j % n + n) % n) * n + ((i % n + n) % n)]
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    return (g(x0, y0) * (1 - sx) + g(x0 + 1, y0) * sx) * (1 - sy) + (g(x0, y0 + 1) * (1 - sx) + g(x0 + 1, y0 + 1) * sx) * sy
  }
  const img = gx.createImageData(TS, TS)
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const u = x / TS, v = y / TS
    const cloud = (smp(L1, 16, u, v) - 0.5) * 0.07 + (smp(L2, 64, u, v) - 0.5) * 0.05
    const tooth = (Math.random() - 0.5) * 0.07
    const k = 0.93 + cloud + tooth, o = (y * TS + x) * 4
    img.data[o] = Math.min(255, 246 * k); img.data[o + 1] = Math.min(255, 238 * k); img.data[o + 2] = Math.min(255, 222 * k); img.data[o + 3] = 255
  }
  gx.putImageData(img, 0, 0)
  gx.lineCap = 'round'
  for (let i = 0; i < 2600; i++) { // thin fibres, wrapping at the tile edge
    const x = Math.random() * TS, y = Math.random() * TS, a = Math.random() * 6.3, l = 5 + Math.random() * 16
    gx.strokeStyle = Math.random() < 0.55 ? `rgba(120,86,50,${0.05 + Math.random() * 0.07})` : `rgba(255,250,240,${0.10 + Math.random() * 0.14})`
    gx.lineWidth = 0.5 + Math.random() * 0.5
    gx.beginPath(); gx.moveTo(x, y); gx.quadraticCurveTo(x + Math.cos(a + 0.5) * l * 0.5, y + Math.sin(a + 0.5) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); gx.stroke()
  }
  for (let i = 0; i < 220; i++) { // a few darker specks of bark and pulp
    gx.fillStyle = `rgba(80,52,28,${0.18 + Math.random() * 0.3})`
    gx.beginPath(); gx.ellipse(Math.random() * TS, Math.random() * TS, 0.5 + Math.random() * 1.1, 0.4 + Math.random() * 0.8, Math.random() * 3, 0, 7); gx.fill()
  }
  const grain = own(new THREE.CanvasTexture(gc)); grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.colorSpace = THREE.SRGBColorSpace; grain.anisotropy = 8; grain.repeat.set(0.7, 0.7)
  const bumpTex = own(new THREE.CanvasTexture(gc)); bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping; bumpTex.repeat.set(0.7, 0.7); bumpTex.anisotropy = 8

  // page edges
  const ec = document.createElement('canvas'); ec.width = 8; ec.height = 64
  const ex = ec.getContext('2d')
  for (let y = 0; y < 64; y++) { ex.fillStyle = y % 4 < 2 ? '#fffaf0' : '#dccfbd'; ex.fillRect(0, y, 8, 1) }
  const edges = own(new THREE.CanvasTexture(ec)); edges.colorSpace = THREE.SRGBColorSpace

  const W = 4.2, D = 3, T = 0.036, GAP = 0.34, SH = 0.3 // folder width, depth, card thickness, pitch, spine height
  const hits = []
  const mesh = (geo, mat, parent, i) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m)
    if (i >= 0) { m.userData.i = i; hits.push(m) }
    return m
  }
  // a flat card with rounded corners, lying in the XZ plane, +z towards the viewer
  const panel = (w, d, r, t, notch) => {
    const s = new THREE.Shape(), x = w / 2, y = d / 2
    s.moveTo(-x + r, -y)
    if (notch) { s.lineTo(-notch - 0.1, -y); s.quadraticCurveTo(-notch, -y, -notch + 0.04, -y + 0.08); s.quadraticCurveTo(0, -y + 0.42, notch - 0.04, -y + 0.08); s.quadraticCurveTo(notch, -y, notch + 0.1, -y) }
    s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y)
    return own(new THREE.ExtrudeGeometry(s, { depth: t * 0.5, bevelEnabled: true, bevelThickness: t * 0.25, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, t * 0.25, 0))
  }
  const label = (s) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 176
    const g = c.getContext('2d')
    g.fillStyle = '#f6ead2'; g.beginPath(); g.roundRect(30, 30, 452, 120, 14); g.fill()
    g.strokeStyle = 'rgba(90,58,28,.45)'; g.lineWidth = 3; g.beginPath(); g.roundRect(40, 40, 432, 100, 9); g.stroke()
    g.fillStyle = '#3b2412'; g.font = `700 76px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 256, 92, 400)
    const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return t
  }

  const world = new THREE.Group(); scene.add(world)
  const floor = new THREE.Mesh(own(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2)), own(new THREE.ShadowMaterial({ color: '#2b2216', opacity: 0.25 })))
  floor.receiveShadow = true; scene.add(floor)
  mesh(panel(W - 0.1, D - 0.2, 0.2, 0.36), own(new THREE.MeshStandardMaterial({ color: '#6b4b2e', roughness: 0.8 })), world, -1).position.y = 0.06

  // Each folder sits on the lid of the one below, so opening one tips everything above it.
  const baseG = panel(W, D, 0.12, T), lidG = panel(W, D - 0.06, 0.12, T, 0.42), tabG = panel(1.32, 0.56, 0.14, T)
  const cardG = own(new THREE.BoxGeometry(1.36, 0.014, 2))
  const cream = own(new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.95 }))
  const edgeM = own(new THREE.MeshStandardMaterial({ map: edges, roughness: 0.95 }))
  const F = []
  let seat = world, seatPos = [0, 0.43, 0]
  FOLDERS.forEach(({ s, look }, i) => {
    const mat = own(new THREE.MeshStandardMaterial({ color: look.color, roughness: 0.82, map: grain, bumpMap: bumpTex, bumpScale: 0.6 }))
    const g = new THREE.Group()
    g.position.set(...seatPos); g.rotation.y = [0.02, -0.045, 0.03, -0.02, 0.05, -0.035][i % 6]; g.position.x += [0, 0.05, -0.07, 0.06, -0.05, 0.04][i % 6]
    seat.add(g)
    mesh(baseG, mat, g, i)
    const spine = mesh(own(new THREE.CylinderGeometry(SH / 2, SH / 2, W - 0.16, 18, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2)), own(Object.assign(mat.clone(), { side: THREE.DoubleSide })), g, i)
    spine.position.set(0, SH / 2 + T / 2, -D / 2 + 0.04); spine.scale.z = 0.55
    const tab = new THREE.Group(); tab.position.set([-1.35, 0, 1.35][i % 3], 0, D / 2 - 0.05); tab.rotation.x = 40 * rad; g.add(tab)
    mesh(tabG, mat, tab, i).position.z = 0.24
    const lb = new THREE.Mesh(own(new THREE.PlaneGeometry(1.24, 0.426).rotateX(-Math.PI / 2)), own(new THREE.MeshStandardMaterial({ map: label(look.name), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 })))
    lb.position.set(0, T + 0.006, 0.27); lb.receiveShadow = true; tab.add(lb)
    const block = mesh(own(new THREE.BoxGeometry(W - 0.4, 0.15, D - 0.36)), [edgeM, edgeM, cream, cream, edgeM, edgeM], g, i)
    block.position.set(0.03, 0.12, -0.04); block.rotation.y = 0.008
    const cards = [0, 1, 2].map((k) => {
      const c = new THREE.Group(); g.add(c)
      const tex = own(drawSheet(s, look, N - 1 - i, k))
      const cm = mesh(cardG, [cream, cream, own(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })), cream, cream, cream], c, i)
      cm.position.z = -1; cm.userData.card = k // a click on a sheet opens it in the modal
      return c
    })
    const lid = new THREE.Group(); lid.position.set(0, SH, -D / 2 + 0.04); g.add(lid)
    mesh(lidG, mat, lid, i).position.z = D / 2 - 0.06
    F.push({ g, lid, cards, tab, spine, block, baseZ: g.position.z, baseY: g.position.y, o: 0, v: 0, top: i === N - 1 })
    seat = lid; seatPos = [0, GAP - SH + 0.002, D / 2 - 0.04]
  })

  // ---- state ----
  const still = matchMedia('(prefers-reduced-motion:reduce)')
  let open = -1, yaw = -0.42, yawT = -0.42, pitch = 0, pitchT = 0, last = 0, raf = 0, dead = false
  const setOpen = (i) => { if (i === open) return; open = i; onOpen(i < 0 ? -1 : N - 1 - i); wake() }
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
  const mix = (a, b, t) => a + (b - a) * t

  const pose = () => F.forEach((f, i) => {
    const o = f.o, lean = open >= 0 && i > open ? 1 : 0
    f.lid.rotation.x = -(f.top ? 82 : 60) * rad * Math.max(0, o)
    f.fan = mix(f.fan || 0, lean * 2.2 * rad, 0.12); if (i) f.g.rotation.x = -f.fan
    // A folder riding on an open lid is tipped back with it, so its tall back (the spine and the
    // lid, 0.3 high) leans out past the lid's hinge edge and shows as a stray band of that
    // folder's colour. While it rides, its back is lowered to a thin edge (positions and heights
    // only, nothing is scaled around a rotation, so nothing shears), and its tab tucks in.
    const k = Math.min(1, (f.fan || 0) / (2.2 * rad))
    const sh = mix(SH, 0.07, k)
    f.lid.position.y = sh
    f.spine.position.y = sh / 2 + T / 2
    f.spine.scale.y = sh / SH
    f.block.scale.y = mix(1, 0.3, k); f.block.position.y = mix(0.12, 0.07, k)
    f.tab.scale.setScalar(Math.max(0.0001, 1 - k * 1.15))
    // and it slides a little way up the lid, so its back edge and rounded spine sit inside the
    // hinge edge instead of poking out below it
    if (i) f.g.position.z = f.baseZ + 0.2 * k
    // the folder tilts about its middle, which would drop its back edge through the lid (the stray
    // band of its colour on the lid's face), so it is lifted by what the tilt takes away
    if (i) f.g.position.y = f.baseY + 0.075 * k
    f.cards.forEach((c, k) => {
      const s = k - 1, p = ease((o - 0.38 - k * 0.05) / 0.52)
      c.position.set(mix(s * 0.12, s * 1.38, p), mix(0.205 + k * 0.018, 0.24, p), mix(1 + s * 0.05, 1.22 + (k === 1 ? 0.14 : 0), p))
      c.rotation.set(mix(0, (f.top ? 62 : 56) * rad, p), mix(s * 0.05, -s * 0.1, p), 0)
    })
  })

  const fit = () => {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(r.width, r.height, false); cam.aspect = r.width / r.height
    const lw = Math.max(1, r.width - PAD_X * 2), lh = Math.max(1, r.height - PAD_Y * 2)
    const t = Math.tan((cam.fov / 2) * rad); cam.dist = Math.max(3.15 / t, 3.0 / (t * (lw / lh))) * (r.height / lh)
    // nudge the pile to the right (a negative offset moves the picture right)
    cam.setViewOffset(r.width, r.height, -Math.round(lw * SHIFT), 0, r.width, r.height)
    cam.updateProjectionMatrix(); wake()
  }
  const aim = () => {
    const e = 23 * rad + pitch, d = cam.dist
    cam.position.set(Math.sin(yaw) * Math.cos(e) * d, 2.0 + Math.sin(e) * d, Math.cos(yaw) * Math.cos(e) * d); cam.lookAt(0, 2.0, 0)
  }

  // ---- pointer ----
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2()
  let over = false, drag = null
  const hit = () => { ray.setFromCamera(pt, cam); return ray.intersectObjects(hits, false)[0]?.object.userData }
  const pick = () => hit()?.i ?? -1
  const place = (e) => { const r = canvas.getBoundingClientRect(); pt.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2) }
  const on = (t, ev, fn) => { t.addEventListener(ev, fn); return () => t.removeEventListener(ev, fn) }
  const offs = [
    on(host, 'pointermove', (e) => {
      place(e)
      if (drag) {
        const dx = e.clientX - drag.x; if (Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) drag.moved = true
        if (drag.moved) { host.classList.add('drag'); yawT = Math.max(-1.15, Math.min(1.15, drag.yaw - dx * 0.007)) }
        wake(); return
      }
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') { over = true; pitchT = -pt.y * 0.06; wake() }
    }),
    // Nothing here touches wheel, trackpad, keyboard or touch-pan events, so the page scrolls
    // normally over the pile. A drag only turns the pile once it is clearly sideways, and the
    // pointer is captured only for mouse and pen: touch keeps its native vertical panning.
    on(host, 'pointerdown', (e) => { place(e); drag = { x: e.clientX, y: e.clientY, yaw: yawT, moved: false }; if (e.pointerType !== 'touch') { try { host.setPointerCapture(e.pointerId) } catch { /* not capturable */ } } }),
    on(host, 'pointerup', (e) => endDrag(e)),
    on(host, 'pointercancel', (e) => endDrag(e)),
    on(host, 'pointerleave', () => { over = false; host.classList.remove('on'); }),
  ]
  function endDrag(e) {
    if (!drag) return
    const tap = !drag.moved && e.type === 'pointerup'
    drag = null; host.classList.remove('drag')
    if (tap) {
      const h = hit()
      // a sheet standing up out of the open folder: expand it
      if (h && h.card !== undefined && h.i === open && F[open].o > 0.75) { onCard(N - 1 - h.i, h.card); wake(); return }
      if (e.pointerType === 'touch') setOpen(!h || h.i === open ? -1 : h.i)
    }
    wake()
  }

  // Hover follows the moving geometry. A short grace period stops flicker as folders swing past.
  const hover = () => {
    if (!over || drag) return
    const i = pick(); host.classList.toggle('on', i >= 0)
    if (i >= 0) setOpen(i)
  }

  // ---- loop: runs only while something is moving ----
  const step = (dt) => {
    let busy = 0
    F.forEach((f, i) => {
      const to = i === open ? 1 : 0
      if (still.matches) { f.o = to; f.v = 0 } else for (let n = 0; n < 4; n++) { const h = dt / 4; f.v += ((to - f.o) * 95 - f.v * (to ? 12.5 : 17)) * h; f.o += f.v * h; if (f.o < 0) { f.o = 0; f.v *= -0.18 } }
      busy += Math.abs(to - f.o) + Math.abs(f.v) * 0.1 + Math.abs((f.fan || 0) - (open >= 0 && i > open ? 2.2 * rad : 0))
    })
    const k = still.matches ? 1 : 1 - Math.exp(-dt * 9)
    yaw += (yawT - yaw) * k; pitch += (pitchT - pitch) * k
    return busy + Math.abs(yawT - yaw) + Math.abs(pitchT - pitch)
  }
  const frame = (t) => {
    raf = 0; if (dead) return
    const dt = Math.min(0.033, (t - last) / 1000 || 0.016); last = t
    const busy = step(dt); pose(); aim(); scene.updateMatrixWorld(); cam.updateMatrixWorld(); hover(); gl.render(scene, cam)
    if (busy > 0.0008) wake()
  }
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(frame) }

  const ro = new ResizeObserver(fit); ro.observe(host); fit()
  setOpen(N - 1 - START_OPEN)

  return {
    setOpen: (si) => { over = false; setOpen(si < 0 ? -1 : N - 1 - si) },
    destroy: () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); offs.forEach((f) => f())
      owned.forEach((o) => o.dispose?.())
      scene.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose?.()) })
      gl.dispose()
    },
  }
}

export default function FolderStack3D() {
  const canvas = useRef(null)
  const host = useRef(null)
  const dwell = useRef(0) // hover intent: sweeping the pointer down the list must not open every folder it passes
  const api = useRef(null)
  const [open, setOpen] = useState(START_OPEN)
  const [failed, setFailed] = useState(false)
  // a chime each time a different folder swings open (not for the one that is open when the page loads)
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } if (open >= 0) sfx.chime(open) }, [open])
  const [modal, setModal] = useState(null) // the service whose sheet was clicked

  useEffect(() => {
    let cancelled = false
    // the labels and sheets are painted with the site font, so give it a moment to arrive
    const go = () => {
      if (cancelled) return
      api.current = makeStack(host.current, canvas.current, setOpen, (i, k) => setModal({ i, k }))
      if (!api.current) setFailed(true)
    }
    Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1200))]).then(go, go)
    return () => { cancelled = true; clearTimeout(dwell.current); api.current?.destroy(); api.current = null }
  }, [])

  const keys = (e) => {
    if (e.key === 'Escape') { api.current?.setOpen(-1); return }
    // only for people steering with the keyboard: a mouse click leaves focus on a button too,
    // and that must not swallow the arrow keys the page needs for scrolling
    if (!e.target.matches?.(':focus-visible')) return
    const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (!d) return
    const i = open < 0 ? (d > 0 ? 0 : SERVICES.length - 1) : open + d
    if (i < 0 || i >= SERVICES.length) return // at either end, let the page scroll
    e.preventDefault()
    document.getElementById(`folder-btn-${i}`)?.focus({ preventScroll: true }); api.current?.setOpen(i)
  }

  return (
    <div className="grid items-start gap-x-6 gap-y-4 md:grid-cols-[minmax(250px,320px)_1fr]">
      <style>{'.folder-stage{touch-action:pan-y;overscroll-behavior:auto;cursor:grab;outline:0}.folder-stage.on{cursor:pointer}.folder-stage.drag{cursor:grabbing}.folder-row{background:none;border:0;border-left:2px solid rgba(31,29,26,.15);padding:6px 0 6px 12px;font-size:15px;color:#6b665f;cursor:pointer;text-align:left;transition:color .15s,border-color .15s}.folder-row:hover{color:#1f1d1a}.folder-row[aria-pressed=true]{color:#1f1d1a;font-weight:600;border-left-color:#a97b4b}.folder-row:focus-visible{outline:2px solid #a97b4b;outline-offset:2px}'}</style>
      {/* left: the open folder in plain text (readable, and what a screen reader gets), then the list */}
      <div className="order-2 md:order-1">
        {/* every description sits in the same grid cell, so the cell is as tall as the longest one
            and the buttons below it never move, whichever service is open */}
        <aside aria-live="polite" className="grid">
          {SERVICES.map((sv, i) => {
            const l = LOOK[sv.id] || LOOK.web
            return (
              <div key={sv.id} aria-hidden={open !== i} style={{ gridArea: '1 / 1', visibility: open === i ? 'visible' : 'hidden', borderLeft: `4px solid ${l.color}`, paddingLeft: 16, alignSelf: 'start' }}>
                <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#6b665f' }}>0{i + 1} / 0{SERVICES.length}</p>
                <h3 className="mt-2 text-2xl" style={{ fontFamily: SANS, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.05, color: '#1f1d1a' }}>{sv.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed" style={{ color: '#34312d' }}>{sv.blurb}</p>
                {sv.scope && <p className="mt-2 text-[12px] leading-relaxed" style={{ color: '#6b665f' }}>{sv.scope}</p>}
              </div>
            )
          })}
        </aside>
        <nav aria-label="Services" onKeyDown={keys} className="mt-3 flex flex-wrap gap-x-5 gap-y-1 md:flex-col md:items-start md:gap-0">
          {SERVICES.map((sv, i) => {
            return (
              <button key={sv.id} id={`folder-btn-${i}`} type="button" aria-pressed={open === i}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') { clearTimeout(dwell.current); dwell.current = setTimeout(() => api.current?.setOpen(i), 120) } }}
                onPointerLeave={() => clearTimeout(dwell.current)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && api.current?.setOpen(i)}
                onClick={() => { clearTimeout(dwell.current); api.current?.setOpen(i) }}
                className="folder-row" style={{ fontFamily: SANS }}>
                {sv.title}
              </button>
            )
          })}
        </nav>
      </div>
      {/* right: the pile, as tall as the screen allows once the heading is accounted for */}
      <div ref={host} className="folder-stage relative order-1 md:order-2" style={{ height: STAGE_H, marginTop: 'clamp(16px, 3.5vw, 44px)' }}>
        <canvas ref={canvas} aria-hidden="true" className="absolute" style={{ left: -PAD_X, right: -PAD_X, top: -PAD_Y, bottom: -PAD_Y, width: `calc(100% + ${PAD_X * 2}px)`, height: `calc(100% + ${PAD_Y * 2}px)`, zIndex: 20, pointerEvents: 'none' }} />
        {modal && <ServiceModal s={SERVICES[modal.i]} look={LOOK[SERVICES[modal.i].id] || LOOK.web} n={modal.i} onClose={() => setModal(null)} />}
        {failed && <p className="absolute inset-0 grid place-items-center text-sm" style={{ color: '#6b665f' }}>This needs WebGL, which is unavailable in this browser.</p>}
      </div>
    </div>
  )
}

// A service opened from its sheet: everything the three sheets say, at reading size.
function ServiceModal({ s, look, n, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    sfx.open()
    return () => { sfx.close(); window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])
  const head = { fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#6b665f' }
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={s.title} onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: 'rgba(31,29,26,0.55)', backdropFilter: 'blur(4px)', fontFamily: SANS }}>
      <div onClick={(e) => e.stopPropagation()} className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto" style={{ background: '#fffdf8', color: '#1f1d1a', borderRadius: 6, boxShadow: '0 30px 80px -20px rgba(0,0,0,0.5)' }}>
        <button type="button" onClick={onClose} aria-label="Close" autoFocus className="glass-btn absolute right-3 top-3 z-10" style={{ width: 38, height: 38, padding: 0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
        <div style={{ background: look.color, color: look.text, padding: '28px 32px 24px' }}>
          <p style={{ ...head, color: 'inherit', opacity: 0.8 }}>0{n + 1} / 0{SERVICES.length}</p>
          <h3 className="mt-2 text-3xl md:text-4xl" style={{ fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.05 }}>{s.title}</h3>
        </div>
        <div className="p-8">
          <p className="text-[16px] leading-relaxed" style={{ color: '#34312d' }}>{s.blurb}</p>
          {s.scope && <p className="mt-3 text-[13px] leading-relaxed" style={{ color: '#6b665f' }}>{s.scope}</p>}
          <p className="mt-7" style={head}>What you get</p>
          <ul className="mt-3 space-y-2 text-[15px]">
            {s.delivers.map((d) => <li key={d} className="flex gap-3"><i aria-hidden="true" className="mt-[7px] h-2 w-2 shrink-0 rounded-full" style={{ background: look.color, boxShadow: 'inset 0 0 0 1px rgba(31,29,26,.25)' }} />{d}</li>)}
          </ul>
          <p className="mt-7" style={head}>Built with</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {s.stack.map((x) => <span key={x} className="rounded-full px-3 py-1 text-[13px]" style={{ background: look.paper, fontWeight: 600 }}>{x}</span>)}
          </div>
          {s.proof && <><p className="mt-7" style={head}>Seen in</p><p className="mt-2 text-[15px]">{s.proof.join(', ')}</p></>}
          <a href="#contact" onClick={onClose} className="glass-btn glass-btn-dark mt-8 px-6 py-2.5 text-[14px]" style={{ fontWeight: 500 }}>Start a project</a>
        </div>
      </div>
    </div>,
    document.body,
  )
}
