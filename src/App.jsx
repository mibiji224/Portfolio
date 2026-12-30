import Intro from './components/Intro'
import Page from './components/Page'
import PaperBackground from './components/PaperBackground'
import WatercolorTrail from './components/WatercolorTrail'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import AdminLock from './components/AdminLock'
import ProtectedRoute from './components/ProtectedRoute'
import BookGate from './components/BookGate'
import { loadSohne } from './lib/fonts'
import { initSfx } from './lib/sound'

loadSohne()

const Dashboard = lazy(() => import('./admin/Dashboard'))

function Site() {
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
      {/* a small lock in the corner that leads to the site manager */}
      <AdminLock />
    </>
  )
}

// the site is everything but /admin, which is the site manager (the owner's Google account only)
export default function App() {
  return (
    <Routes>
      <Route path="/admin" element={<ProtectedRoute><Suspense fallback={null}><Dashboard /></Suspense></ProtectedRoute>} />
      <Route path="*" element={<Site />} />
    </Routes>
  )
}
