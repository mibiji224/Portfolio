import { createElement, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, GripVertical, Image as ImageIcon, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import './admin.css'

// The pieces every section of the site manager is built from. Plain elements and the .adm-* rules
// in admin.css: no component library, so the manager is drawn in the site's own paper and ink.

// ─── Supabase Storage ──────────────────────────────────────────────────────────

export async function uploadImage(file, folder = 'projects') {
  const ext = file.name.split('.').pop()
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const { error } = await supabase.storage.from('portfolio-assets').upload(path, file, {
    cacheControl: '31536000', // 1 year CDN cache
    upsert: false,
  })
  if (error) throw error
  const { data } = supabase.storage.from('portfolio-assets').getPublicUrl(path)
  return data.publicUrl
}

// Object URL for a picked file, released when the file changes or goes away.
export function useObjectUrl(file) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!file) { setUrl(''); return }
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])
  return url
}

// ─── Feedback ──────────────────────────────────────────────────────────────────

export const Spinner = () => <span className="adm-spin" aria-hidden="true" />

export function Toast({ message, type }) {
  if (!message) return null
  const bad = type === 'error'
  return (
    <div role="status" className={`adm-toast ${bad ? 'error' : 'success'}`}>
      {bad ? <AlertCircle /> : <CheckCircle2 />}
      <span>{message}</span>
    </div>
  )
}

export const EmptyState = ({ icon: Icon = ImageIcon, title, body, action }) => (
  <div className="adm-empty">
    <span className="ic">{createElement(Icon)}</span>
    <b>{title}</b>
    {body && <p>{body}</p>}
    {action && <div className="act">{action}</div>}
  </div>
)

export const Chip = ({ tone = 'neutral', children }) => <span className={`adm-chip ${tone}`}>{children}</span>

export const Btn = ({ kind = '', size = '', className = '', ...props }) => (
  <button type="button" className={`adm-btn ${kind} ${size} ${className}`} {...props} />
)

// ─── Form pieces ───────────────────────────────────────────────────────────────

export const Field = ({ label, hint, error, children }) => (
  <div className="adm-field">
    <label className="adm-lab">{label}</label>
    {children}
    {error ? <p className="adm-err">{error}</p> : hint && <p className="adm-hint">{hint}</p>}
  </div>
)

export const Input = ({ className = '', ...props }) => <input className={`adm-in ${className}`} {...props} />
export const Textarea = ({ className = '', ...props }) => <textarea className={`adm-ta ${className}`} {...props} />

export const Switch = ({ checked, onChange, label, hint }) => (
  <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="adm-switch">
    <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
    <span className="adm-track"><i /></span>
  </button>
)

// Pick one option from a few, shown as pills.
export const Segmented = ({ value, onChange, options }) => (
  <div role="radiogroup" className="adm-seg">
    {options.map((o) => (
      <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
    ))}
  </div>
)

// Clickable drop zone that hands back picked files.
export const DropZone = ({ onFiles, multiple, title, hint }) => {
  const [over, setOver] = useState(false)
  const pick = (list) => {
    const files = Array.from(list || []).filter((f) => f.type.startsWith('image/'))
    if (files.length) onFiles(multiple ? files : files.slice(0, 1))
  }
  return (
    <label
      className={`adm-drop ${over ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files) }}
    >
      <Upload />
      <b>{title}</b>
      <small>{hint}</small>
      <input type="file" accept="image/*" multiple={multiple} onChange={(e) => { pick(e.target.files); e.target.value = '' }} />
    </label>
  )
}

// ─── Lists ─────────────────────────────────────────────────────────────────────

export const SectionHeader = ({ title, description, count, query, onQuery, onNew, newLabel }) => (
  <>
    <header className="adm-head">
      <div>
        <p className="adm-kicker">Site manager</p>
        <h1 className="adm-title">{title}</h1>
        {description && <p className="adm-sub">{description}</p>}
      </div>
      {onNew && <Btn kind="primary" onClick={onNew}><Plus /> {newLabel}</Btn>}
    </header>
    {onQuery && count > 0 && (
      <div className="adm-search">
        <Search />
        <Input type="search" className="pill" value={query} onChange={(e) => onQuery(e.target.value)} placeholder={`Search ${count} ${count === 1 ? 'item' : 'items'}`} aria-label="Search" />
      </div>
    )}
  </>
)

export const Row = ({ noThumb, thumb, title, meta, chip, onEdit, onDelete, deleting, handle, liRef, liStyle, dragging }) => (
  <li ref={liRef} style={liStyle} className={`adm-row ${dragging ? 'dragging' : ''}`}>
    {handle}
    <button type="button" className="adm-rowmain" onClick={onEdit}>
      {!noThumb && <span className="adm-ph">{thumb ? <img src={thumb} alt="" /> : <ImageIcon size={20} />}</span>}
      <span className="adm-rowtext"><b>{title}</b><small>{meta}</small></span>
    </button>
    {chip}
    <div style={{ display: 'flex', flex: 'none' }}>
      <button type="button" className="adm-icon" onClick={onEdit} aria-label={`Edit ${title}`}><Pencil /></button>
      <button type="button" className="adm-icon del" onClick={onDelete} disabled={deleting} aria-label={`Delete ${title}`}>{deleting ? <Spinner /> : <Trash2 />}</button>
    </div>
  </li>
)

export const Grip = ({ label, disabled, ...rest }) => (
  <button type="button" className="adm-grip" disabled={disabled} aria-label={`Reorder ${label}`} title={disabled ? 'Clear the search to reorder' : 'Drag to reorder'} {...rest}><GripVertical /></button>
)

export const ListSkeleton = () => (
  <ul className="adm-list adm-skel" aria-busy="true">{[0, 1, 2].map((i) => <li key={i} />)}</ul>
)

// ─── Dialogs ───────────────────────────────────────────────────────────────────

// Escape closes, the page behind stops scrolling, and the panel takes focus.
function useModal(open, onEscape) {
  useEffect(() => {
    if (!open) return
    const key = (e) => { if (e.key === 'Escape') onEscape() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    addEventListener('keydown', key)
    return () => { removeEventListener('keydown', key); document.body.style.overflow = prev }
  }, [open, onEscape])
}

export function ConfirmDialog({ open, title, body, confirmLabel, busy, onConfirm, onCancel }) {
  const cancel = () => { if (!busy) onCancel() }
  useModal(open, cancel)
  if (!open) return null
  return createPortal(
    <div className="adm adm-scope" style={{ minHeight: 0, background: 'none' }}>
      <div className="adm-scrim" style={{ zIndex: 70 }} onClick={cancel} />
      <div className="adm-dlg" role="alertdialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="acts">
          <Btn onClick={onCancel} disabled={busy}>Keep it</Btn>
          <Btn kind="danger" onClick={onConfirm} disabled={busy}>{busy && <Spinner />} {confirmLabel}</Btn>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// The editor: a panel that slides in from the right so the list stays in view. Closing with unsaved
// edits asks first. The form lives inside, so Enter and the footer button both save.
export function Sheet({ open, onClose, title, description, dirty, saving, submitLabel, onSubmit, children }) {
  const [asking, setAsking] = useState(false)
  const [shown, setShown] = useState(true)
  const t = useRef(0)
  const request = () => {
    if (saving || asking) return
    if (dirty) setAsking(true); else onClose()
  }
  useModal(open, request)
  // the panel stays mounted while it slides out
  useEffect(() => { clearTimeout(t.current); if (open) setShown(true); else t.current = setTimeout(() => setShown(false), 220); return () => clearTimeout(t.current) }, [open])
  if (!shown) return null
  return createPortal(
    <div className="adm adm-scope" style={{ minHeight: 0, background: 'none' }}>
      <div className={`adm-scrim ${open ? '' : 'out'}`} onClick={request} />
      <aside className={`adm-sheet ${open ? '' : 'out'}`} role="dialog" aria-modal="true" aria-label={title}>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
          <div className="adm-sheet-h">
            <div><h2>{title}</h2><p>{description}</p></div>
            <button type="button" className="adm-icon" onClick={request} aria-label="Close"><X /></button>
          </div>
          <div className="adm-sheet-b">{children}</div>
          <div className="adm-sheet-f">
            <small>{dirty ? 'You have unsaved changes.' : 'No changes yet.'}</small>
            <div>
              <Btn onClick={request}>Cancel</Btn>
              <Btn kind="primary" type="submit" disabled={saving || !dirty}>{saving && <Spinner />} {saving ? 'Saving' : submitLabel}</Btn>
            </div>
          </div>
        </form>
      </aside>
      <ConfirmDialog open={asking} title="Discard your changes?" body="What you've typed here hasn't been saved and will be lost." confirmLabel="Discard changes"
        onCancel={() => setAsking(false)} onConfirm={() => { setAsking(false); onClose() }} />
    </div>,
    document.body,
  )
}
