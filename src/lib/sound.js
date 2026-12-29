import { useSyncExternalStore } from 'react'

/*
 * Sound for the whole site, in two layers:
 *
 *  - the pencil in the intro: hand-built on the Web Audio API (see pencilSound.js), because a
 *    continuous, drawing-driven scratch is not something a sampler or synth preset does well;
 *  - the interface sounds below (hover chimes, clicks, the ring's tick, the project dialog),
 *    synthesized with Tone.js, so there are no audio files to license, host or download.
 *
 * Tone.js is large, so it is loaded lazily: it is fetched only after the visitor's first click
 * or key press, which is also the moment the browser allows sound to start. Nothing about the
 * page waits for it.
 *
 * One mute switch (remembered between visits) covers both layers.
 */

// ---- the shared mute switch ------------------------------------------------------------
const KEY = 'sound-muted'
let muted = false
try { muted = localStorage.getItem(KEY) === '1' } catch { /* private mode: not remembered */ }
const listeners = new Set()

export const sound = {
  get muted() { return muted },
  setMuted(m) {
    muted = m
    try { localStorage.setItem(KEY, m ? '1' : '0') } catch { /* ignore */ }
    listeners.forEach((f) => f())
  },
  subscribe(f) { listeners.add(f); return () => listeners.delete(f) },
}
export const useMuted = () => useSyncExternalStore(sound.subscribe, () => muted, () => false)

// ---- interface sounds ------------------------------------------------------------------
const SCALE = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6'] // major pentatonic: any two notes agree

let kit = null
let loading = null

const load = () => {
  loading ??= import('tone').then(async (Tone) => {
    await Tone.start()
    const out = new Tone.Volume(-12).toDestination()
    const echo = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.28, wet: 0.2 }).connect(out)

    // a glassy little bell (FM): soft attack, a quick bright strike that settles to a sine
    const bell = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01,
      modulationIndex: 1.4,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.004, decay: 0.7, sustain: 0, release: 1.4 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.5 },
    }).connect(echo)
    bell.maxPolyphony = 6

    // a dry tap, like a fingertip on paper
    const tapFilter = new Tone.Filter({ frequency: 2600, type: 'bandpass', Q: 1.1 }).connect(out)
    const tap = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.01 } }).connect(tapFilter)
    // and a small wooden knock underneath it
    const knock = new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2.5, envelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.05 } }).connect(out)

    kit = { Tone, bell, tap, knock }
  })
  return loading
}

let lastHover = 0
const live = () => !muted && kit

export const sfx = {
  // a note picked by position, so moving across neighbouring canvases plays a rising phrase
  hover(i = 0) {
    if (!live()) return
    const now = performance.now()
    if (now - lastHover < 110) return
    lastHover = now
    kit.bell.triggerAttackRelease(SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length], '16n', undefined, 0.22)
  },
  click() {
    if (!live()) return
    kit.tap.triggerAttackRelease('64n', undefined, 0.5)
    kit.knock.triggerAttackRelease('G2', '64n', undefined, 0.35)
  },
  // a folder has swung open: a two-note chime that climbs a step higher for each service, so moving
  // down the list plays a little rising phrase
  chime(i = 0) {
    if (!live()) return
    const t = kit.Tone.now(), k = ((i % 6) + 6) % 6
    kit.bell.triggerAttackRelease(SCALE[k], '8n', t, 0.3)
    kit.bell.triggerAttackRelease(SCALE[k + 2], '8n', t + 0.09, 0.22)
  },
  // the ring has turned to a new project
  tick() {
    if (!live()) return
    kit.tap.triggerAttackRelease('64n', undefined, 0.35)
    kit.bell.triggerAttackRelease('E6', '32n', undefined, 0.12)
  },
  open() {
    if (!live()) return
    const t = kit.Tone.now()
    kit.bell.triggerAttackRelease('E5', '16n', t, 0.28)
    kit.bell.triggerAttackRelease('B5', '8n', t + 0.07, 0.24)
  },
  close() {
    if (!live()) return
    const t = kit.Tone.now()
    kit.bell.triggerAttackRelease('B5', '16n', t, 0.2)
    kit.bell.triggerAttackRelease('E5', '8n', t + 0.07, 0.2)
  },
}

// Call once. The first click or key press fetches and starts Tone; after that, every button or
// link click gets the tap.
export function initSfx() {
  const start = () => { load() }
  const onClick = (e) => { if (e.target.closest?.('a, button')) sfx.click() }
  window.addEventListener('pointerdown', start, { once: true, passive: true })
  window.addEventListener('keydown', start, { once: true })
  document.addEventListener('click', onClick)
  return () => {
    window.removeEventListener('pointerdown', start)
    window.removeEventListener('keydown', start)
    document.removeEventListener('click', onClick)
  }
}
