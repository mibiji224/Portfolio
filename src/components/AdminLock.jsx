import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Lock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Btn, Spinner } from '../admin/ui'

// Set just before leaving for Google, read when the session comes back.
const LOGIN_FLAG = 'admin-login-started'

// A small lock in the corner of the site: it only shows when you reach for it. Signed out it opens
// the Google sign-in card; signed in it goes straight to the site manager at /admin.
export default function AdminLock() {
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { session, authError, signInWithGoogle } = useAuth()
  const navigate = useNavigate()

  // returning from Google with the wrong account: show why
  useEffect(() => {
    if (!authError) return
    setIsOpen(true)
    try { sessionStorage.removeItem(LOGIN_FLAG) } catch { /* storage blocked */ }
  }, [authError])

  // Google sends the browser back to the site root, so the manager opens here once the session
  // arrives, but only for a sign-in started from this lock (not a session restored on a normal visit)
  useEffect(() => {
    if (!session) return
    let started = false
    try { started = sessionStorage.getItem(LOGIN_FLAG) === '1'; sessionStorage.removeItem(LOGIN_FLAG) } catch { /* the lock click still opens /admin */ }
    if (started) navigate('/admin', { replace: true })
  }, [session, navigate])

  useEffect(() => {
    if (!isOpen) return
    const key = (e) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [isOpen])

  const close = () => { setIsOpen(false); setError('') }
  const onLock = () => (session ? navigate('/admin') : setIsOpen(true))

  const google = async () => {
    setError(''); setLoading(true)
    try { sessionStorage.setItem(LOGIN_FLAG, '1') } catch { /* see above */ }
    const { error } = await signInWithGoogle()
    // on success the browser leaves for Google, so there is nothing to close
    if (error) {
      try { sessionStorage.removeItem(LOGIN_FLAG) } catch { /* see above */ }
      setLoading(false); setError(error.message)
    }
  }

  return (
    <>
      <button type="button" className="adm adm-lock" style={{ minHeight: 0, background: undefined }} onClick={onLock} aria-label="Site manager login"><Lock size={14} /></button>
      {isOpen && createPortal(
        <div className="adm adm-scope" style={{ minHeight: 0, background: 'none' }}>
          <div className="adm-scrim" onClick={close} />
          <div className="adm-dlg" role="dialog" aria-modal="true" aria-label="Site manager login">
            <p className="adm-kicker">Site manager</p>
            <h2 style={{ marginTop: 8 }}>Sign in to edit the site</h2>
            <p>Only the site owner's Google account is let in.</p>
            {(error || authError) && <p style={{ color: 'var(--bad)', fontWeight: 600, fontSize: 13.5 }}>{error || authError}</p>}
            <div className="acts" style={{ justifyContent: 'space-between' }}>
              <Btn onClick={close}>Not now</Btn>
              <Btn kind="primary" onClick={google} disabled={loading}>{loading ? <><Spinner /> Redirecting</> : 'Continue with Google'}</Btn>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
