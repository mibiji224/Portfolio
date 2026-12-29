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

  // One pencil, one hand, for the whole drawing. It is a single voice of scratching: short strokes
  // back and forth, each swelling and fading, with a small pause where the hand turns. `level(sec)`
  // says how busy the drawing is, but it only makes the hand a touch quicker and firmer: it never
  // adds more pencils. `pan(sec)` is kept narrow, so the sound stays in front of you.
  const bed = ({ duration, level = () => 0.6, pan = () => 0 }) => {
    if (muted || ctx.state !== 'running') return
    const t0 = ctx.currentTime + 0.02
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.loop = true
    src.playbackRate.value = 1

    const band = ctx.createBiquadFilter() // a narrow, graphite-coloured band, not a wash of hiss
    band.type = 'bandpass'
    band.Q.value = 1.8
    const high = ctx.createBiquadFilter() // keep the rumble out
    high.type = 'highpass'
    high.frequency.value = 1100
    const soft = ctx.createBiquadFilter() // take the hiss off the top
    soft.type = 'lowpass'
    soft.frequency.value = 3800

    // the hand's strokes: [start, length, direction], one after another with a beat between
    const strokes = []
    for (let s = 0.05; s < duration; ) {
      const busy = level(Math.min(duration, s))
      const len = (0.2 + Math.random() * 0.34) * (1.15 - 0.35 * busy)
      strokes.push([s, len, strokes.length % 2 ? -1 : 1])
      s += len + 0.035 + Math.random() * 0.1
    }
    const rate = 60 // control points per second
    const n = Math.max(2, Math.round(duration * rate))
    const loud = new Float32Array(n)
    const panCurve = new Float32Array(n)
    let si = 0
    for (let i = 0; i < n; i++) {
      const sec = (i / (n - 1)) * duration
      while (si < strokes.length - 1 && sec > strokes[si][0] + strokes[si][1]) si++
      const [s0, len, dir] = strokes[si]
      const u = (sec - s0) / len // 0..1 along the current stroke
      const inStroke = u >= 0 && u <= 1
      const shape = inStroke ? Math.pow(Math.sin(Math.PI * u), 0.8) : 0 // swell and fade within the stroke
      const edge = Math.min(1, sec / 0.15, (duration - sec) / 0.45)
      const busy = level(sec)
      loud[i] = 0.2 * (0.7 + 0.3 * busy) * shape * (0.8 + 0.2 * Math.random()) * Math.max(0, edge)
      panCurve[i] = 0.18 * pan(sec) // barely off centre
      // the pitch leans one way on the way out and the other on the way back, as the pencil tilts
      const bend = inStroke ? dir * (u - 0.5) * 380 : 0
      band.frequency.setValueAtTime(2150 + 380 * busy + bend, t0 + sec)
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

  // The ink filling the letters: thick, slimy liquid being poured down the inside of a glass, under a
  // dark, rising drone and a thin uneasy shimmer, ending on a deep hit when the last letter is full.
  // Built from smooth parts only (no scratch, no stroke): a gloopy resonant pour, sticky bubbles, a
  // low riser, a tritone shimmer, and a sub-bass drop.
  const ink = ({ duration = 2.6 }) => {
    if (muted || ctx.state !== 'running') return
    const t0 = ctx.currentTime + 0.02, tEnd = t0 + duration
    const swell = (peak, shape = 1.2) => new Float32Array(64).map((_, i) => { const x = i / 63; return peak * Math.pow(Math.sin(Math.PI * Math.pow(x, 0.75)), shape) })
    const rise = (peak) => new Float32Array(64).map((_, i) => peak * Math.pow(i / 63, 2.2)) // quiet at first, loudest at the end
    // a roomy tail: a long, soft echo
    const bus = ctx.createGain(); bus.connect(master)
    const echo = ctx.createDelay(1); echo.delayTime.value = 0.23
    const fb = ctx.createGain(); fb.gain.value = 0.38
    const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 1800
    const wet = ctx.createGain(); wet.gain.value = 0.34
    bus.connect(echo); echo.connect(damp).connect(fb).connect(echo); damp.connect(wet).connect(master)

    // 1. the pour: dark noise through a resonant low-pass whose cutoff wobbles slowly and unevenly, so
    //    it thickens and slumps like something heavy flowing, with a slow gulping swell in its loudness
    const pour = ctx.createBufferSource(); pour.buffer = noise; pour.loop = true
    const pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.Q.value = 7
    pf.frequency.setValueAtTime(260, t0); pf.frequency.exponentialRampToValueAtTime(720, tEnd)
    for (const [hz, depth] of [[3.1, 90], [7.4, 60]]) {
      const l = ctx.createOscillator(), lg = ctx.createGain()
      l.frequency.value = hz; lg.gain.value = depth; l.connect(lg).connect(pf.frequency); l.start(t0); l.stop(tEnd + 0.1)
    }
    const pg = ctx.createGain()
    pg.gain.setValueAtTime(0, t0); pg.gain.setValueCurveAtTime(swell(0.26), t0, duration)
    const gulp = ctx.createOscillator(), gulpG = ctx.createGain()
    gulp.frequency.value = 2.4; gulpG.gain.value = 0.06; gulp.connect(gulpG).connect(pg.gain); gulp.start(t0); gulp.stop(tEnd + 0.1)
    pour.connect(pf).connect(pg).connect(bus); pour.start(t0, Math.random() * 1.2); pour.stop(tEnd + 0.1)

    // 2. sticky bubbles: low, round blorps that swell up then sag, never in a regular beat
    for (let at = 0.1; at < duration - 0.25; at += 0.1 + Math.random() * 0.22) {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter()
      const f0 = 110 + Math.random() * 90 + (at / duration) * 70, len = 0.1 + Math.random() * 0.12
      o.type = 'sine'
      o.frequency.setValueAtTime(f0, t0 + at); o.frequency.exponentialRampToValueAtTime(f0 * 1.9, t0 + at + len * 0.4); o.frequency.exponentialRampToValueAtTime(f0 * 0.85, t0 + at + len)
      lp.type = 'lowpass'; lp.frequency.value = 600
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(0.07 + Math.random() * 0.05, t0 + at + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len)
      o.connect(lp).connect(g).connect(bus); o.start(t0 + at); o.stop(t0 + at + len + 0.03)
    }

    // 3. the riser: two low saws, a hair apart, climbing in pitch while a filter opens
    const lowF = ctx.createBiquadFilter(); lowF.type = 'lowpass'; lowF.Q.value = 3
    lowF.frequency.setValueAtTime(110, t0); lowF.frequency.exponentialRampToValueAtTime(950, tEnd)
    const lowG = ctx.createGain()
    lowG.gain.setValueAtTime(0, t0); lowG.gain.setValueCurveAtTime(rise(0.1), t0, duration)
    lowF.connect(lowG).connect(bus)
    for (const detune of [-9, 9]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = detune
      o.frequency.setValueAtTime(55, t0); o.frequency.exponentialRampToValueAtTime(87, tEnd)
      o.connect(lowF); o.start(t0); o.stop(tEnd + 0.05)
    }

    // 4. the unease: a thin tritone shimmering with a quickening tremor, swelling toward the end
    const shG = ctx.createGain()
    shG.gain.setValueAtTime(0, t0); shG.gain.setValueCurveAtTime(rise(0.045), t0, duration)
    const trem = ctx.createOscillator(), tremG = ctx.createGain()
    trem.frequency.setValueAtTime(4, t0); trem.frequency.linearRampToValueAtTime(11, tEnd); tremG.gain.value = 0.5
    const tremBase = ctx.createGain(); tremBase.gain.value = 0.5
    trem.connect(tremG).connect(tremBase.gain); trem.start(t0); trem.stop(tEnd + 0.05)
    shG.connect(tremBase).connect(bus)
    for (const f of [466.2, 659.3]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(shG); o.start(t0); o.stop(tEnd + 0.05) }

    // 5. the hit: a deep drop and a soft thud as the last letter fills, then the room rings on
    const hit = ctx.createOscillator(), hg = ctx.createGain()
    hit.type = 'sine'; hit.frequency.setValueAtTime(82, tEnd - 0.12); hit.frequency.exponentialRampToValueAtTime(32, tEnd + 0.9)
    hg.gain.setValueAtTime(0.0001, tEnd - 0.12); hg.gain.exponentialRampToValueAtTime(0.28, tEnd - 0.1); hg.gain.exponentialRampToValueAtTime(0.0001, tEnd + 1.0)
    hit.connect(hg).connect(bus); hit.start(tEnd - 0.12); hit.stop(tEnd + 1.05)
    const th = ctx.createBufferSource(); th.buffer = noise
    const thf = ctx.createBiquadFilter(); thf.type = 'lowpass'; thf.frequency.value = 220
    const thg = ctx.createGain()
    thg.gain.setValueAtTime(0.0001, tEnd - 0.12); thg.gain.exponentialRampToValueAtTime(0.16, tEnd - 0.1); thg.gain.exponentialRampToValueAtTime(0.0001, tEnd + 0.35)
    th.connect(thf).connect(thg).connect(bus); th.start(tEnd - 0.12); th.stop(tEnd + 0.4)
  }

  // Water droplets: each drop is a small round "plink", a sine that glides quickly upward in pitch
  // and dies away, with the odd larger drop that is lower and rounder, and a faint echo behind.
  // `times` are when the watercolor drops land; every few of them get a sound so it patters.
  const droplets = ({ times = [] }) => {
    if (muted || ctx.state !== 'running' || !times.length) return
    const t0 = ctx.currentTime + 0.02
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master)
    const echo = ctx.createDelay(0.5); echo.delayTime.value = 0.14
    const fb = ctx.createGain(); fb.gain.value = 0.3
    const wet = ctx.createGain(); wet.gain.value = 0.32
    bus.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(master)
    const HIGH = [880, 988, 1175, 1319, 1568, 1760], LOW = [392, 440, 523, 587]
    const step = Math.max(1, Math.round(times.length / 24))
    times.forEach((tm, i) => {
      if (i % step) return
      const at = t0 + tm + (Math.random() - 0.5) * 0.05
      const big = Math.random() < 0.22
      const f0 = (big ? LOW : HIGH)[Math.floor(Math.random() * (big ? LOW : HIGH).length)] * (0.98 + Math.random() * 0.04)
      const rise = big ? 1.6 : 1.9, len = big ? 0.28 : 0.16
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f0 * rise, at + 0.05)
      const peak = (big ? 0.09 : 0.065) * (0.7 + Math.random() * 0.5)
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len)
      o.connect(g).connect(bus); o.start(at); o.stop(at + len + 0.03)
      // a soft overtone gives it the glassy ring of water
      const h = ctx.createOscillator(), hg = ctx.createGain()
      h.type = 'sine'; h.frequency.setValueAtTime(f0 * 2.4, at); h.frequency.exponentialRampToValueAtTime(f0 * 2.4 * rise, at + 0.04)
      hg.gain.setValueAtTime(0.0001, at); hg.gain.exponentialRampToValueAtTime(peak * 0.3, at + 0.006); hg.gain.exponentialRampToValueAtTime(0.0001, at + len * 0.55)
      h.connect(hg).connect(bus); h.start(at); h.stop(at + len)
    })
  }

  // A pencil that is drawing right now, for lines that are drawn live (the scribble that leads from one
  // heading to the next, the underlines). It sounds like what is actually happening: ONE stroke while the
  // pencil is down and moving, one continuous scratch with no rhythm of its own. It starts and stops with
  // the line, gets firmer with speed, and its pitch follows the direction of travel, so a loop or a turn
  // in the line is heard as the pencil turning. Call `frame(dt, speed, angle)` every frame; speed 0 is
  // the pencil lifted.
  // `kind: 'pen'` is the same idea for the ink pen of the headings: a nib on paper, a touch brighter.
  // Both are kept soft on purpose: a warm, rounded whisper of graphite or ink on paper, with the harsh
  // high end taken off, a smooth loudness (no random grit) and a low level, so it never grates.
  const warm = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate) // pinkish noise: rounder than white
  { const d = warm.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = last * 0.78 + (Math.random() * 2 - 1) * 0.22; d[i] = last * 2.6 } }

  // A small, quiet room for the pencil to be in: a short, dark reverb (a few early reflections off
  // nearby walls and a soft tail), so the scratch sits in a space instead of inside your head.
  const roomIn = ctx.createGain()
  roomIn.connect(master) // the direct sound
  {
    const len = Math.floor(ctx.sampleRate * 1.0)
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate
        lp += ((Math.random() * 2 - 1) - lp) * (0.35 - 0.28 * Math.min(1, t / 0.6)) // the tail gets duller as it dies
        d[i] = lp * Math.exp(-t * 6.5)
      }
      for (const [ms, g] of [[7, 0.5], [13, 0.38], [22, 0.3], [34, 0.2]]) d[Math.floor((ms + ch * 2.3) / 1000 * ctx.sampleRate)] += g * (ch ? -1 : 1)
    }
    const conv = ctx.createConvolver(); conv.buffer = ir
    const wet = ctx.createGain(); wet.gain.value = 0.55
    roomIn.connect(conv); conv.connect(wet).connect(master)
  }

  const scratch = ({ kind = 'pencil' } = {}) => {
    const pen = kind === 'pen'
    const src = ctx.createBufferSource(); src.buffer = warm; src.loop = true
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.Q.value = pen ? 1.1 : 0.9
    const high = ctx.createBiquadFilter(); high.type = 'highpass'; high.frequency.value = 300
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = pen ? 2300 : 2000; soft.Q.value = 0.4
    const amp = ctx.createGain(); amp.gain.value = 0
    src.connect(band).connect(high).connect(soft).connect(amp)
    // the body of the sound: the low, dull thrum of the paper under the point
    const body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 520; body.Q.value = 0.6
    const bodyG = ctx.createGain(); bodyG.gain.value = 0.45
    src.connect(body).connect(bodyG).connect(amp)
    amp.connect(roomIn)
    src.start(0, Math.random() * 1.5)
    const base = pen ? 1450 : 1150, gain = pen ? 0.018 : 0.022
    let level = 0, tone = base, drift = 1
    return {
      get level() { return level },
      frame(dt, speed, angle = 0, share = 1) {
        if (ctx.state !== 'running') return
        drift += ((0.94 + Math.random() * 0.12) - drift) * Math.min(1, dt * 3)
        const want = speed > 0 && !muted ? gain * share * (0.5 + 0.5 * speed) * drift : 0
        level += (want - level) * Math.min(1, dt * (want > level ? 12 : 7)) // soft to touch down, soft to lift
        tone += ((base + 160 * speed + 110 * Math.sin(angle)) - tone) * Math.min(1, dt * 7)
        const now = ctx.currentTime
        amp.gain.setTargetAtTime(level, now, 0.05)
        band.frequency.setTargetAtTime(tone, now, 0.08)
      },
      destroy() { try { src.stop() } catch { /* already stopped */ } },
    }
  }

  return {
    bed,
    scratch,
    ink,
    droplets,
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
