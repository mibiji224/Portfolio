// Interactive watercolor trail for the cursor (or a finger). Same recipe as the name's
// watercolor drops (see watercolor.js): each drop is a stack of translucent, slightly
// different blobs, so it is dense in the middle and feathery at the rim, and a shader
// darkens the rim and adds paper granulation. Here the drops are laid down along the
// pointer's path and bloom outward. They stay untouched until the cursor is about an inch
// past them; then each one bleeds out slowly, the way pigment does on wet paper: it keeps
// creeping outward, pushes feathery fingers into the paper, empties in the middle and leaves
// a soft ring, and melts away. (A plain opacity fade would look like a ghost.)
//
// The canvas is composited with mix-blend-mode: multiply by the component, so the paint
// sits INTO the paper (the paper's texture shows through it) rather than on top of it.
import gsap from 'gsap'

const rand = gsap.utils.random
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

const PALETTE = [
  [255, 158, 201], // pink
  [255, 192, 154], // peach
  [255, 229, 143], // butter
  [159, 230, 196], // mint
  [156, 205, 255], // sky
  [195, 169, 255], // lavender
  [227, 176, 255], // lilac
]

const VERT = `attribute vec2 p; varying vec2 uv;
void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`

const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D uPig;
uniform vec2 uTexel;
uniform float uScale;
uniform vec2 uCss;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  // Wet paint does not spread in smooth circles: the water finds its way along the paper's
  // fibres in ragged fronts. Warping where we read the pigment from, with two scales of
  // noise, turns soft blurred edges into that feathery, branching bleed.
  vec2 css = uv * uCss;
  vec2 w1 = vec2(vnoise(css * 0.03 + 3.0), vnoise(css * 0.03 + 17.0)) - 0.5;
  vec2 w2 = vec2(vnoise(css * 0.1 + 5.0), vnoise(css * 0.1 + 29.0)) - 0.5;
  vec2 q = uv + (w1 * 22.0 + w2 * 8.0) / uCss;

  vec3 pig = texture2D(uPig, q).rgb;
  vec2 d = uTexel * 1.6;
  vec3 gx = texture2D(uPig, q + vec2(d.x, 0.0)).rgb - texture2D(uPig, q - vec2(d.x, 0.0)).rgb;
  vec3 gy = texture2D(uPig, q + vec2(0.0, d.y)).rgb - texture2D(uPig, q - vec2(0.0, d.y)).rgb;
  float rim = clamp(length(vec3(length(gx), length(gy), 0.0)) * 4.0, 0.0, 1.0);

  vec2 fc = gl_FragCoord.xy / uScale; // css pixels, so the grain matches the paper
  float tooth = 0.45 * vnoise(fc * 0.5) + 0.4 * vnoise(fc * 1.0 + 4.0) + 0.15 * vnoise(fc * 0.14 + 7.0);

  vec3 amount = 1.0 - pig;
  amount *= 0.82 + 0.4 * tooth;   // granulation
  amount *= 1.0 + rim * 1.1;      // dark rim where the drop dried
  gl_FragColor = vec4(1.0 - amount, 1.0);
}`

const compile = (gl, type, src) => {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}

const BLOOM = 0.4 // seconds a drop takes to spread
const TAIL = 96 // px (about an inch): paint stays put until the cursor is this far past it
const DISSOLVE = 5.5 // seconds a patch then takes to bleed out and vanish, slow like wet paper
const IDLE = 0.6 // seconds without movement before the whole stroke starts to dissolve
const MAX_DROPS = 650 // the oldest are already almost gone, so dropping them is invisible
const SPACING = 7 // px between drops along the path
const N = 22 // vertices per blob
const LAYERS = 6
const SCALE = 0.75 // render resolution relative to css pixels (soft paint does not need more)

const smoothNoise = () => {
  const h = [1, 2, 3, 5].map((k) => ({ k, a: rand(0.02, 0.1) / Math.sqrt(k), p: rand(0, 6.283) }))
  return (th) => h.reduce((s, q) => s + q.a * Math.sin(q.k * th + q.p), 0)
}

const colourAt = (t) => {
  // slide smoothly along the palette as the trail gets longer
  const i = Math.floor(t) % PALETTE.length
  const f = t - Math.floor(t)
  const a = PALETTE[i], b = PALETTE[(i + 1) % PALETTE.length]
  return a.map((v, k) => Math.round(v + (b[k] - v) * f))
}

/** @param {HTMLCanvasElement} canvas  fixed, full-viewport, pointer-events: none */
export function createWatercolorTrail(canvas) {
  const pig = document.createElement('canvas')
  const ctx = pig.getContext('2d')
  // drops that are dissolving are drawn apart, then blurred onto the main canvas: the
  // later in the dissolve, the softer. (Safari ignores ctx.filter and just skips the blur.)
  const soft = [0, 1, 2, 3].map(() => {
    const c = document.createElement('canvas')
    return { c, ctx: c.getContext('2d') }
  })
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false })

  const prog = gl.createProgram()
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  const tex = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(prog, 'uPig'), 0)
  const uTexel = gl.getUniformLocation(prog, 'uTexel')
  gl.uniform1f(gl.getUniformLocation(prog, 'uScale'), SCALE)
  const uCss = gl.getUniformLocation(prog, 'uCss')

  let W = 0, H = 0
  const resize = () => {
    W = window.innerWidth
    H = window.innerHeight
    canvas.width = pig.width = Math.max(2, Math.round(W * SCALE))
    canvas.height = pig.height = Math.max(2, Math.round(H * SCALE))
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    soft.forEach((t) => {
      t.c.width = pig.width
      t.c.height = pig.height
      t.ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    })
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(uTexel, 1 / pig.width, 1 / pig.height)
    gl.uniform2f(uCss, W, H)
    // The canvas is opaque and multiplied into the page, and a fresh (or just-resized)
    // WebGL canvas is BLACK, which would multiply the whole page to black. Keep it white.
    gl.clearColor(1, 1, 1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }
  resize()

  // ---- drops ---------------------------------------------------------------
  let drops = []
  let hue = rand(0, PALETTE.length) // where on the palette the trail currently is
  let last = null // last pointer position
  let running = false
  let travelled = 0 // total path length the pointer has painted so far, px
  let lastMove = 0 // when the pointer last moved, seconds

  const spawn = (x, y, big, speed) => {
    const base = smoothNoise()
    const R = big ? rand(46, 72) : rand(17, 21) + clamp(speed, 0, 3) * 2
    drops.push({
      x: x + rand(-4, 4), y: y + rand(-4, 4), R,
      color: colourAt(hue), born: performance.now() / 1000, at: travelled, t0: null, dry: 0,
      // every patch gets its own trigger distance and pace, so there is no clean line of
      // fading paint trailing the cursor at a fixed distance
      tail: TAIL + rand(-45, 55), stagger: rand(0, 0.5), dur: DISSOLVE * rand(0.85, 1.35),
      // where the water will carry pigment out in feathery fingers as it bleeds
      bleed: Array.from({ length: N }, () => Math.pow(Math.random(), 2.2)),
      layers: Array.from({ length: LAYERS }, () => {
        const extra = smoothNoise()
        return {
          scale: rand(0.72, 1.06),
          alpha: big ? rand(0.1, 0.16) : rand(0.075, 0.105),
          bleed: Array.from({ length: N }, () => 0.6 * Math.pow(Math.random(), 2)),
          shape: Array.from({ length: N }, (_, k) => {
            const th = (k / N) * 6.283
            return 1 + base(th) * 1.6 + extra(th) * 1.2 + rand(-0.03, 0.03)
          }),
        }
      }),
      flecks: Array.from({ length: big ? Math.floor(rand(5, 10)) : Math.floor(rand(0, 3)) }, () => ({
        a: rand(0, 6.283), d: rand(1.05, 1.55), r: rand(1.2, big ? 5 : 3),
      })),
    })
    if (drops.length > MAX_DROPS) drops.shift()
  }

  const drawDrop = (c, d, age, dry) => {
    const g = clamp(age / BLOOM, 0, 1)
    const e = 1 - Math.pow(1 - g, 3) // fast on contact, then slows as the paper drinks it
    const spread = 1 - Math.pow(1 - dry, 1.6) // creeps outward, slowing as the paper drinks the water
    const fingers = Math.pow(spread, 1.25) // the feathery bleed lags behind the body of the wash
    const late = clamp((dry - 0.3) / 0.7, 0, 1)
    const life = 1 - 0.35 * dry - 0.65 * late * late * (3 - 2 * late) // thins slowly, then the last of it lets go
    const r = d.R * e * (1 + 1.5 * spread)
    if (r < 0.5 || life <= 0.004) return
    const [cr, cg, cb] = d.color
    for (const L of d.layers) {
      // pigment is carried to the edge: the middle empties first and a soft ring is left
      const lifeL = L.scale < 0.88 ? Math.pow(life, 1 + 1.4 * spread) : life
      c.fillStyle = `rgba(${cr},${cg},${cb},${L.alpha * lifeL})`
      c.beginPath()
      // the outer, thinner layers drift furthest, so the edge dissolves outward
      const drift = 1 + 0.4 * spread * (1.15 - L.scale)
      const pt = (k) => {
        const kk = ((k % N) + N) % N
        const th = (kk / N) * 6.283
        const rr = r * L.scale * L.shape[kk] * drift * (1 + 1.7 * fingers * (0.7 * d.bleed[kk] + L.bleed[kk]))
        return [d.x + Math.cos(th) * rr, d.y + Math.sin(th) * rr]
      }
      const first = pt(0), second = pt(1)
      c.moveTo((first[0] + second[0]) / 2, (first[1] + second[1]) / 2)
      for (let k = 1; k <= N; k++) {
        const a = pt(k), b = pt(k + 1)
        c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
      }
      c.closePath()
      c.fill()
    }
    if (e > 0.7 && d.flecks.length) {
      c.fillStyle = `rgba(${cr},${cg},${cb},${0.32 * life})`
      for (const f of d.flecks) {
        c.beginPath()
        c.arc(d.x + Math.cos(f.a) * d.R * f.d, d.y + Math.sin(f.a) * d.R * f.d, f.r, 0, 6.283)
        c.fill()
      }
    }
  }

  const frame = () => {
    const now = performance.now() / 1000
    const idle = now - lastMove > IDLE
    for (const d of drops) {
      // A patch starts to bleed once the cursor is an inch past it (or once you stop), and from
      // then on it runs on its own clock, so it keeps spreading slowly however fast you move.
      if (d.t0 === null && (idle ? now - lastMove > IDLE + d.stagger : travelled - d.at > d.tail)) d.t0 = now
      // eases in from a standstill, so the first moments of fading are imperceptible
      const u = d.t0 === null ? 0 : clamp((now - d.t0) / d.dur, 0, 1)
      d.dry = u * u * (3 - 2 * u)
    }
    drops = drops.filter((d) => d.dry < 1)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, W, H)
    const anySoft = [false, false, false, false]
    soft.forEach((t) => t.ctx.clearRect(0, 0, W, H))
    for (const d of drops) {
      const age = now - d.born
      const dry = d.dry
      if (dry < 0.03) drawDrop(ctx, d, age, dry) // still wet: crisp
      else {
        const tier = dry < 0.18 ? 0 : dry < 0.4 ? 1 : dry < 0.66 ? 2 : 3 // later in the dissolve, blurrier
        drawDrop(soft[tier].ctx, d, age, dry)
        anySoft[tier] = true
      }
    }
    // melt the dissolving drops into the paper
    ;[0.7, 1.7, 3.2, 5.4].forEach((blur, i) => {
      if (!anySoft[i]) return
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.filter = `blur(${blur}px)`
      ctx.drawImage(soft[i].c, 0, 0)
      ctx.restore()
    })
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pig)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (drops.length === 0) running = false // nothing left to draw: stop until the next move
  }
  const tick = () => { if (running) frame() }
  const start = () => {
    if (running) return
    running = true
    gsap.ticker.add(tick)
  }
  // the ticker keeps calling `tick`; it is cheap when `running` is false, so unhook then
  const watchdog = () => {
    if (!running) gsap.ticker.remove(tick)
  }
  gsap.ticker.add(watchdog)

  // ---- input ---------------------------------------------------------------
  const onMove = (e) => {
    const x = e.clientX, y = e.clientY
    if (last) {
      const dx = x - last.x, dy = y - last.y
      const dist = Math.hypot(dx, dy)
      const dt = Math.max(1, e.timeStamp - last.t)
      const speed = dist / dt // px per ms
      let walked = 0
      lastMove = performance.now() / 1000
      while (walked + SPACING <= dist) {
        walked += SPACING
        travelled += SPACING
        const k = walked / dist
        spawn(last.x + dx * k, last.y + dy * k, false, speed)
        hue += 0.045
      }
      // carry the remainder so spacing stays even across move events
      last = { x: last.x + dx * (walked / (dist || 1)), y: last.y + dy * (walked / (dist || 1)), t: e.timeStamp }
      if (walked > 0) start()
    } else {
      last = { x, y, t: e.timeStamp }
    }
  }
  const onDown = (e) => {
    lastMove = performance.now() / 1000
    spawn(e.clientX, e.clientY, true, 0) // a click is a big splash
    hue += 0.9
    last = { x: e.clientX, y: e.clientY, t: e.timeStamp }
    start()
  }
  const onLeave = () => { last = null }

  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('pointerdown', onDown, { passive: true })
  window.addEventListener('pointerleave', onLeave)
  document.documentElement.addEventListener('mouseleave', onLeave)
  window.addEventListener('resize', resize)

  return {
    destroy() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerleave', onLeave)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('resize', resize)
      gsap.ticker.remove(tick)
      gsap.ticker.remove(watchdog)
      gl.deleteTexture(tex)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
    },
  }
}
