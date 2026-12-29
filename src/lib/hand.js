// Which section headings have been written, and which scribbles have reached their heading. The
// scribble behind the page waits for the heading above it to be written before it sets off, and a
// heading waits for the scribble to arrive before it is written, so the pencil is always one
// continuous line: heading, scribble, heading.
const done = new Set()
const linked = new Set()
const subs = new Set()
const ping = () => subs.forEach((f) => f())

export const hand = {
  linking: false, // true while a Scribble is on the page (without one, headings do not wait)
  isDone: (i) => done.has(i),
  isLinked: (i) => linked.has(i),
  markDone(i) { done.add(i); ping() },
  markLinked(i) { linked.add(i); ping() },
  subscribe(f) { subs.add(f); return () => subs.delete(f) },
}
