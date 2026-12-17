import Intro from './components/Intro'
import Page from './components/Page'
import PaperBackground from './components/PaperBackground'
import WatercolorTrail from './components/WatercolorTrail'
import { useEffect } from 'react'
import { loadSohne } from './lib/fonts'
import { initSfx } from './lib/sound'

loadSohne()

export default function App() {
  useEffect(() => initSfx(), [])
  return (
    <>
      {/* the paper is the surface the whole site sits on; it stays put while the content scrolls */}
      <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: -1 }}>
        <PaperBackground />
      </div>
      <Intro />
      <Page />
      <WatercolorTrail />
    </>
  )
}
