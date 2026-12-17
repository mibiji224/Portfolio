// Oil paint renderer. No library does "paint a word in with real oil paint", so this
// follows the height-map technique of IMPaSTo-style impasto: every brush bristle
// leaves a ridge in a height map, and a WebGL shader lights that relief, so thick
// paint catches highlights along the ridges and pools in the grooves.
//
// Two coats (a pastel wash, then black) are painted as bristle strokes into two
// height maps; the shader shades them and clips the result to the letter shapes.
import gsap from 'gsap'

const rand = gsap.utils.random
// A hand loads the brush, sweeps fast, then eases off at the end of the stroke.
const handEase = (x) => {
  const t = 1 - Math.pow(1 - x, 2.1)
  return clamp(t + 0.012 * Math.sin(x * 18) * (1 - x), 0, 1)
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

const VERT = `attribute vec2 p; varying vec2 uv;
void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`

const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D uPink, uBlack, uMask;
uniform vec2 uTexel;
uniform vec3 uPinkColor;
uniform vec3 uLight;
uniform float uDpr;

// Light a height map: diffuse from the relief, a tight highlight on the ridges,
// and a little darkening in the grooves.
vec3 shade(sampler2D t, vec3 base, float sheen) {
  vec2 d = uTexel * 3.0;
  float h  = texture2D(t, uv).r;
  float hx = texture2D(t, uv + vec2(d.x, 0.0)).r - texture2D(t, uv - vec2(d.x, 0.0)).r;
  float hy = texture2D(t, uv + vec2(0.0, d.y)).r - texture2D(t, uv - vec2(0.0, d.y)).r;
  // the canvas weave shows through where the paint is thin
  vec2 fc = gl_FragCoord.xy / (3.6 * uDpr);
  float thin = 1.0 - smoothstep(0.22, 0.58, h);
  hx += 0.05 * cos(fc.x * 6.2832) * sin(fc.y * 6.2832) * thin;
  hy += 0.05 * sin(fc.x * 6.2832) * cos(fc.y * 6.2832) * thin;
  vec3 n = normalize(vec3(-hx * 4.0, -hy * 4.0, 1.0));
  float diff = max(dot(n, uLight), 0.0);
  vec3 hv = normalize(uLight + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, hv), 0.0), 20.0);
  float groove = 0.82 + 0.18 * h;
  return base * (0.62 + 0.55 * diff) * groove + vec3(spec) * sheen + vec3(0.085) * diff * sheen;
}

void main() {
  // texture rows run top to bottom, GL rows bottom to top
  float m = texture2D(uMask, uv).a;
  vec4 pk = texture2D(uPink, uv);
  vec4 bk = texture2D(uBlack, uv);
  vec3 c = vec3(0.0);
  float a = 0.0;
  if (pk.a > 0.0) { c = shade(uPink, uPinkColor, 0.3); a = pk.a; }
  if (bk.a > 0.0) {
    vec3 blk = shade(uBlack, vec3(0.045), 0.7);
    // thin paint lets the wash underneath show through, like real oil as the brush runs dry
    float body = smoothstep(0.18, 0.62, bk.r);
    float k = bk.a * mix(0.55, 1.0, body);
    c = mix(c, blk, k);
    a = max(a, bk.a);
  }
  a *= m;
  gl_FragColor = vec4(c * a, a);
}`

const compile = (gl, type, src) => {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
  return s
}

/**
 * @param {HTMLCanvasElement} canvas   the visible canvas, laid over the SVG
 * @param {object} o  { view:{x,y,w,h}, box:{x1,y1,x2,y2}, paths:[svg path d], cssWidth, pink, dpr }
 */
export function createOilPaint(canvas, o) {
  const { view, box, paths, cssWidth } = o
  const dpr = Math.min(o.dpr || 1, 2)
  const outW = Math.round(cssWidth * dpr)
  const outH = Math.round(outW * view.h / view.w)
  const hW = Math.round(cssWidth * 1.5) // height maps are a bit softer than the output
  const hH = Math.round(hW * view.h / view.w)
  canvas.width = outW
  canvas.height = outH

  const layer = (w, h) => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const ctx = c.getContext('2d', { willReadFrequently: false })
    const s = w / view.w
    ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s)
    ctx.lineCap = 'butt' // round caps stack into beads when a stroke is laid in many small steps
    return { c, ctx, scale: s, strokes: [], dirty: true }
  }
  const pink = layer(hW, hH)
  const black = layer(hW, hH)
  const mask = layer(outW, outH)
  mask.ctx.fillStyle = '#fff'
  paths.forEach((d) => mask.ctx.fill(new Path2D(d)))

  // ---- strokes -------------------------------------------------------------
  // One smooth stroke per coat, travelling from the word's top-left corner to its
  // bottom-right corner, at exactly that corner-to-corner angle. A single pass can only
  // cover the word if the brush is wide (the far corners sit ~160 units off the line),
  // so this is one wide house-painting brush rather than a thin pen.
  const BW = box.x2 - box.x1, BH = box.y2 - box.y1
  const ANG = Math.atan2(BH, BW)
  const u = { x: Math.cos(ANG), y: Math.sin(ANG) }
  const v = { x: -u.y, y: u.x }
  const DIAG = Math.hypot(BW, BH)
  const OVER = 80 // start and finish past the corners
  const REACH = (BW * BH) / DIAG // how far the other two corners sit from the diagonal

  // Smooth noise over the bristles, so they clump the way a real brush does.
  const clump = (i, k, a1, a2) => Math.sin(i * k + a1) * 0.6 + Math.sin(i * k * 2.7 + a2) * 0.4

  const makeStroke = (extraWidth, startAt, dur) => {
    const width = REACH * 2 + 120 + extraWidth
    const K = Math.round(width / 1.3)
    const a1 = rand(0, 6.28), a2 = rand(0, 6.28), a3 = rand(0, 6.28), a4 = rand(0, 6.28)
    const st = {
      x: box.x1 - u.x * OVER, y: box.y1 - u.y * OVER,
      len: DIAG + OVER * 2, width, p: 0, done: false, start: startAt, dur,
      // a hand does not move in a straight line: the path arcs and wanders...
      bend: rand(20, 30) * (Math.random() < 0.5 ? -1 : 1), wobble: rand(4, 7), ph: rand(0, 6.28),
      // ...and the wrist turns, so the bristles fan out instead of staying parallel
      fan: rand(0.05, 0.08) * (Math.random() < 0.5 ? -1 : 1),
    }
    // Each bristle has its own height (clumped) and its own reach, so the leading
    // edge of the paint is ragged, with tufts, instead of a ruler-straight line.
    st.bristles = Array.from({ length: K }, (_, i) => {
      const t = (i / (K - 1)) * 2 - 1
      let h = 0.8 + 0.15 * clump(i, 0.21, a1, a2) + 0.09 * (Math.random() - 0.5)
      h *= 1 - 0.3 * t * t
      if (Math.abs(t) > 0.9) h = Math.min(1, h + 0.25)
      return {
        off: t * width / 2,
        h: clamp(h, 0.3, 1),
        stretch: 0.03 * clump(i, 0.33, a3, a4) + 0.012 * clump(i, 0.9, a1, a3) + rand(-0.0025, 0.0025),
        begin: 0,
      }
    })
    return st
  }
  const WASH_LAG = 0.6
  const DUR = 2.6
  pink.strokes = [makeStroke(0, 0, DUR)]
  black.strokes = [makeStroke(14, WASH_LAG, DUR)]
  const total = WASH_LAG + DUR + 0.2

  const pos = (st, bri, tau) => {
    const along = st.len * tau
    const centre = st.bend * Math.sin(Math.PI * tau) + st.wobble * Math.sin(Math.PI * 3 * tau + st.ph)
    const phi = st.fan * Math.sin(Math.PI * tau + st.ph) // the brush rotates as it travels
    const c = Math.cos(phi), sn = Math.sin(phi)
    const side = centre + bri.off * c
    const lead = bri.off * sn // rotating the brush slides each bristle along the path
    return [
      st.x + u.x * (along + lead) + v.x * side,
      st.y + u.y * (along + lead) + v.y * side,
    ]
  }
  const PTS = 18
  const paintStroke = (ly, st, p1) => {
    const ctx = ly.ctx
    ctx.lineWidth = (st.width / st.bristles.length) * 1.7
    ctx.lineJoin = 'round'
    for (const b of st.bristles) {
      const tEnd = clamp(p1 * (1 + b.stretch), 0, 1)
      if (tEnd <= 0) continue
      // The whole bristle is redrawn from its start each frame (drawing it in per-frame
      // pieces left a doubled anti-aliased seam at every join, which read as beads).
      const first = pos(st, b, 0)
      const last = pos(st, b, tEnd)
      // The paint on a bristle thins out along the stroke as the brush runs dry.
      const gA = Math.round(255 * b.h)
      const gB = Math.round(255 * b.h * (1 - 0.42 * tEnd * tEnd))
      const grad = ctx.createLinearGradient(first[0], first[1], last[0], last[1])
      grad.addColorStop(0, `rgb(${gA},${gA},${gA})`)
      grad.addColorStop(1, `rgb(${gB},${gB},${gB})`)
      ctx.strokeStyle = grad
      ctx.beginPath()
      ctx.moveTo(first[0], first[1])
      for (let k = 1; k <= PTS; k++) {
        const q = pos(st, b, (k / PTS) * tEnd)
        ctx.lineTo(q[0], q[1])
      }
      ctx.stroke()
      // wet paint is pushed up into a ridge ahead of the brush
      if (tEnd < 1) {
        const tipG = Math.min(255, gB + 55)
        ctx.strokeStyle = `rgb(${tipG},${tipG},${tipG})`
        const [ax, ay] = pos(st, b, Math.max(0, tEnd - 0.03))
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(last[0], last[1])
        ctx.stroke()
      }
      ly.dirty = true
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
  const tPink = tex(0, 'uPink'), tBlack = tex(1, 'uBlack'), tMask = tex(2, 'uMask')
  const upload = (unit, t, ly) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ly.c)
    ly.dirty = false
  }
  upload(2, tMask, mask)
  const hex = o.pink.replace('#', '')
  gl.uniform3f(gl.getUniformLocation(prog, 'uPinkColor'),
    parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255)
  gl.uniform2f(gl.getUniformLocation(prog, 'uTexel'), 1 / hW, 1 / hH)
  gl.uniform1f(gl.getUniformLocation(prog, 'uDpr'), dpr)
  const L = [-0.55, 0.62, 0.62]
  const ln = Math.hypot(...L)
  gl.uniform3f(gl.getUniformLocation(prog, 'uLight'), L[0] / ln, L[1] / ln, L[2] / ln)
  gl.viewport(0, 0, outW, outH)
  gl.clearColor(0, 0, 0, 0)

  const draw = () => {
    if (pink.dirty) upload(0, tPink, pink)
    if (black.dirty) upload(1, tBlack, black)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  let coated = false
  const coat = () => {
    // a thin base coat under everything, so no pinhole of the wash shows through
    if (coated) return
    coated = true
    black.ctx.save()
    black.ctx.globalCompositeOperation = 'destination-over'
    black.ctx.fillStyle = 'rgb(165,165,165)'
    black.ctx.fillRect(box.x1 - 40, box.y1 - 40, BW + 80, BH + 80)
    black.ctx.restore()
    black.dirty = true
  }

  /** Paint everything that should be on the canvas at time `t` (seconds). */
  const render = (t) => {
    for (const ly of [pink, black]) {
      for (const st of ly.strokes) {
        if (st.done) continue
        if (st.start > t) continue
        const raw = clamp((t - st.start) / st.dur, 0, 1)
        const e = handEase(raw)
        if (e > st.p) { paintStroke(ly, st, e); st.p = e }
        if (raw >= 1) st.done = true
      }
    }
    if (t >= total - 0.15) coat()
    draw()
  }

  return {
    total,
    render,
    // Free what we made, but do not lose the context: the canvas hands the same context
    // back if the component mounts again (React StrictMode does this in dev).
    destroy() {
      gl.deleteProgram(prog)
      gl.deleteBuffer(buf)
      ;[tPink, tBlack, tMask].forEach((t) => gl.deleteTexture(t))
    },
  }
}
