import { createPencilSound } from './pencilSound'
import { sound } from './sound'

// The pencil, for every line the page draws live: the ruled lines and sketch in the intro, the scribble
// between headings, the underlines. Each stroke that is being drawn has a scratch of its own, so what you
// hear is exactly how many strokes are going down at once: one line, one scratch; four lines at the same
// time, four scratches. Whoever is drawing calls `pencilLine.stroke(id, speed, angle)` every frame its
// stroke makes progress; a stroke goes quiet a moment after the calls stop, so a line that is waiting (or
// done) is silent. Strokes are given at most MAX voices, so a crowd of them shares. It follows the site's
// sound switch.
const MAX = 6
let snd = null, lastFrame = 0, raf = 0
const voices = new Map() // key -> { ctl, level, heading, lastTouch }

const ensure = () => {
  if (snd || typeof window === 'undefined') return
  snd = createPencilSound()
  if (!snd) return
  snd.setMuted(sound.muted)
  sound.subscribe(() => snd?.setMuted(sound.muted))
}

const loop = (now) => {
  raf = 0
  const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016)
  lastFrame = now
  let alive = false, active = 0
  for (const v of voices.values()) if (now - v.lastTouch < 90) active += 1
  const share = 1 / Math.sqrt(Math.max(1, active)) // a crowd of strokes is louder than one, but not a wall of noise
  for (const v of voices.values()) {
    const drawing = now - v.lastTouch < 90
    v.ctl.frame(dt, drawing ? v.level : 0, v.heading, share)
    if (drawing || v.ctl.level > 0.002) alive = true
  }
  if (alive) raf = requestAnimationFrame(loop)
}

export const pencilLine = {
  // `speed` is 0..1; `angle` is the direction the pencil is travelling, in radians
  stroke(id, speed = 1, angle = 0, kind = 'pencil') {
    ensure()
    if (!snd) return
    const key = typeof id === 'number' ? id % MAX : id
    let v = voices.get(key)
    if (!v) { v = { ctl: snd.scratch({ kind }), level: 0, heading: 0, lastTouch: 0 }; voices.set(key, v) }
    v.level = speed; v.heading = angle; v.lastTouch = performance.now()
    if (!raf) { lastFrame = v.lastTouch; raf = requestAnimationFrame(loop) }
  },
  // a single line, for callers that only ever draw one at a time
  touch(speed = 1, angle = 0) { this.stroke('main', speed, angle) },
}
