// Watercolor renderer: pastel drops land at random, bloom outward with ragged wet edges,
// and mix where they overlap. (No flung satellite droplets: the shader's rim darkening
// outlined each tiny circle, so they read as little bubbles.)
//
// How it looks real:
//  - Each drop is ~14 translucent, slightly different blobs stacked up (the classic
//    layered-polygon technique), so it is denser in the middle and feathery at the rim.
//  - Drops are blended over each other (not multiplied: stacking 50 multiplied drops goes
//    muddy and dark, and a pastel wash should stay light), so where they meet the
//    colors run into each other: pink into blue gives lavender.
//  - A shader then darkens each drop's rim (pigment pools where a wash dries), adds
//    granulation (pigment settling into the paper's tooth) and a paper grain.
// The canvas is composited with mix-blend-mode: multiply, so the pencil drawing
// underneath still shows through the paint, as it does under real watercolor.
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
uniform sampler2D uPig, uMask;
uniform vec2 uTexel;
uniform float uDpr;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  float m = texture2D(uMask, uv).a;
  if (m <= 0.0) { gl_FragColor = vec4(0.0); return; }

  vec3 pig = texture2D(uPig, uv).rgb;

  // Where a drop dried, the pigment pools at its edge: darken wherever the wash changes fast.
  vec2 d = uTexel * 2.2;
  vec3 gx = texture2D(uPig, uv + vec2(d.x, 0.0)).rgb - texture2D(uPig, uv - vec2(d.x, 0.0)).rgb;
  vec3 gy = texture2D(uPig, uv + vec2(0.0, d.y)).rgb - texture2D(uPig, uv - vec2(0.0, d.y)).rgb;
  float rim = clamp(length(vec3(length(gx), length(gy), 0.0)) * 4.0, 0.0, 1.0);

  // Paper: pigment settles into the tooth (granulation), plus a faint grain.
  vec2 fc = gl_FragCoord.xy / uDpr;
  float tooth = 0.45 * vnoise(fc * 0.5) + 0.4 * vnoise(fc * 1.0 + 4.0) + 0.15 * vnoise(fc * 0.14 + 7.0);

  vec3 amount = 1.0 - pig;                  // how much pigment is here
  amount *= 0.82 + 0.4 * tooth;              // granulation: pigment pools in the paper's valleys
  amount *= 1.0 + rim * 1.1;                // dark rim
  vec3 col = 1.0 - amount;

  gl_FragColor = vec4(col * m, m);
}`

const compile = (gl, type, src) => {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}

/**
 * @param {HTMLCanvasElement} canvas  the visible canvas, laid over the SVG
 * @param {object} o  { view:{x,y,w,h}, box:{x1,y1,x2,y2}, paths:[svg path d], cssWidth, dpr }
 */
export function createWatercolor(canvas, o) {
  const { view, box, paths, cssWidth } = o
  const dpr = Math.min(o.dpr || 1, 2)
  const outW = Math.round(cssWidth * dpr)
  const outH = Math.round(outW * view.h / view.w)
  const hW = Math.round(cssWidth * 1.25)
  const hH = Math.round(hW * view.h / view.w)
  canvas.width = outW
  canvas.height = outH

  const layer = (w, h) => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const ctx = c.getContext('2d')
    const s = w / view.w
    ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s)
    return { c, ctx }
  }
  const pig = layer(hW, hH) // what the shader reads: paint on white paper
  const settled = layer(hW, hH) // drops that have finished spreading, drawn once
  const mask = layer(outW, outH)
  mask.ctx.fillStyle = '#fff'
  paths.forEach((d) => mask.ctx.fill(new Path2D(d)))
  settled.ctx.fillStyle = '#fff'
  settled.ctx.fillRect(view.x, view.y, view.w, view.h)

  // ---- drops ---------------------------------------------------------------
  const BW = box.x2 - box.x1, BH = box.y2 - box.y1
  const N = 44 // vertices per blob
  const LAYERS = 14
  const smoothNoise = () => {
    // a few random harmonics around the circle: a wobbly, organic outline
    const h = [1, 2, 3, 5].map((k) => ({ k, a: rand(0.02, 0.1) / Math.sqrt(k), p: rand(0, 6.283) }))
    return (th) => h.reduce((s, q) => s + q.a * Math.sin(q.k * th + q.p), 0)
  }

  // Random landing spots: a jittered grid, so every part of every letter gets reached,
  // visited in a random order so the drops look like they fall anywhere.
  const SPACING = 46
  const pts = []
  for (let gx = box.x1 - 10; gx <= box.x2 + 30; gx += SPACING) {
    for (let gy = box.y1 - 10; gy <= box.y2 + 30; gy += SPACING) {
      pts.push([gx + rand(-16, 16), gy + rand(-16, 16)])
    }
  }
  gsap.utils.shuffle(pts)
  const SPREAD = 1.2 // seconds over which the drops keep landing (it was 2.7: now a quicker shower)
  const drops = pts.map(([x, y], i) => {
    const base = smoothNoise()
    const color = PALETTE[Math.floor(Math.random() * PALETTE.length)]
    const layers = Array.from({ length: LAYERS }, () => {
      const extra = smoothNoise()
      return {
        scale: rand(0.74, 1.06),
        alpha: rand(0.07, 0.11),
        shape: Array.from({ length: N }, (_, k) => {
          const th = (k / N) * 6.283
          return 1 + base(th) * 1.6 + extra(th) * 1.2 + rand(-0.025, 0.025)
        }),
      }
    })
    return {
      x, y, R: rand(60, 92), color, layers,
      start: (i / pts.length) * SPREAD + rand(0, 0.15),
      dur: rand(0.7, 1.0),
      settled: false,
    }
  })
  const total = Math.max(...drops.map((d) => d.start + d.dur)) + 0.25

  const drawDrop = (ctx, d, e) => {
    const r = d.R * e
    if (r < 0.5) return
    const [cr, cg, cb] = d.color
    for (const L of d.layers) {
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${L.alpha})`
      ctx.beginPath()
      const pt = (k) => {
        const kk = ((k % N) + N) % N
        const th = (kk / N) * 6.283
        return [d.x + Math.cos(th) * r * L.scale * L.shape[kk], d.y + Math.sin(th) * r * L.scale * L.shape[kk]]
      }
      // smooth closed curve through the vertices
      const first = pt(0), second = pt(1)
      ctx.moveTo((first[0] + second[0]) / 2, (first[1] + second[1]) / 2)
      for (let k = 1; k <= N; k++) {
        const a = pt(k), b = pt(k + 1)
        ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
      }
      ctx.closePath()
      ctx.fill()
    }
  }

  // ---- WebGL ---------------------------------------------------------------
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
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

  const tex = (unit, name) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(gl.getUniformLocation(prog, name), unit)
    return t
  }
  const tPig = tex(0, 'uPig'), tMask = tex(1, 'uMask')
  const upload = (unit, t, ly) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ly.c)
  }
  upload(1, tMask, mask)
  gl.uniform2f(gl.getUniformLocation(prog, 'uTexel'), 1 / hW, 1 / hH)
  gl.uniform1f(gl.getUniformLocation(prog, 'uDpr'), dpr)
  gl.viewport(0, 0, outW, outH)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT) // a context handed back by an earlier run must start bare

  /** Paint everything that should be on the paper at time `t` (seconds). */
  const render = (t) => {
    const ctx = pig.ctx
    ctx.globalCompositeOperation = 'source-over'
    ctx.drawImage(settled.c, view.x, view.y, view.w, view.h) // finished drops
    for (const d of drops) {
      if (d.settled || d.start > t) continue
      const g = clamp((t - d.start) / d.dur, 0, 1)
      const e = 1 - Math.pow(1 - g, 3) // spreads fast on contact, then slows as the paper drinks it
      drawDrop(ctx, d, e)
      if (g >= 1) {
        // bake it into the finished layer so it is not redrawn every frame
        drawDrop(settled.ctx, d, 1)
        d.settled = true
      }
    }
    upload(0, tPig, pig)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return {
    total,
    // when each drop lands, in seconds, earliest first (the sound of the drops follows these)
    dropTimes: drops.map((d) => d.start).sort((a, b) => a - b),
    render,
    // Free what we made, but do not lose the context: the canvas hands the same context
    // back if the component mounts again (React StrictMode does this in dev).
    destroy() {
      gl.deleteProgram(prog)
      gl.deleteBuffer(buf)
      ;[tPig, tMask].forEach((t) => gl.deleteTexture(t))
    },
  }
}
