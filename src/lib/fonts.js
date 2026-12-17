// Söhne is a licensed font, so its files are not in the repo (see public/fonts/README.md).
// This registers whichever of them exist, and silently skips the rest, so the site works
// with the Helvetica-style fallback now and switches to Söhne the moment the files appear.
const FACES = [
  ['Söhne', 'soehne-leicht', 300],
  ['Söhne', 'soehne-buch', 400],
  ['Söhne', 'soehne-kraftig', 500],
  ['Söhne', 'soehne-halbfett', 600],
  ['Söhne Mono', 'soehne-mono-buch', 400],
]

export function loadSohne() {
  if (typeof FontFace === 'undefined') return
  FACES.forEach(([family, file, weight]) => {
    const face = new FontFace(family, `url(/fonts/${file}.woff2) format('woff2')`, { weight: String(weight), display: 'swap' })
    face.load().then((f) => document.fonts.add(f)).catch(() => {})
  })
}

export const SANS = "'Söhne', 'Helvetica Neue', Helvetica, Arial, sans-serif"
export const MONO = "'Söhne Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
