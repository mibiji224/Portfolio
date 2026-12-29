import Intro from './components/Intro'
import Page from './components/Page'
import PaperBackground from './components/PaperBackground'
import WatercolorTrail from './components/WatercolorTrail'
import { useEffect, useState } from 'react'
import BookGate from './components/BookGate'
import { loadSohne } from './lib/fonts'
import { initSfx } from './lib/sound'

loadSohne()

export default function App() {
  useEffect(() => initSfx(), [])
  // the book on the front door: the introduction begins when it is opened
  const [opened, setOpened] = useState(false)
  const [gone, setGone] = useState(false)
  return (
    <>
      {/* the paper is the surface the whole site sits on; it stays put while the content scrolls */}
      <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: -1 }}>
        <PaperBackground />
      </div>
      <WatercolorTrail />
      {opened ? <Intro /> : <section id="top" style={{ height: '100svh', minHeight: 480 }} />}
      {!gone && <BookGate onOpen={() => setOpened(true)} onDone={() => setGone(true)} />}
      <Page />
    </>
  )
}
