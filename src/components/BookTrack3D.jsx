import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { SERIF } from '../lib/hardbound'

/*
 * The track of books beside the open book: the section's projects as a pile of hardbound books lying
 * flat, seen from the spine and a little from above and the right. The book you are reading is
 * drawn out of the pile towards you; hovering one nudges it out. Drawn in plain three.js, one rounded
 * spine, two boards and a block of pages per book, the title in gold on a canvas texture.
 *
 * World units are CSS pixels, so a book's thickness is exactly the height it takes on the page.
 */
const W = 350, L = 224, DEPTH = 120
const OFFSETS = [0, 7, -4, 9, -2, 5, -6, 3]

function spineTexture(title, color, th) {
  const w = 1024, h = Math.max(96, Math.round(th * 4.4))
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')
  g.fillStyle = color; g.fillRect(0, 0, w, h)
  // leather: fine grain and a few creases
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.06)' : 'rgba(255,240,210,.05)'
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
  // the round of the spine: bright along the upper third, dark at the foot and both edges
  const v = g.createLinearGradient(0, 0, 0, h)
  v.addColorStop(0, 'rgba(0,0,0,.34)'); v.addColorStop(0.22, 'rgba(255,255,255,.2)'); v.addColorStop(0.5, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(0,0,0,.42)')
  g.fillStyle = v; g.fillRect(0, 0, w, h)
  const gilt = (x, wd) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f2dc9a'); gr.addColorStop(0.5, '#c9a24e'); gr.addColorStop(1, '#8e6a28'); g.fillStyle = gr; g.fillRect(x, 0, wd, h) }
  for (const x of [58, 78, 946, 966]) gilt(x, 7)
  // the title, in gilt, sized to fit between the bands
  let size = Math.round(h * 0.4)
  g.textBaseline = 'middle'; g.textAlign = 'left'
  for (; size > 16; size -= 2) { g.font = `700 ${size}px ${SERIF}`; if (g.measureText(title).width < 800) break }
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 3; g.shadowOffsetY = 2
  const tg = g.createLinearGradient(0, h * 0.3, 0, h * 0.7); tg.addColorStop(0, '#f6e3a4'); tg.addColorStop(1, '#c9a24e')
  g.fillStyle = tg; g.fillText(title, 120, h / 2 + 1, 800)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

function trackSize(n, spineH, gap) { return { w: W, h: Math.ceil(n * (spineH + gap) + 56) } }

function build(canvas, items, colors, th, gap, handlers) {
  let gl
  try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }) } catch { return null }
  const N = items.length, pitch = th + gap, H = trackSize(N, th, gap).h
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(W, H, false)
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  // a slightly turned, slightly raised view, drawn without perspective so every spine stays legible
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 4000)
  const yaw = 0.3, tilt = 0.2, d = 1500
  cam.position.set(Math.sin(yaw) * Math.cos(tilt) * d, Math.sin(tilt) * d, Math.cos(yaw) * Math.cos(tilt) * d)
  cam.lookAt(0, 0, 0)
  scene.add(new THREE.HemisphereLight('#fff6e6', '#6b5a48', 1.25))
  const sun = new THREE.DirectionalLight('#fff0d6', 2.4); sun.position.set(-260, 520, 760); sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; sun.shadow.radius = 4
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: H / 2 + 100, bottom: -H / 2 - 100, near: 100, far: 2400 })
  scene.add(sun)

  const owned = []; const own = (x) => { owned.push(x); return x }
  const pages = (() => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 64
    const g = c.getContext('2d')
    for (let y = 0; y < 64; y++) { g.fillStyle = y % 4 < 2 ? '#f7efd9' : '#d9c9a2'; g.fillRect(0, y, 8, 1) }
    const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace
    return t
  })()
  const pagesMat = own(new THREE.MeshStandardMaterial({ map: pages, roughness: 0.95 }))

  const bulge = th * 0.42, lift = th * 0.07
  const books = items.map((p, n) => {
    const color = colors[n % colors.length]
    const tex = own(spineTexture(p.title, color, th))
    const spineMat = own(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.08, side: THREE.DoubleSide }))
    const boardMat = own(new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05 }))
    // the rounded spine: length along x, thickness along y, bulging towards +z, with raised bands
    const U = 60, V = 14, pos = [], uv = [], ix = []
    for (let r = 0; r <= U; r++) for (let j = 0; j <= V; j++) {
      const u = r / U, w = (j / V) * 2 - 1, ang = w * 1.25
      const band = [58, 78, 946, 966].reduce((s, b) => s + lift * Math.exp(-((((u * 1024) - b - 3) / 5) ** 4)), 0)
      pos.push((u - 0.5) * L, (Math.sin(ang) / Math.sin(1.25)) * (th / 2), 0.5 + (Math.cos(ang) - Math.cos(1.25)) * bulge + band * (1 - w ** 6))
      uv.push(u, j / V)
      if (r < U && j < V) { const q = r * (V + 1) + j, q2 = q + V + 1; ix.push(q, q2, q + 1, q2, q2 + 1, q + 1) }
    }
    const geo = own(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals()
    const root = new THREE.Group()
    root.add(new THREE.Mesh(geo, spineMat))
    const bd = Math.max(2, th * 0.09)
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(own(new THREE.BoxGeometry(L, bd, DEPTH)), boardMat)
      b.position.set(0, s * (th / 2 - bd / 2), -DEPTH / 2); root.add(b)
    }
    const block = new THREE.Mesh(own(new THREE.BoxGeometry(L - 8, th - bd * 2 - 0.5, DEPTH - 6)), pagesMat)
    block.position.set(0, 0, -DEPTH / 2 - 2); root.add(block)
    root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.n = n } })
    const baseX = OFFSETS[n % OFFSETS.length] * 0.7
    root.position.set(baseX, (N - 1 - n) * pitch - ((N - 1) * pitch) / 2, 0)
    root.rotation.y = [0.012, -0.01, 0.015, -0.006][n % 4]
    scene.add(root)
    return { root, baseX, x: 0, z: 0 }
  })

  let active = 0, hover = -1, raf = 0, dead = false
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches
  const frame = () => {
    raf = 0
    let moving = false
    books.forEach((b, n) => {
      const tx = n === active ? 30 : n === hover ? 8 : 0, tz = n === active ? 46 : n === hover ? 14 : 0
      b.x += still ? tx - b.x : (tx - b.x) * 0.2; b.z += still ? tz - b.z : (tz - b.z) * 0.2
      if (Math.abs(tx - b.x) > 0.2 || Math.abs(tz - b.z) > 0.2) moving = true; else { b.x = tx; b.z = tz }
      b.root.position.x = b.baseX + b.x; b.root.position.z = b.z
    })
    gl.render(scene, cam)
    if (moving && !dead) raf = requestAnimationFrame(frame)
  }
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame) }

  const ray = new THREE.Raycaster(), pt = new THREE.Vector2()
  const pick = (e) => {
    const r = canvas.getBoundingClientRect()
    pt.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2)
    ray.setFromCamera(pt, cam)
    const hit = ray.intersectObjects(books.map((b) => b.root), true)[0]
    return hit ? hit.object.userData.n : -1
  }
  const move = (e) => { const n = pick(e); if (n !== hover) { hover = n; canvas.style.cursor = n >= 0 ? 'pointer' : 'default'; wake() } }
  const leave = () => { hover = -1; canvas.style.cursor = 'default'; wake() }
  const click = (e) => { const n = pick(e); if (n >= 0) handlers.pick(n) }
  canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerleave', leave); canvas.addEventListener('click', click)

  frame()
  return {
    setActive(n) { active = n; wake() },
    destroy() {
      dead = true; cancelAnimationFrame(raf)
      canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('click', click)
      owned.forEach((o) => o.dispose?.()); gl.dispose()
    },
  }
}

export default function BookTrack3D({ items, colors, active, thickness, gap, onPick }) {
  const canvas = useRef(null), api = useRef(null), pickRef = useRef(onPick)
  pickRef.current = onPick
  useEffect(() => {
    api.current = build(canvas.current, items, colors, thickness, gap, { pick: (n) => pickRef.current(n) })
    api.current?.setActive(active)
    return () => { api.current?.destroy(); api.current = null }
    // rebuilt when the set of books or their size changes; `active` is applied below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, colors, thickness, gap])
  useEffect(() => { api.current?.setActive(active) }, [active])
  const { h } = trackSize(items.length, thickness, gap)
  return <canvas ref={canvas} aria-hidden="true" style={{ width: '100%', maxWidth: W, aspectRatio: `${W} / ${h}`, display: 'block' }} />
}
