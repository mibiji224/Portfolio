// A pencil on paper, made of filtered noise, so the site ships no audio file. Each stroke is a
// burst of bandpassed white noise whose loudness flickers like graphite catching the grain of
// the paper, swells in the middle of the stroke, and sweeps across the stereo field.
//
// Browsers keep an AudioContext silent until the visitor has interacted with the page (a click,
// a tap, a key press). Until then strokes are skipped, and the first interaction unlocks the
// sound for whatever strokes are still to come.

// overall loudness
const LEVEL = 0.7

export function createPencilSound() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  const ctx = new AC()
  const master = ctx.createGain()
  master.gain.value = LEVEL
  master.connect(ctx.destination)

  // two seconds of noise, played from a random point each stroke
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  const unlock = () => (ctx.state === 'suspended' ? ctx.resume().catch(() => {}) : Promise.resolve())
  const events = ['pointerdown', 'keydown', 'touchstart']
  events.forEach((e) => window.addEventListener(e, unlock, { passive: true }))
  unlock() // works if the visitor already interacted before this page loaded

  let muted = false

  // One unbroken pencil sound for the whole drawing, so the ear hears a single hand working
  // rather than a series of separate strokes. `level(sec)` says how busy the drawing is at each
  // moment (0..1), so the sound swells when many lines are going down and eases when few are;
  // it never drops to silence until the very end. `pan(sec)` places it in the stereo field.
  const bed = ({ duration, level = () => 0.6, pan = () => 0 }) => {
    if (muted || ctx.state !== 'running') return
    const t0 = ctx.currentTime + 0.02
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.loop = true
    src.playbackRate.value = 1

    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 0.9
    const high = ctx.createBiquadFilter() // keep the rumble out
    high.type = 'highpass'
    high.frequency.value = 900
    const soft = ctx.createBiquadFilter() // take the hiss off the top
    soft.type = 'lowpass'
    soft.frequency.value = 5200

    const rate = 60 // control points per second
    const n = Math.max(2, Math.round(duration * rate))
    const loud = new Float32Array(n)
    const panCurve = new Float32Array(n)
    let flick = 0.7
    for (let i = 0; i < n; i++) {
      const sec = (i / (n - 1)) * duration
      const edge = Math.min(1, sec / 0.15, (duration - sec) / 0.45) // soft start, slow fade
      // the hand changes direction every so often, which dips the sound a little (never to zero)
      const turn = 0.8 + 0.2 * Math.sin(2 * Math.PI * 5.2 * sec + Math.sin(sec * 1.7) * 2)
      // graphite catching the grain: a quickly flickering value that drifts rather than jumps
      flick += (0.35 + 0.65 * Math.random() - flick) * 0.55
      loud[i] = 0.1 * (0.3 + 0.7 * level(sec)) * turn * flick * Math.max(0, edge)
      panCurve[i] = pan(sec)
      band.frequency.setValueAtTime((2300 + 1300 * level(sec) + 500 * Math.sin(sec * 3.1)) * 1.05, t0 + sec)
    }
    const amp = ctx.createGain()
    amp.gain.setValueCurveAtTime(loud, t0, duration)

    src.connect(band).connect(high).connect(soft).connect(amp)
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.setValueCurveAtTime(panCurve, t0, duration)
      amp.connect(p).connect(master)
    } else amp.connect(master)
    src.start(t0, Math.random() * 1.5)
    src.stop(t0 + duration + 0.05)
  }

  return {
    bed,
    setMuted(m) { muted = m; master.gain.setTargetAtTime(m ? 0 : LEVEL, ctx.currentTime, 0.03) },
    unlock,
    // true while the browser is still holding the sound back; `cb` hears every change
    get blocked() { return ctx.state !== 'running' },
    onChange(cb) { ctx.addEventListener('statechange', cb); return () => ctx.removeEventListener('statechange', cb) },
    destroy() {
      events.forEach((e) => window.removeEventListener(e, unlock))
      ctx.close().catch(() => {})
    },
  }
}
