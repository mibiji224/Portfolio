import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { SANS, MONO } from '../lib/fonts'
import { sfx } from '../lib/sound'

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
const INK = '#1f1d1a'
const SOFT = '#6b665f'
const PAPER = '#f8f6f0'

// stack geometry
const BW = 4.4 // booklet width (landscape)
const BD = 3.1 // depth
const BT = 0.15 // thickness
const SHOWN = 7 // booklets visible in the stack; deeper ones wait underneath
const MAX_COVERS = 8 // covers are drawn for this many booklets from the top, no more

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

function woodTexture() {
  const c = canvasOf(512, 128)
  const g = c.getContext('2d')
  g.fillStyle = '#d6c3a0'
  g.fillRect(0, 0, 512, 128)
  const r = seeded(7)
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(120,92,52,${0.04 + r() * 0.07})`
    g.lineWidth = 0.6 + r() * 1.6
    const y = r() * 128
    g.beginPath(); g.moveTo(0, y)
    for (let x = 0; x <= 512; x += 64) g.lineTo(x, y + (r() - 0.5) * 6)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  return t
}

// the edge of a block of paper: cream, finely striped, one stripe per sheet
function pagesTexture() {
  const c = canvasOf(8, 64)
  const g = c.getContext('2d')
  g.fillStyle = '#f4f0e5'
  g.fillRect(0, 0, 8, 64)
  g.fillStyle = 'rgba(150,140,118,0.5)'
  for (let y = 0; y < 64; y += 3) g.fillRect(0, y, 8, 1)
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

// a book standing on the shelf: its spine, with the title running down it
function spineTexture(title, color, i) {
  const c = canvasOf(112, 512)
  const g = c.getContext('2d')
  g.fillStyle = color
  g.fillRect(0, 0, 112, 512)
  g.fillStyle = 'rgba(255,255,255,0.45)'
  g.fillRect(0, 36, 112, 3); g.fillRect(0, 473, 112, 3)
  g.fillStyle = 'rgba(31,29,26,0.55)'
  g.font = `600 17px ${MONO}`
  g.textAlign = 'center'
  g.fillText(String(i + 1).padStart(2, '0'), 56, 500)
  g.save()
  g.translate(56, 256)
  g.rotate(Math.PI / 2)
  g.fillStyle = INK
  g.textBaseline = 'middle'
  fitText(g, title, 380, 40)
  g.fillText(title, 0, 0)
  g.restore()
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
  const [ui, setUi] = useState({ mode: 'shelf', section: null, hover: null, top: 0, swiped: false, failed: false })

  const onOpenRef = useRef(onOpen)
  useEffect(() => { onOpenRef.current = onOpen }, [onOpen])

  useEffect(() => {
    const host = mount.current
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const speed = reduce ? 40 : 1
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setUi((u) => ({ ...u, failed: true }))
      return undefined
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    const dom = renderer.domElement
    dom.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;outline:none'
    host.appendChild(dom)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe3dac6, 2.1))
    const sun = new THREE.DirectionalLight(0xfff3df, 1.7)
    sun.position.set(-4, 8, 13)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 8, bottom: -8, near: 1, far: 30 })
    sun.shadow.radius = 5
    sun.shadow.bias = -0.0004
    scene.add(sun)

    const pages = pagesTexture()
    const wood = woodTexture()
    const disposables = [pages, wood]
    const keep = (x) => { disposables.push(x); return x }
    const pagesMat = keep(new THREE.MeshStandardMaterial({ map: pages, roughness: 0.95 }))
    const woodMat = keep(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.8 }))
    const backMat = keep(new THREE.MeshStandardMaterial({ color: '#f2ecdf', roughness: 1 }))

    // ============================== the shelf ==============================
    const shelf = new THREE.Group()
    scene.add(shelf)
    const shelfMats = [woodMat, backMat]
    const CW = 3.9 // inner width of a section
    const DIV = 0.22
    const IH = 3.5 // inner height
    const DEPTH = 1.5
    const CENTERS = [-(CW + DIV), 0, CW + DIV]
    const TOTAL_W = CW * 3 + DIV * 2 + 0.5
    const board = (w, h, d, x, y, z = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat)
      m.position.set(x, y, z)
      m.castShadow = true; m.receiveShadow = true
      keep(m.geometry)
      shelf.add(m)
      return m
    }
    board(TOTAL_W, 0.24, DEPTH + 0.1, 0, -0.12) // base
    board(TOTAL_W, 0.24, DEPTH + 0.1, 0, IH + 0.12) // top
    board(0.25, IH + 0.48, DEPTH, -TOTAL_W / 2 + 0.125, IH / 2) // sides
    board(0.25, IH + 0.48, DEPTH, TOTAL_W / 2 - 0.125, IH / 2)
    board(DIV, IH, DEPTH, -(CW + DIV) / 2 - 0.0, IH / 2)
    board(DIV, IH, DEPTH, (CW + DIV) / 2, IH / 2)
    const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(TOTAL_W - 0.4, IH), backMat)
    backPanel.position.set(0, IH / 2, -DEPTH / 2 + 0.02)
    backPanel.receiveShadow = true
    keep(backPanel.geometry)
    shelf.add(backPanel)

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.16 }))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.24
    ground.receiveShadow = true
    scene.add(ground)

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
      shelf.add(hit)
      keep(hit.geometry); keep(hit.material)

      // books standing on the shelf, packed from the left
      const r = seeded(k * 31 + 5)
      let x = -CW / 2 + 0.14
      const items = sec.items.slice(0, 12)
      items.forEach((p, i) => {
        const w = 0.2 + r() * 0.16
        const hgt = 2.15 + r() * 0.95
        const dep = 1.0 + r() * 0.22
        if (x + w > CW / 2 - (items.length ? 1.55 : 0.2)) return
        const color = PASTELS[(i + k) % PASTELS.length]
        const cover = keep(new THREE.MeshStandardMaterial({ color, roughness: 0.75 }))
        const spine = keep(new THREE.MeshStandardMaterial({ map: keep(spineTexture(p.title, color, i)), roughness: 0.7 }))
        const geo = keep(new THREE.BoxGeometry(w, hgt, dep))
        const m = new THREE.Mesh(geo, [cover, cover, pagesMat, cover, spine, cover])
        m.position.set(x + w / 2, hgt / 2, -DEPTH / 2 + 0.12 + dep / 2)
        m.rotation.y = (r() - 0.5) * 0.02
        m.castShadow = true; m.receiveShadow = true
        g.add(m)
        shelfMats.push(cover, spine)
        x += w + 0.012
      })
      // a few booklets lying flat at the right of the section, a hint of what is inside
      if (items.length) {
        for (let b = 0; b < 3; b++) {
          const col = keep(new THREE.MeshStandardMaterial({ color: PASTELS[(k + b * 2) % PASTELS.length], roughness: 0.8 }))
          const m = new THREE.Mesh(keep(new THREE.BoxGeometry(1.25, 0.1, 0.9)), [pagesMat, col, col, col, pagesMat, pagesMat])
          m.position.set(CW / 2 - 0.85 + (b - 1) * 0.06, 0.05 + b * 0.105, 0.25 + (b - 1) * 0.04)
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
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      b.tex = tex
      drawCover(c, b.p, b.i, books.length, b.kind, null)
      b.mats[2] = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 })
      b.mesh.material = b.mats
      loadImage(b.p.image).then((img) => {
        if (!img || b.dead) return
        drawCover(c, b.p, b.i, books.length, b.kind, img)
        tex.needsUpdate = true
      })
    }
    const ensureCovers = () => order.slice(0, MAX_COVERS).forEach(makeCover)

    const buildStack = (sec) => {
      const r = seeded(sec.id.length * 77 + 3)
      books = sec.items.map((p, i) => {
        const col = PASTELS[i % PASTELS.length]
        const spineMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 })
        const backMat2 = new THREE.MeshStandardMaterial({ color: '#efe9da', roughness: 0.8 })
        const plain = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.7 })
        // +x fore-edge, -x spine, +y cover (drawn on demand), -y back, +z and -z page edges
        const mats = [pagesMat, spineMat, plain, backMat2, pagesMat, pagesMat]
        const mesh = new THREE.Mesh(bookGeo, mats)
        mesh.castShadow = true; mesh.receiveShadow = true
        mesh.userData.book = true
        stack.add(mesh)
        return { p, i, kind: sec.kind, mesh, mats, slot: i, off: 0, lift: 0, rot: 0, jx: (r() - 0.5) * 0.14, jz: (r() - 0.5) * 0.12, jr: (r() - 0.5) * 0.05, covered: false, tex: null, dead: false, own: [spineMat, backMat2, plain] }
      })
      order = [...books]
      ensureCovers()
    }
    const clearStack = () => {
      books.forEach((b) => { b.dead = true; stack.remove(b.mesh); b.tex?.dispose(); b.mats[2]?.dispose(); b.own.forEach((m) => m.dispose()) })
      books = []; order = []
    }

    const place = (b) => {
      const n = Math.min(order.length || 1, SHOWN)
      const s = Math.min(b.slot, SHOWN - 1)
      const sc = clamp(SHOWN - b.slot, 0, 1)
      b.mesh.visible = sc > 0.01
      b.mesh.scale.setScalar(Math.max(sc, 0.0001))
      b.mesh.position.set(-s * 0.46 + b.off + b.jx, BT / 2 + (n - 1 - s) * (BT + 0.004) + b.lift, -s * 0.3 + b.jz)
      b.mesh.rotation.y = b.rot + b.jr
      b.mesh.rotation.z = b.off * 0.012 // leans a touch as it slides
    }

    // ============================== camera poses ==============================
    const cam = { px: 0, py: 4, pz: 16, tx: 0, ty: 1.7, tz: 0 }
    const shelfPose = () => {
      const aspect = camera.aspect
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const dist = Math.max((TOTAL_W / 2 + 0.7) / (t * aspect), 3.2 / t)
      return { px: 0, py: 2.7 + dist * 0.08, pz: dist, tx: 0, ty: 1.15, tz: 0 }
    }
    const stackPose = () => {
      const aspect = camera.aspect
      const k = Math.max(0.84, 1.2 / aspect) // narrower screens pull back
      return { px: 4.8 * k, py: 7.4 * k, pz: 8.6 * k, tx: -1.0, ty: 0.1, tz: -0.4 }
    }

    // ============================== state & interaction ==============================
    let mode = 'shelf'
    let busy = false
    let hoverK = -1
    let visible = true
    let raf = 0
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      if (!busy) Object.assign(cam, mode === 'shelf' ? shelfPose() : stackPose())
    }

    let fadeV = 1
    const setShelfFade = (v) => {
      fadeV = v
      shelfMats.forEach((m) => { m.transparent = v < 0.999; m.opacity = v })
      shelf.visible = v > 0.01
      ground.visible = v > 0.01
    }

    const setHover = (k) => {
      if (k === hoverK) return
      hoverK = k
      comps.forEach((c) => {
        const on = c.k === k && c.sec.items.length > 0
        gsap.to(c, { lift: on ? 1 : 0, glowV: on ? 1 : 0, duration: 0.5 * (reduce ? 0.02 : 1), ease: 'power3.out' })
      })
      if (k >= 0 && shelves[k].items.length) sfx.hover(k * 2 + 1)
      setUi((u) => ({ ...u, hover: k >= 0 ? k : null }))
      dom.style.cursor = k >= 0 && shelves[k].items.length ? 'pointer' : 'default'
    }

    const enter = (k) => {
      const sec = shelves[k]
      if (mode !== 'shelf' || busy || !sec?.items.length) return
      busy = true
      mode = 'stack'
      setHover(-1)
      buildStack(sec)
      stack.visible = true
      dom.style.cursor = 'grab'
      books.forEach(place)
      setUi((u) => ({ ...u, mode: 'stack', section: k, top: 0, hover: null }))
      const tl = gsap.timeline({ onComplete: () => { busy = false } })
      tl.timeScale(speed)
      tl.to(cam, { ...stackPose(), duration: 1.2, ease: 'power3.inOut' }, 0)
      const f = { v: 1 }
      tl.to(f, { v: 0, duration: 0.6, ease: 'power1.in', onUpdate: () => setShelfFade(f.v) }, 0.1)
      books.slice(0, SHOWN).reverse().forEach((b, j) => {
        tl.fromTo(b, { lift: 7 }, { lift: 0, duration: 0.65, ease: 'power2.in' }, 0.55 + j * 0.08)
      })
      sfx.open()
    }

    const back = () => {
      if (mode !== 'stack' || busy) return
      busy = true
      const tl = gsap.timeline({ onComplete: () => { clearStack(); stack.visible = false; mode = 'shelf'; dom.style.cursor = 'default'; busy = false } })
      tl.timeScale(speed)
      order.slice(0, SHOWN).forEach((b, j) => tl.to(b, { lift: 7, duration: 0.5, ease: 'power2.in' }, j * 0.06))
      tl.add(() => { shelf.visible = true; ground.visible = true; setShelfFade(0.0001) }, 0.35)
      const f = { v: 0 }
      tl.to(cam, { ...shelfPose(), duration: 1.1, ease: 'power3.inOut' }, 0.3)
      tl.to(f, { v: 1, duration: 0.7, ease: 'power1.out', onUpdate: () => setShelfFade(f.v) }, 0.6)
      setUi((u) => ({ ...u, mode: 'shelf', section: null }))
    }

    // Flip through the stack. 'next': the top booklet slides off to one side and goes under the
    // pile while the rest rise a level. 'prev': the bottom one comes in from the side and lands
    // on top while the rest sink a level. `side` is -1 (left) or 1 (right): where it moves.
    const step = (dir, side = dir === 'next' ? -1 : 1) => {
      if (mode !== 'stack' || busy || order.length < 2) return
      busy = true
      const n = order.length
      const tl = gsap.timeline({ onComplete: () => { busy = false } })
      tl.timeScale(speed)
      if (dir === 'next') {
        const t = order[0]
        order.push(order.shift())
        tl.to(t, { off: side * 5.4, lift: 0.7, rot: -side * 0.3, duration: 0.32, ease: 'power2.out' }, 0)
        tl.to(t, { slot: n - 1, duration: 0.6, ease: 'power2.inOut' }, 0.2)
        tl.to(t, { off: 0, lift: 0, rot: 0, duration: 0.45, ease: 'power2.inOut' }, 0.62)
        order.slice(0, n - 1).forEach((b, j) => tl.to(b, { slot: j, duration: 0.5, ease: 'power2.inOut' }, 0.16))
      } else {
        const t = order[n - 1]
        order.unshift(order.pop())
        gsap.set(t, { slot: -1.6, off: -side * 5.4, lift: 0.7, rot: -side * 0.3 })
        tl.to(t, { off: 0, rot: 0, duration: 0.45, ease: 'power2.out' }, 0.1)
        tl.to(t, { slot: 0, lift: 0, duration: 0.38, ease: 'power2.in' }, 0.4)
        order.slice(1).forEach((b, j) => tl.to(b, { slot: j + 1, duration: 0.5, ease: 'power2.inOut' }, 0.05))
      }
      ensureCovers()
      sfx.tick()
      setUi((u) => ({ ...u, top: books.indexOf(order[0]), swiped: true }))
    }

    // pointer: hover a shelf section; click it; in the stack, drag to flip, click the top to open
    let drag = null
    const toNdc = (e) => {
      const r = dom.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    }
    const onMove = (e) => {
      if (mode === 'shelf' && !busy) {
        toNdc(e)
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
      }
    }
    const onDown = (e) => {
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
    const onLeave = () => { if (mode === 'shelf') setHover(-1) }
    dom.addEventListener('pointermove', onMove)
    dom.addEventListener('pointerdown', onDown)
    dom.addEventListener('pointerup', onUp)
    dom.addEventListener('pointercancel', onUp)
    dom.addEventListener('pointerleave', onLeave)

    engine.current = { enter, back, step, openTop: () => order[0] && onOpenRef.current?.(order[0].p) }

    // ============================== loop ==============================
    const v3 = new THREE.Vector3()
    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (!visible) return
      camera.position.set(cam.px, cam.py, cam.pz)
      camera.lookAt(cam.tx, cam.ty, cam.tz)
      comps.forEach((c) => {
        c.g.position.z = c.lift * 0.32
        c.g.position.y = c.lift * 0.04
        c.glow.material.opacity = c.glowV * 0.5 * fadeV
      })
      if (mode === 'stack') books.forEach(place)
      // keep the section labels under their sections
      comps.forEach((c, k) => {
        const el = labelRefs.current[k]
        if (!el) return
        v3.set(CENTERS[k], -0.5, 0.75).project(camera)
        el.style.transform = `translate(calc(${((v3.x + 1) / 2) * host.clientWidth}px - 50%), ${((1 - v3.y) / 2) * host.clientHeight}px)`
      })
      renderer.render(scene, camera)
    }

    const ro = new ResizeObserver(resize)
    ro.observe(host)
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting }, { rootMargin: '120px' })
    io.observe(host)
    resize()
    setShelfFade(1)
    frame()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect(); io.disconnect()
      dom.removeEventListener('pointermove', onMove)
      dom.removeEventListener('pointerdown', onDown)
      dom.removeEventListener('pointerup', onUp)
      dom.removeEventListener('pointercancel', onUp)
      dom.removeEventListener('pointerleave', onLeave)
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
  const btn = { fontFamily: SANS, fontSize: 14, fontWeight: 500, color: INK, background: 'rgba(248,246,240,0.9)', border: `1px solid ${INK}`, padding: '8px 16px', cursor: 'pointer' }
  const round = { width: 44, height: 44, borderRadius: 22, background: 'rgba(248,246,240,0.92)', border: `1px solid ${INK}`, color: INK, cursor: 'pointer', display: 'grid', placeItems: 'center' }

  if (ui.failed) {
    return <p style={{ fontFamily: SANS, color: SOFT }}>The 3D shelf needs WebGL, which this browser has turned off.</p>
  }

  return (
    <div className="relative select-none" style={{ height: 'clamp(540px, 80vh, 780px)' }} tabIndex={0} aria-label="Project shelf"
      onKeyDown={(ev) => {
        if (ui.mode !== 'stack') return
        if (ev.key === 'ArrowLeft') { ev.preventDefault(); e.current?.step('prev', 1) }
        if (ev.key === 'ArrowRight') { ev.preventDefault(); e.current?.step('next', -1) }
        if (ev.key === 'Escape') e.current?.back()
      }}>
      <style>{`
        @keyframes bk-swipe { 0% { transform: translateX(-26px); opacity: 0 } 18% { opacity: 1 } 82% { opacity: 1 } 100% { transform: translateX(26px); opacity: 0 } }
        @keyframes bk-nudge-l { 0%,100% { transform: translateX(0) } 50% { transform: translateX(-4px) } }
        @keyframes bk-nudge-r { 0%,100% { transform: translateX(0) } 50% { transform: translateX(4px) } }
      `}</style>
      <div ref={mount} className="absolute inset-0" />

      {/* shelf: a label under each section */}
      {shelves.map((s, k) => (
        <div key={s.id} ref={(el) => { labelRefs.current[k] = el }} className="pointer-events-none absolute left-0 top-0 text-center"
          style={{ width: 'min(28vw, 260px)', opacity: ui.mode === 'shelf' ? 1 : 0, transition: 'opacity 0.4s', fontFamily: SANS }}>
          <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', color: SOFT }}>{`0${k + 1}`} · {String(s.items.length).padStart(2, '0')} {s.items.length === 1 ? 'PROJECT' : 'PROJECTS'}</p>
          <p className="mt-1" style={{ fontSize: 'clamp(15px, 1.6vw, 20px)', fontWeight: 600, letterSpacing: '-0.01em', color: INK, textDecoration: ui.hover === k ? 'underline' : 'none', textUnderlineOffset: 5 }}>{s.title}</p>
          <p className="mt-1 hidden md:block" style={{ fontSize: 13, color: SOFT }}>{s.items.length ? s.blurb : 'Nothing here yet'}</p>
        </div>
      ))}
      {ui.mode === 'shelf' && (
        <p className="pointer-events-none absolute left-0 right-0 top-2 text-center" style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: SOFT }}>
          Hover a shelf, then click to open it
        </p>
      )}

      {/* stack: back, section name, arrows, caption, swipe guide */}
      {ui.mode === 'stack' && sec && (
        <>
          <button type="button" onClick={() => e.current?.back()} style={{ ...btn, position: 'absolute', left: 0, top: 0 }}>← All shelves</button>
          <p className="pointer-events-none absolute right-0 top-2 text-right" style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: SOFT }}>{sec.title}</p>
          {sec.items.length > 1 && (
            <>
              <button type="button" aria-label="Previous project" onClick={() => e.current?.step('prev', 1)} style={{ ...round, position: 'absolute', left: 0, top: '46%' }}>
                <span style={{ animation: 'bk-nudge-l 1.6s ease-in-out infinite' }}>←</span>
              </button>
              <button type="button" aria-label="Next project" onClick={() => e.current?.step('next', -1)} style={{ ...round, position: 'absolute', right: 0, top: '46%' }}>
                <span style={{ animation: 'bk-nudge-r 1.6s ease-in-out infinite' }}>→</span>
              </button>
            </>
          )}
          <div className="absolute bottom-0 left-0 right-0 flex flex-col items-center gap-4 text-center" style={{ fontFamily: SANS }} aria-live="polite">
            {current && (
              <div>
                <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.14em', color: SOFT }}>{String(ui.top + 1).padStart(2, '0')} / {String(sec.items.length).padStart(2, '0')}{current.tags?.length ? ` · ${current.tags.slice(0, 2).join(' · ').toUpperCase()}` : ''}</p>
                <p className="mt-1" style={{ fontSize: 'clamp(20px, 2.4vw, 30px)', fontWeight: 600, letterSpacing: '-0.02em', color: INK }}>{current.title}</p>
                <button type="button" onClick={() => e.current?.openTop()} className="mt-2 text-[14px] underline underline-offset-4" style={{ fontWeight: 500 }}>Open project ↗</button>
              </div>
            )}
            {sec.items.length > 1 && (
              <div className="flex items-center gap-3 rounded-full px-5 py-2" style={{ background: 'rgba(248,246,240,0.9)', border: '1px solid rgba(31,29,26,0.25)', opacity: ui.swiped ? 0.65 : 1, transition: 'opacity 0.6s' }}>
                <span aria-hidden="true" style={{ color: SOFT }}>‹</span>
                <span aria-hidden="true" className="relative inline-block h-5 w-16">
                  <i style={{ position: 'absolute', left: '50%', top: 2, marginLeft: -8, width: 16, height: 16, borderRadius: 8, background: INK, animation: 'bk-swipe 1.9s ease-in-out infinite' }} />
                </span>
                <span aria-hidden="true" style={{ color: SOFT }}>›</span>
                <span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: INK }}>Swipe or drag to flip through</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
