import { MONO } from '../lib/fonts'

// "Where you are" strip for the turning ring: the current number, a row of dots with the active
// one stretched into a pill, and the total. A long list shares 14 dots between its items.
export default function ScrollDots({ count, position, className = '' }) {
  const dots = Math.min(count, 14)
  const active = Math.max(0, Math.min(count - 1, Math.round(position)))
  const activeDot = count > 1 ? Math.round((position / (count - 1)) * (dots - 1)) : 0
  const pad = (n) => String(n).padStart(2, '0')
  const num = { fontFamily: MONO, fontSize: 10, letterSpacing: '0.1em', color: '#6b665f', fontVariantNumeric: 'tabular-nums' }

  return (
    <div className={`flex items-center justify-center gap-3 ${className}`}>
      <span style={num}>{pad(active + 1)}</span>
      <div className="flex gap-1.5">
        {Array.from({ length: dots }, (_, i) => (
          <div
            key={i}
            className="h-1.5 rounded-full transition-all duration-300"
            style={{ width: i === activeDot ? 20 : 6, background: i === activeDot ? '#1f1d1a' : '#57534f', opacity: i === activeDot ? 0.9 : 0.35 }}
          />
        ))}
      </div>
      <span style={num}>{pad(count)}</span>
    </div>
  )
}
