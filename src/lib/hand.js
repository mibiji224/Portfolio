// Which section headings have been written out so far. The scribble that runs down the margin
// waits for the heading above it to finish before it carries on to the next one.
const done = new Set()
const subs = new Set()

export const hand = {
  isDone: (i) => done.has(i),
  markDone(i) { done.add(i); subs.forEach((f) => f()) },
  reset() { done.clear(); subs.forEach((f) => f()) },
  subscribe(f) { subs.add(f); return () => subs.delete(f) },
}
