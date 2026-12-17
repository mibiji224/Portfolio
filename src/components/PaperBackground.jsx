// Fine-tooth watercolor paper: a neutral, cool off-white with a dense, shallow, pebbly
// grain and a very faint woven structure. Generated with SVG filters (no image to ship,
// sharp at any size).
// Layers, bottom to top:
//   1. a neutral off-white base, almost flat
//   2. barely-there soft gray tonal drift (the blotchiness of real sheets)
//   3. the tooth: tiny rounded bumps plus a faint horizontal/vertical weave, used as a
//      height map and lit from the upper left, so every bump has a bright and a shaded side
export default function PaperBackground() {
  return (
    <svg
      aria-hidden="true"
      width="100%"
      height="100%"
      style={{ position: 'absolute', inset: 0, display: 'block' }}
    >
      <defs>
        <radialGradient id="paper-base" cx="50%" cy="46%" r="85%">
          <stop offset="0%" stopColor="#f3f2ed" />
          <stop offset="100%" stopColor="#ebeae3" />
        </radialGradient>

        <filter id="paper-grain" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          {/* soft, neutral tonal drift */}
          <feTurbulence type="fractalNoise" baseFrequency="0.0045 0.006" numOctaves="3" seed="8" result="mott" />
          <feColorMatrix in="mott" type="matrix"
            values="0 0 0 0 0.72  0 0 0 0 0.72  0 0 0 0 0.68  0.38 0 0 0 -0.15" result="mottTint" />
          <feMerge result="toned">
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="mottTint" />
          </feMerge>

          {/* tooth: tiny pebbles ... */}
          <feTurbulence type="fractalNoise" baseFrequency="0.23" numOctaves="3" seed="5" result="pebbles" />
          {/* ... and a faint weave, finer across than along, like pressed linen */}
          <feTurbulence type="fractalNoise" baseFrequency="0.5 0.09" numOctaves="2" seed="12" result="weave" />
          <feComposite in="pebbles" in2="weave" operator="arithmetic" k1="0" k2="0.72" k3="0.28" k4="0" result="height" />
          <feGaussianBlur in="height" stdDeviation="0.8" result="heightSoft" />
          <feDiffuseLighting in="heightSoft" lightingColor="#ffffff" surfaceScale="0.85" diffuseConstant="1.14" result="tooth">
            <feDistantLight azimuth="225" elevation="62" />
          </feDiffuseLighting>
          <feBlend in="toned" in2="tooth" mode="multiply" />
        </filter>
      </defs>

      <rect width="100%" height="100%" fill="url(#paper-base)" filter="url(#paper-grain)" />
    </svg>
  )
}
