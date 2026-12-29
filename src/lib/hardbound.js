// The drawing behind the hardbound books: the gilt emblems, the leather-and-gilt binding, and the
// spine with its raised bands, title and emblem. Used by the pile of books and by the library shelf.
export const SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif'
export const BANDS = [0.14, 0.3, 0.7, 0.86]


// ---- gilt emblems, drawn around 0,0 in a 100-unit box ---------------------------------------
export const P = (g, d, fill) => { const p = new Path2D(d); fill ? g.fill(p) : g.stroke(p) }
export const MARKS = {
  code: (g) => { P(g, 'M-16-30L-48 0L-16 30'); P(g, 'M16-30L48 0L16 30'); P(g, 'M10-44L-10 44') },
  nib: (g) => { P(g, 'M0-48L24 8L0 46L-24 8Z', 1); g.save(); g.globalCompositeOperation = 'destination-out'; P(g, 'M0 4V30'); g.restore(); g.beginPath(); g.arc(0, 2, 5, 0, 7); g.stroke() },
  leaf: (g) => { P(g, 'M0 48C-42 22-32-30 0-48C32-30 42 22 0 48Z', 1); g.save(); g.strokeStyle = '#00000055'; P(g, 'M0 48V-30'); g.restore() },
  spark: (g) => P(g, 'M0-50L11-11L50 0L11 11L0 50L-11 11L-50 0L-11-11Z', 1),
  phone: (g) => { g.beginPath(); g.roundRect(-24, -46, 48, 92, 9); g.stroke(); g.beginPath(); g.arc(0, 33, 4, 0, 7); g.fill(); P(g, 'M-8-34H8') },
}
export const pickMark = (p) => {
  if (p.tags?.includes('AI automation')) return 'spark'
  if (p.tags?.includes('Mobile app development')) return 'phone'
  if (p.category === 'graphics') return 'nib'
  if (p.category !== 'development') return 'leaf'
  return 'code'
}
// ---- canvas helpers -------------------------------------------------------------------------
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
export const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
let seed = 7
export const setSeed = (s) => { seed = s }
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

// Binding art is drawn twice: once in colour, once as a surface map (R height, G roughness, B metal).
export function binding(w, h, color, draw) {
  const [a, g] = mk(w, h), [m, k] = mk(w, h)
  rect(g, color, 0, 0, w, h); rect(k, 'rgb(140,150,0)', 0, 0, w, h)
  for (let i = 0; i < (w * h) / 160; i++) {
    const x = rnd() * w, y = rnd() * h, r = 1 + rnd() * 3, d = rnd() < 0.5
    g.fillStyle = d ? 'rgba(0,0,0,.07)' : 'rgba(255,240,210,.045)'; g.beginPath(); g.arc(x, y, r * 1.6, 0, 7); g.fill()
    k.fillStyle = d ? 'rgba(90,170,0,.5)' : 'rgba(185,130,0,.5)'; k.beginPath(); k.arc(x, y, r, 0, 7); k.fill()
  }
  const e = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.68)
  e.addColorStop(0, 'rgba(255,235,200,.09)'); e.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = e; g.fillRect(0, 0, w, h)
  for (const [c, s] of [[g, '#ffd777'], [k, 'rgb(60,95,200)']]) { c.fillStyle = c.strokeStyle = s; c.lineCap = c.lineJoin = 'round'; draw(c) }
  return [a, m]
}
export const spine = (b, h) => {
  const w = 1536, H = Math.round((w * h) / 3.6)
  return binding(w, H, b.color, (g) => {
    const X = (u) => u * w, m = H * 0.17
    for (const u of BANDS) { g.lineWidth = 4; for (const d of [-0.0165, 0.0165]) { g.beginPath(); g.moveTo(X(u + d), 0); g.lineTo(X(u + d), H); g.stroke() } }
    for (const u of [0.018, 0.03, 0.97, 0.982]) { g.lineWidth = u === 0.018 || u === 0.982 ? 7 : 3; g.beginPath(); g.moveTo(X(u), 0); g.lineTo(X(u), H); g.stroke() }
    g.lineWidth = 3; g.strokeRect(X(0.326), m, X(0.348), H - 2 * m); g.textAlign = 'center'; g.textBaseline = 'middle'
    const fs = Math.min(H * 0.44, 72); g.font = `700 ${fs}px ${SERIF}`; g.fillText(b.title, w / 2, H / 2 + fs * 0.06, X(0.32))
    g.font = `italic ${Math.min(fs * 0.82, 52)}px ${SERIF}`; g.fillText(b.author, X(0.78), H / 2 + 2, X(0.12))
    for (const u of [0.22, 0.085, 0.915]) {
      g.save(); g.translate(X(u), H / 2); const s = (H / 100) * (u === 0.22 ? 0.62 : 0.4); g.scale(s, s); g.lineWidth = 6
      u === 0.22 ? MARKS[b.mark](g) : P(g, 'M0-50L16-16L50 0L16 16L0 50L-16 16L-50 0L-16-16Z', 1); g.restore()
    }
  })
}

