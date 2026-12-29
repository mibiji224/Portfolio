import { TOOL_LOGOS } from '../lib/toolLogos'

// logos that have no file in /public/logos: small drawn marks in the tools' own colours
const ALIAS = { 'Photoshop': 'Adobe Photoshop', 'VS Code': 'VSCode' }
const S = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
const DRAWN = {
  'Next.js': <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#111" /><path d="M8.5 7.5v9M8.5 7.5l8 9.5" stroke="#fff" strokeWidth="1.8" {...S} /><path d="M16 7.5v4.5" stroke="#fff" strokeWidth="1.8" {...S} /></svg>,
  'Vite': <svg viewBox="0 0 24 24"><path d="M21.5 4 12.3 21a.6.6 0 0 1-1.05 0L2.4 4a.6.6 0 0 1 .62-.9l9 1.6 8.9-1.6a.6.6 0 0 1 .58.9Z" fill="#8b5cf6" /><path d="m15.5 3.4-5.2 1 .4 6.6 2.4-.5-.7 5.2 3.4-6.6-2.2.5Z" fill="#fcd34d" /></svg>,
  'REST APIs': <svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#0f766e" /><path d="M9 7.5 5.5 12 9 16.5M15 7.5 18.5 12 15 16.5" stroke="#fff" strokeWidth="1.8" {...S} /><path d="m13 7-2 10" stroke="#fff" strokeWidth="1.8" {...S} /></svg>,
  'Supabase': <svg viewBox="0 0 24 24"><path d="M13.4 22c-.5.6-1.4.2-1.4-.5v-8.7h8.6c1 0 1.500 1.100.9 1.800Z" fill="#3ecf8e" opacity=".7" /><path d="M10.600 2c.5-.6 1.400-.2 1.400.5v8.700H3.400c-1 0-1.500-1.100-.9-1.800Z" fill="#3ecf8e" /></svg>,
  'Prisma': <svg viewBox="0 0 24 24"><path d="m3.5 15.500 8-13.500a.6.6 0 0 1 1.050 0l8.500 17.200a.6.6 0 0 1-.4.850l-11.700 2.800a.6.6 0 0 1-.65-.3Z" fill="#0c344b" /><path d="m12 7 5.500 11-9 2.200Z" fill="#fff" /></svg>,
  'Genkit': <svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#ffca28" /><path d="m12 4.500 1.700 5.800 5.800 1.700-5.800 1.700L12 19.500l-1.700-5.800L4.500 12l5.800-1.700Z" fill="#f57c00" /></svg>,
  'Vercel': <svg viewBox="0 0 24 24"><path d="M12 3 22 20.500H2Z" fill="#111" /></svg>,
  'Google Analytics 4': <svg viewBox="0 0 24 24"><rect x="15.500" y="2.500" width="6" height="19" rx="3" fill="#f9ab00" /><rect x="8.500" y="9.500" width="6" height="12" rx="3" fill="#e37400" /><circle cx="5" cy="18.500" r="3" fill="#e37400" /></svg>,
}

export default function ToolChip({ name }) {
  const key = ALIAS[name] || name
  const src = TOOL_LOGOS[key]
  return (
    <span className="inline-flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4" style={{ borderColor: 'rgba(31,29,26,.18)', background: 'rgba(255,255,255,.7)', color: '#1f1d1a', fontSize: 14, fontWeight: 500, boxShadow: '0 1px 0 rgba(255,255,255,.8) inset, 0 2px 6px rgba(31,29,26,.07)' }}>
      <span aria-hidden="true" className="grid place-items-center rounded-full" style={{ width: 30, height: 30, background: '#fff', boxShadow: 'inset 0 0 0 1px rgba(31,29,26,.1)' }}>
        {src ? <img src={src} alt="" width="20" height="20" loading="lazy" style={{ width: 20, height: 20, objectFit: 'contain' }} />
          : DRAWN[key] ? <span style={{ width: 20, height: 20, display: 'block' }}>{DRAWN[key]}</span> : null}
      </span>
      {name}
    </span>
  )
}
