import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { sound } from '../lib/sound'
import { music } from '../lib/music'
import { SANS } from '../lib/fonts'

/*
 * The front door of the site: a closed, hardbound book on a bare page, nudging its cover as if it
 * wants to be opened. The visitor opens it (with sound, or quietly: the click is also the
 * browser's permission to play sound), the cover swings back, the camera dives into the first
 * page, and the page fades into the introduction.
 */
const SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif'
const GILT_A = '#f4dc92', GILT_B = '#b88a38'
const LEATHER = '#5b2430'
const TITLE = ['The Curious', 'Compendium']

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
let seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const gilt = (g, y0, y1) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, GILT_A); q.addColorStop(1, GILT_B); return q }
const spaced = (g, text, x, y, gap) => { // centred text with extra letter spacing
  const w = [...text].reduce((a, c) => a + g.measureText(c).width + gap, -gap)
  let X = x - w / 2; g.textAlign = 'left'; for (const c of text) { g.fillText(c, X, y); X += g.measureText(c).width + gap }
}
const P = (g, d, fill) => { const p = new Path2D(d); fill ? g.fill(p) : g.stroke(p) }

function leather(w, h, draw) {
  const [c, g] = mk(w, h)
  g.fillStyle = LEATHER; g.fillRect(0, 0, w, h)
  for (let i = 0; i < (w * h) / 150; i++) { const d = rnd() < 0.5; g.fillStyle = d ? 'rgba(0,0,0,.08)' : 'rgba(255,230,200,.05)'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 3, 0, 7); g.fill() }
  const e = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7); e.addColorStop(0, 'rgba(255,230,200,.1)'); e.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = e; g.fillRect(0, 0, w, h)
  g.lineCap = g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = gilt(g, 0, h); draw(g)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
const coverTex = () => leather(720, 1040, (g) => {
  g.lineWidth = 7; g.strokeRect(50, 46, 620, 948); g.lineWidth = 2.5; g.strokeRect(68, 64, 584, 912); g.strokeRect(112, 108, 496, 824)
  for (const [x, y, r] of [[92, 88, 0], [628, 88, 1], [628, 952, 2], [92, 952, 3]]) {
    g.save(); g.translate(x, y); g.rotate((r * Math.PI) / 2); g.lineWidth = 4
    P(g, 'M24 24C40 110 100 60 74 40S36 90 120 130M24 24C110 40 60 100 40 74S90 36 130 120'); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.restore()
  }
  g.font = `600 26px ${SERIF}`; spaced(g, 'VOLUME  I', 360, 170, 9)
  g.textAlign = 'center'; g.font = `italic 700 78px ${SERIF}`; g.fillText(TITLE[0], 360, 292, 480); g.font = `700 86px ${SERIF}`; g.fillText(TITLE[1], 360, 384, 500)
  // a compass rose
  g.save(); g.translate(360, 562); g.lineWidth = 3; for (const r of [128, 112]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke() }
  for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, big = i % 2 === 0, r1 = big ? 120 : 80; g.beginPath(); g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke() }
  P(g, 'M0-118L16-16L118 0L16 16L0 118L-16 16L-118 0L-16-16Z', 1); g.restore()
  // "A collection of works, wonders, and little adventures by Desiree Soronio."
  g.textAlign = 'center'; g.font = `italic 27px ${SERIF}`
  g.fillText('A collection of works, wonders,', 360, 722); g.fillText('and little adventures by', 360, 758)
  g.font = `600 30px ${SERIF}`; spaced(g, 'DESIREE  SORONIO', 360, 812, 7)
})
const spineTex = () => leather(256, 1024, (g) => {
  for (const y of [90, 130, 500, 540, 900, 940]) { g.lineWidth = y === 500 || y === 540 ? 4 : 3; g.beginPath(); g.moveTo(14, y); g.lineTo(242, y); g.stroke() }
  g.save(); g.translate(128, 320); g.scale(0.9, 0.9); P(g, 'M0-46L11-11L46 0L11 11L0 46L-11 11L-46 0L-11-11Z', 1); g.restore()
  g.save(); g.translate(128, 720); g.scale(0.9, 0.9); P(g, 'M0-46L11-11L46 0L11 11L0 46L-11 11L-46 0L-11-11Z', 1); g.restore()
})
// The pages inside are blank and the exact colour of the site's paper, so that when the camera has
// dived into the page and it fills the screen, there is nothing to tell it from the page behind.
const PAPER = '#f1f0ea'
const blankPage = () => {
  const [c, g] = mk(512, 512); g.fillStyle = PAPER; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,110,90,${rnd() * 0.014})`; g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 6, 1.5) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

// a little leather-and-paper sound on opening: the creak of the spine, a hush of pages, a soft thud
function openSound() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    const ctx = new AC(); ctx.resume?.()
    const noise = (dur) => { const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s }
    const at = ctx.currentTime
    const creak = noise(1.3), f = ctx.createBiquadFilter(), gA = ctx.createGain()
    f.type = 'bandpass'; f.Q.value = 7; f.frequency.setValueAtTime(260, at); f.frequency.exponentialRampToValueAtTime(820, at + 1.2)
    gA.gain.setValueAtTime(0.0001, at); gA.gain.exponentialRampToValueAtTime(0.16, at + 0.25); gA.gain.exponentialRampToValueAtTime(0.0001, at + 1.3)
    creak.connect(f).connect(gA).connect(ctx.destination); creak.start(at)
    // pages: two smooth, soft sweeps, like a page turning slowly through the air as the cover swings
    // over and again as the camera dives in. Soft noise (the harsh top end taken off), a gentle band
    // that glides upward, and a smooth bell-shaped loudness with no chop and no click.
    const softNoise = (dur) => { // pinkish: each sample leans on the last, so it is round rather than hissy
      const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0); let last = 0
      for (let i = 0; i < d.length; i++) { last = last * 0.82 + (Math.random() * 2 - 1) * 0.18; d[i] = last * 3.2 }
      const s = ctx.createBufferSource(); s.buffer = b; return s
    }
    const bell = new Float32Array(64).map((_, i) => Math.pow(Math.sin((i / 63) * Math.PI), 2))
    const sweep = (when, dur, level, from, to) => {
      const n = softNoise(dur + 0.1), bp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain()
      bp.type = 'bandpass'; bp.Q.value = 0.7
      bp.frequency.setValueAtTime(from, when); bp.frequency.exponentialRampToValueAtTime(to, when + dur)
      lp.type = 'lowpass'; lp.frequency.value = 3200
      g.gain.setValueAtTime(0, when); g.gain.setValueCurveAtTime(bell.map((v) => v * level), when, dur)
      n.connect(bp).connect(lp).connect(g).connect(ctx.destination); n.start(when)
    }
    sweep(at + 0.9, 0.7, 0.2, 650, 2100)
    sweep(at + 1.8, 0.55, 0.16, 800, 2300)
    const o = ctx.createOscillator(), og = ctx.createGain()
    o.frequency.setValueAtTime(110, at + 1.3); o.frequency.exponentialRampToValueAtTime(42, at + 1.55); og.gain.setValueAtTime(0.0001, at + 1.3); og.gain.exponentialRampToValueAtTime(0.3, at + 1.32); og.gain.exponentialRampToValueAtTime(0.0001, at + 1.7)
    o.connect(og).connect(ctx.destination); o.start(at + 1.3); o.stop(at + 1.8)
    setTimeout(() => ctx.close?.(), 3200)
  } catch { /* no audio available */ }
}

export default function BookGate({ onOpen, onDone }) {
  const wrap = useRef(null), canvas = useRef(null), api = useRef(null)
  const [webgl, setWebgl] = useState(true)
  const [opening, setOpening] = useState(false)
  const [ask, setAsk] = useState(false) // the sound prompt, shown once the book is clicked
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = '' }
  }, [])

  useEffect(() => {
    const cv = canvas.current
    let gl
    try { gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }) } catch { queueMicrotask(() => setWebgl(false)); return undefined }
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap
    seed = 11
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60), rad = Math.PI / 180
    const [ec, eg] = mk(512, 256)
    const eq = eg.createLinearGradient(0, 0, 0, 256); eq.addColorStop(0, '#fff3d6'); eq.addColorStop(0.45, '#a98a5c'); eq.addColorStop(0.55, '#5a3f28'); eq.addColorStop(1, '#2a1c14'); eg.fillStyle = eq; eg.fillRect(0, 0, 512, 256)
    for (const [x, y, w, h] of [[30, 50, 70, 80], [170, 30, 90, 60], [330, 60, 50, 80], [430, 40, 60, 90]]) { eg.fillStyle = '#fffdf4'; eg.fillRect(x, y, w, h) }
    const env = new THREE.CanvasTexture(ec); env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace; scene.environment = env
    scene.add(new THREE.HemisphereLight('#fff6e6', '#8a7a64', 0.5))
    const sun = new THREE.DirectionalLight('#fff0d6', 2.1); sun.position.set(-4, 7, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; scene.add(sun)

    const owned = []
    const own = (x) => { owned.push(x); return x }
    // paper grain for the leather
    const [gc, gx] = mk(256, 256); gx.fillStyle = '#808080'; gx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 5000; i++) { gx.strokeStyle = `rgba(${rnd() < 0.5 ? 0 : 255},0,0,.12)`; const x = rnd() * 256, y = rnd() * 256, a = rnd() * 6.3; gx.beginPath(); gx.moveTo(x, y); gx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); gx.stroke() }
    const grain = own(new THREE.CanvasTexture(gc)); grain.wrapS = grain.wrapT = THREE.RepeatWrapping
    const lm = (map) => own(new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : LEATHER, map, roughness: 0.62, metalness: 0.2, bumpMap: grain, bumpScale: 0.8, envMapIntensity: 0.9 }))
    const cover = own(coverTex()), spineT = own(spineTex()), tp = own(blankPage())
    const outer = lm(cover), plain = lm(null), inner = own(new THREE.MeshBasicMaterial({ map: tp }))
    const [lc, lg] = mk(64, 64); for (let i = 0; i < 64; i++) { const s = (205 + rnd() * 42) | 0; lg.fillStyle = `rgb(${s},${s - 14},${s - 48})`; lg.fillRect(0, i, 64, 1) }
    const lines = own(new THREE.CanvasTexture(lc)); lines.colorSpace = THREE.SRGBColorSpace
    const edge = own(new THREE.MeshStandardMaterial({ map: lines, roughness: 0.9 }))
    const gold = own(new THREE.MeshStandardMaterial({ color: '#e9c46a', metalness: 1, roughness: 0.34 }))

    const W = 2.5, H = 3.5, T = 0.85, B = 0.07
    const book = new THREE.Group(); scene.add(book)
    const part = (geo, mat) => { const m = new THREE.Mesh(own(geo), mat); m.castShadow = m.receiveShadow = true; return m }
    // back board and spine
    const back = part(new THREE.BoxGeometry(W, H, B), [plain, plain, plain, plain, inner, outer]); back.position.set(W / 2, 0, -T / 2 + B / 2); book.add(back)
    const spine = part(new THREE.CylinderGeometry(T / 2, T / 2, H, 28, 1, true, Math.PI, Math.PI), own(new THREE.MeshStandardMaterial({ color: '#ffffff', map: spineT, roughness: 0.62, metalness: 0.2, bumpMap: grain, bumpScale: 0.8, side: THREE.DoubleSide })))
    spine.scale.x = 0.6; book.add(spine)
    // the page block, with its title page on the front
    const block = part(new THREE.BoxGeometry(W - 0.14, H - 0.14, T - 2 * B - 0.02), [edge, edge, gold, gold, edge, edge]); block.position.set((W - 0.14) / 2 + 0.05, 0, 0); book.add(block)
    const tpage = new THREE.Mesh(own(new THREE.PlaneGeometry(W - 0.15, H - 0.15)), own(new THREE.MeshBasicMaterial({ map: tp }))); tpage.position.set((W - 0.14) / 2 + 0.05, 0, (T - 2 * B - 0.02) / 2 + 0.003); book.add(tpage)
    // the front board, hinged on the spine
    const hinge = new THREE.Group(); hinge.position.set(0, 0, T / 2 - B / 2); book.add(hinge)
    const front = part(new THREE.BoxGeometry(W, H, B), [plain, plain, plain, plain, outer, inner]); front.position.x = W / 2; hinge.add(front)
    // a soft shadow on the "table" under the floating book
    const [sc, sg] = mk(128, 128); const sgr = sg.createRadialGradient(64, 64, 4, 64, 64, 62); sgr.addColorStop(0, 'rgba(40,28,16,.5)'); sgr.addColorStop(1, 'rgba(40,28,16,0)'); sg.fillStyle = sgr; sg.fillRect(0, 0, 128, 128)
    const shTex = own(new THREE.CanvasTexture(sc)); const shadow = new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), own(new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }))); scene.add(shadow)

    const S = { open: 0, hover: 0, face: 0, dive: 0, t: 0, px: 0, py: 0 }
    let dist = 10, distEnd = 3, raf = 0, last = 0, dead = false
    const fit = () => {
      const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return
      gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(r.width, r.height, false); cam.aspect = r.width / r.height
      const t = Math.tan((cam.fov / 2) * rad); dist = Math.max(2.45 / t, 1.95 / (t * cam.aspect))
      // the dive ends close enough that only the right-hand page is in view: its left edge, the
      // spine and the cover are all outside the screen, so the last frame is blank paper
      distEnd = Math.min(dist * 0.3, 0.92 / (t * cam.aspect)); cam.updateProjectionMatrix()
    }
    const ease = (x) => x * x * (3 - 2 * x)
    const frame = (now) => {
      raf = requestAnimationFrame(frame); if (dead) return
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; S.t += dt
      const t = S.t, calm = reduce ? 0 : 1
      // "knock knock": now and then the cover lifts and drops twice, like it wants out
      const p = (t % 3.8) - 2.5, knock = !S.open && p > 0 && p < 1.6 ? Math.max(0, Math.sin(p * Math.PI * 2.4)) * Math.exp(-p * 1.6) : 0
      const ang = (knock * 15 * calm + S.hover * 22 + S.open * 163) * rad
      hinge.rotation.y = -ang
      const f = ease(S.face)
      book.rotation.y = THREE.MathUtils.lerp(0.5 + Math.sin(t * 0.6) * 0.07 * calm + S.px * 0.14, 0, f)
      book.rotation.x = THREE.MathUtils.lerp(-0.1 + S.py * 0.07, 0, f)
      book.position.x = -W / 2 + (W / 2) * ease(S.open)
      book.position.y = Math.sin(t * 1.3) * 0.08 * calm * (1 - f)
      shadow.position.set(book.position.x + (W / 2) * (1 - ease(S.open)), -H / 2 - 0.4, 0); const sh = 1 - Math.sin(t * 1.3) * 0.06 * calm; shadow.scale.set(W * 1.9 * sh, 1, T * 4.6 * sh)
      const d = THREE.MathUtils.lerp(dist, distEnd, ease(S.dive))
      const cx = THREE.MathUtils.lerp(0, (W - 0.14) / 2 + 0.05, ease(S.dive)), cy = 0; cam.position.set(cx, cy + 0.15, d); cam.lookAt(cx, cy, 0)
      gl.render(scene, cam)
    }
    const ray = new THREE.Raycaster(), pt = new THREE.Vector2()
    const move = (e) => {
      const r = cv.getBoundingClientRect(); pt.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2)
      S.px = pt.x; S.py = pt.y
      if (api.current?.busy) return
      ray.setFromCamera(pt, cam); const over = ray.intersectObject(book, true).length > 0
      cv.style.cursor = over ? 'pointer' : 'default'
      gsap.to(S, { hover: over ? 1 : 0, duration: 0.45, ease: 'power2.out', overwrite: 'auto' })
    }
    const click = (e) => { if (api.current?.busy) return; move(e); ray.setFromCamera(pt, cam); if (ray.intersectObject(book, true).length) setAsk(true) }
    cv.addEventListener('pointermove', move); cv.addEventListener('click', click)
    const ro = new ResizeObserver(fit); ro.observe(cv); fit()
    raf = requestAnimationFrame(frame)

    api.current = {
      busy: false,
      // the whole sequence: cover back, turn to face us, dive into the page, fade into the intro
      open(withSound) {
        if (this.busy) return
        this.busy = true; setOpening(true)
        sound.setMuted(!withSound)
        if (withSound) openSound()
        music.start() // (it stays silent if sound is off, and starts if it is switched on later)
        // the introduction starts only when the page behind is revealed
        const fade = () => { onOpen?.(); gsap.to(wrap.current, { opacity: 0, duration: 0.9, ease: 'power1.inOut', onComplete: () => onDone?.() }) }
        if (reduce) { fade(); return }
        gsap.timeline()
          .to(S, { hover: 0, duration: 0.2 }, 0)
          .to(S, { open: 1, duration: 1.5, ease: 'power2.inOut' }, 0)
          .to(S, { face: 1, duration: 1.6, ease: 'power2.inOut' }, 0.1)
          .to(S, { dive: 1, duration: 1.3, ease: 'power2.in' }, 1.5)
          .add(fade, 2.75)
      },
    }
    return () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); cv.removeEventListener('pointermove', move); cv.removeEventListener('click', click); gsap.killTweensOf(S)
      owned.forEach((o) => o.dispose?.())
      scene.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose?.()) })
      env.dispose(); gl.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const go = (withSound) => api.current ? api.current.open(withSound) : (onOpen?.(), sound.setMuted(!withSound), onDone?.())
  const HAND = "'Kaushan Script', 'Brush Script MT', cursive"
  const btn = { fontFamily: SANS, fontSize: 15, fontWeight: 500, padding: '12px 22px' } // the buttons stay in the site's plain modern type
  return (
    <div ref={wrap} role="dialog" aria-modal="true" aria-label="Open the book to enter the site" className="fixed inset-0" style={{ zIndex: 100, background: 'radial-gradient(circle at 50% 46%, #f3f2ed 0%, #ebeae3 100%)' }}>
      <style>{'@keyframes bg-pop { from { opacity: 0; transform: translateY(14px) scale(.97) } to { opacity: 1; transform: none } } @media (prefers-reduced-motion: reduce) { [role=alertdialog] { animation: none !important } }'}</style>
      {webgl && <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />}
      {/* the book is all there is until it is clicked; this button is its keyboard door */}
      <button type="button" aria-label="Open the book" onClick={() => setAsk(true)} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-[#1f1d1a]" style={{ width: 'min(46vh, 70vw)', height: '78vh', opacity: 0 }} onFocus={(e) => { e.currentTarget.style.opacity = 1; e.currentTarget.style.background = 'transparent' }} onBlur={(e) => { e.currentTarget.style.opacity = 0 }} />
      {ask && !opening && (
        <div className="absolute inset-0 grid place-items-center p-6" style={{ background: 'rgba(235,233,225,0.62)', backdropFilter: 'blur(3px)' }} onClick={() => setAsk(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="gate-q" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === 'Escape' && setAsk(false)}
            className="relative w-full max-w-md" style={{ filter: 'drop-shadow(0 22px 30px rgba(31,29,26,0.32))', animation: 'bg-pop 0.35s cubic-bezier(.2,.8,.2,1) both', transform: 'rotate(-0.6deg)' }}>
            {/* the sheet: a pale fibrous rim under the paper itself, both roughened into a torn edge */}
            <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
              <filter id="torn-rim" x="-5%" y="-8%" width="110%" height="116%">
                <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="5" seed="12" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="22" xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <filter id="torn-paper" x="-5%" y="-8%" width="110%" height="116%" colorInterpolationFilters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="5" seed="12" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="12" xChannelSelector="R" yChannelSelector="G" result="d" />
                <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="g" />
                <feColorMatrix in="g" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.28  0.55 0 0 0 -0.2" result="speck" />
                <feComposite in="speck" in2="d" operator="in" result="s2" />
                <feMerge><feMergeNode in="d" /><feMergeNode in="s2" /></feMerge>
              </filter>
            </svg>
            <div aria-hidden="true" className="absolute" style={{ inset: -7, background: '#fffdf6', filter: 'url(#torn-rim)' }} />
            <div aria-hidden="true" className="absolute inset-0" style={{ background: '#f6f0e1', filter: 'url(#torn-paper)' }} />
            <div className="relative px-7 py-11 text-center">
              {/* written out like a pirate's note, in an inky hand */}
              <p id="gate-q" style={{ fontFamily: HAND, fontSize: 'clamp(30px, 3.6vw, 42px)', lineHeight: 1.15, color: '#2b1d16' }}>Ahoy! Open it with sound?</p>
              <p className="mt-3" style={{ fontFamily: HAND, fontSize: 'clamp(17px, 1.9vw, 21px)', lineHeight: 1.45, color: '#3d2c1c' }}>Me ship be full o' pencil scratches and soft chimes. Ye can change yer mind with the sound switch whenever ye like.</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button type="button" autoFocus onClick={() => go(true)} className="glass-btn glass-btn-dark" style={btn}>Aye, with sound</button>
                <button type="button" onClick={() => go(false)} className="glass-btn" style={btn}>Nay, in silence</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
