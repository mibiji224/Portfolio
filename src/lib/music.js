import { sound } from './sound'

/*
 * The site's background music: an original, generated score (no recording, no sample, no one else's
 * tune, so there is nothing to license). Light and fantasy: a harp arpeggiating over soft strings, a
 * flute carrying a small adventurous tune in D major, a warm bass, a hush of shaker, and now and then
 * a glint of high chimes. Sixteen bars, around forty seconds, that repeat with the flute's phrases
 * swapped about, so the loop does not feel like a loop.
 *
 * It is played with Tone.js (already used for the interface sounds), loaded on demand. Browsers only
 * allow sound after a click, so it begins when the visitor opens the book with sound on. It follows the
 * site's one sound switch: mute and it fades away, unmute and it fades back.
 */
const BPM = 92
const BEAT = 60 / BPM
const BAR = BEAT * 4

// chords, two bars each: [name, [bass], [pad voicing], [arpeggio tones, low to high]]
const CHORDS = {
  D: ['D2', ['D3', 'A3', 'D4', 'F#4'], ['D4', 'F#4', 'A4', 'D5']],
  A: ['A1', ['A2', 'E3', 'A3', 'C#4'], ['A3', 'C#4', 'E4', 'A4']],
  Bm: ['B1', ['B2', 'F#3', 'B3', 'D4'], ['B3', 'D4', 'F#4', 'B4']],
  G: ['G1', ['G2', 'D3', 'G3', 'B3'], ['G3', 'B3', 'D4', 'G4']],
  Em: ['E2', ['E3', 'B3', 'E4', 'G4'], ['E3', 'G3', 'B3', 'E4']],
  Asus: ['A1', ['A2', 'D3', 'E3', 'A3'], ['A3', 'D4', 'E4', 'A4']],
}
// sixteen bars, one chord a bar
const PROGRESSION = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'Asus', 'G', 'D', 'Em', 'A', 'G', 'D', 'Em', 'Asus']

// the flute's phrases, a bar each: [note, start in beats, length in beats]
const PHRASES = {
  D: [[['F#4', 0, 1], ['A4', 1, 1], ['D5', 2, 2]], [['A4', 0, 1.5], ['F#4', 1.5, 0.5], ['D5', 2, 1], ['E5', 3, 1]]],
  A: [[['E5', 0, 1.5], ['C#5', 1.5, 0.5], ['A4', 2, 2]], [['C#5', 0, 1], ['E5', 1, 1], ['A5', 2, 2]]],
  Bm: [[['D5', 0, 0.5], ['F#5', 0.5, 0.5], ['E5', 1, 1], ['D5', 2, 1], ['B4', 3, 1]], [['B4', 0, 1], ['D5', 1, 1], ['F#5', 2, 2]]],
  G: [[['B4', 0, 1], ['D5', 1, 1], ['G5', 2, 1.5], ['F#5', 3.5, 0.5]], [['G5', 0, 1.5], ['E5', 1.5, 0.5], ['D5', 2, 2]]],
  Em: [[['G4', 0, 1], ['B4', 1, 1], ['E5', 2, 2]], [['E5', 0, 1], ['G5', 1, 1], ['F#5', 2, 1], ['E5', 3, 1]]],
  Asus: [[['E5', 0, 2], ['C#5', 2, 1], ['A4', 3, 1]], [['A4', 0, 1], ['D5', 1, 1], ['E5', 2, 2]]],
}
// which bars have the flute: it rests for a while at the start and gets bolder in the second half
const FLUTE_BARS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
const GLINTS = ['D6', 'E6', 'F#6', 'A6', 'B6', 'D7']

// builds the whole score on the given destination and returns what is needed to run and stop it
export function buildScore(Tone, out) {
  const bus = new Tone.Volume(0).connect(out)
  const verb = new Tone.Reverb({ decay: 5.5, wet: 0.38 }).connect(bus)
  const echo = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.32, wet: 0.22 }).connect(verb)
  const nodes = [bus, verb, echo]
  const make = (n) => { nodes.push(n); return n }

  const harp = make(new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.004, decay: 1.1, sustain: 0, release: 1.4 }, volume: -22 })).connect(echo)
  const pad = make(new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 22 }, envelope: { attack: 1.6, decay: 0.6, sustain: 0.8, release: 3 }, volume: -34 }))
  pad.connect(make(new Tone.Filter({ frequency: 1300, type: 'lowpass', rolloff: -24 }))).connect(verb)
  const flute = make(new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.07, decay: 0.12, sustain: 0.7, release: 0.5 }, volume: -21 }))
  flute.connect(make(new Tone.Vibrato({ frequency: 5, depth: 0.09 }))).connect(echo)
  const breath = make(new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.05, decay: 0.12, sustain: 0, release: 0.1 }, volume: -44 }))
  breath.connect(make(new Tone.Filter({ frequency: 2400, type: 'bandpass', Q: 1.2 }))).connect(verb)
  const bass = make(new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.03, decay: 0.4, sustain: 0.55, release: 0.9 }, volume: -23 })).connect(bus)
  const glint = make(new Tone.PolySynth(Tone.FMSynth, { harmonicity: 3.01, modulationIndex: 1.2, envelope: { attack: 0.003, decay: 1.4, sustain: 0, release: 1.6 }, modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0, release: 0.5 }, volume: -31 })).connect(echo)
  const shaker = make(new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.02 }, volume: -46 }))
  shaker.connect(make(new Tone.Filter({ frequency: 7000, type: 'highpass' }))).connect(bus)
  const drum = make(new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 2.4, envelope: { attack: 0.002, decay: 0.45, sustain: 0, release: 0.2 }, volume: -34 })).connect(verb)

  const events = []
  PROGRESSION.forEach((name, bar) => {
    const [root, padNotes, arp] = CHORDS[name]
    const t0 = bar * BAR
    // the strings hold the chord across the bar, the bass sits underneath
    events.push([t0, (time) => pad.triggerAttackRelease(padNotes, BAR * 1.05, time, 0.6)])
    events.push([t0, (time) => bass.triggerAttackRelease(root, BEAT * 3.2, time)])
    events.push([t0 + BEAT * 2, (time) => bass.triggerAttackRelease(root, BEAT * 1.6, time, 0.6)])
    // the harp runs through the chord in eighth notes, rising and falling
    const order = bar % 2 ? [0, 2, 1, 3, 2, 3, 1, 2] : [0, 1, 2, 3, 2, 1, 2, 3]
    order.forEach((idx, k) => events.push([t0 + k * BEAT * 0.5, (time) => harp.triggerAttackRelease(arp[idx], BEAT * 1.4, time, k % 4 === 0 ? 0.55 : 0.38)]))
    // a hush of shaker on the offbeats and a soft drum to mark every other bar
    for (let k = 0; k < 8; k++) if (k % 2) events.push([t0 + k * BEAT * 0.5, (time) => shaker.triggerAttackRelease(0.04, time, 0.5)])
    if (bar % 2 === 0) events.push([t0, (time) => drum.triggerAttackRelease('D2', '8n', time, 0.6)])
    // now and then a glint of high chimes
    if (bar % 4 === 3) events.push([t0 + BEAT * 2.5, (time) => glint.triggerAttackRelease([GLINTS[Math.floor(Math.random() * GLINTS.length)], GLINTS[Math.floor(Math.random() * GLINTS.length)]], '8n', time, 0.5)])
  })
  // the flute: each bar picks one of its two phrases, so every pass through the loop differs a little
  FLUTE_BARS.forEach((bar) => {
    const options = PHRASES[PROGRESSION[bar]]
    events.push([bar * BAR, (time) => {
      const phrase = options[Math.floor(Math.random() * options.length)]
      const now = time
      phrase.forEach(([note, start, len]) => {
        flute.triggerAttackRelease(note, Math.max(0.12, len * BEAT * 0.94), now + start * BEAT, 0.7)
        breath.triggerAttackRelease(0.08, now + start * BEAT, 0.5)
      })
    }])
  })

  const part = new Tone.Part((time, fn) => fn(time), events.map(([t, fn]) => [t, fn]))
  part.loop = true
  part.loopEnd = PROGRESSION.length * BAR

  return {
    bus,
    part,
    dispose() { part.dispose(); nodes.forEach((n) => n.dispose?.()) },
  }
}

// ---- the player --------------------------------------------------------------------------------
const MUSIC_DB = -12 // how loud it sits under everything else
let Tone = null, loading = null, score = null, running = false, wanted = false

const fadeTo = (db, secs) => { if (score) score.bus.volume.rampTo(db, secs) }

const apply = async () => {
  if (!wanted) return
  if (sound.muted) {
    if (running) { fadeTo(-60, 1.2); setTimeout(() => { if (sound.muted && Tone) { Tone.getTransport().pause(); running = false } }, 1400) }
    return
  }
  loading ??= import('tone').then(async (m) => { Tone = m; await Tone.start() })
  await loading
  if (!score) {
    Tone.getTransport().bpm.value = BPM
    score = buildScore(Tone, Tone.getDestination())
    score.bus.volume.value = -60
    score.part.start(0)
  }
  if (!running) { Tone.getTransport().start(); running = true }
  fadeTo(MUSIC_DB, 5) // arrives slowly, as the book opens
}

sound.subscribe(() => { apply() })

export const music = {
  // begin (or resume) the music; call it from a click, with sound allowed
  start() { wanted = true; apply() },
}
