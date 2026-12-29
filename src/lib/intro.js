import { useSyncExternalStore } from 'react'

// Whether the introduction (the pencil drawing and the watercolor name) has finished playing.
// Things that would compete with it, like the watercolor cursor, wait for this.
let done = false
const subs = new Set()

export const intro = {
  get done() { return done },
  finish() { if (!done) { done = true; subs.forEach((f) => f()) } },
  subscribe(f) { subs.add(f); return () => subs.delete(f) },
}
export const useIntroDone = () => useSyncExternalStore(intro.subscribe, () => done, () => false)
