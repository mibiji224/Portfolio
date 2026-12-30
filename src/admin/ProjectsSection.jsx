import { useEffect, useMemo, useState } from 'react'
import { FolderGit2, Plus, X } from 'lucide-react'
import { db } from '../hooks/usePortfolioData'
import { useCrud } from './crud'
import {
  Btn, Chip, ConfirmDialog, DropZone, EmptyState, Field, Input, ListSkeleton, Row, SectionHeader, Segmented,
  Sheet, Switch, Textarea, uploadImage, useObjectUrl,
} from './ui'

const CATEGORIES = [
  { value: 'development', label: 'Development' },
  { value: 'graphics', label: 'Graphics' },
  { value: 'art', label: 'Creative art' },
]
const categoryLabel = (value) => CATEGORIES.find((c) => c.value === value)?.label ?? value
const dayOf = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10))
const nice = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

const formFor = (row) => ({
  title: row?.title ?? '',
  subtitle: row?.subtitle ?? '',
  description: row?.description ?? '',
  category: row?.category ?? 'development',
  tech_stack: Array.isArray(row?.tech_stack) ? row.tech_stack.join(', ') : row?.tech_stack ?? '',
  demo_url: row?.demo_url ?? '',
  github_url: row?.github_url ?? '',
  is_coming_soon: row?.is_coming_soon ?? false,
  date: dayOf(row?.created_at),
})

const Thumb = ({ src, label, onRemove }) => (
  <div className="adm-thumb">
    <img src={src} alt="" />
    {label && <em>{label}</em>}
    <button type="button" onClick={onRemove} aria-label="Remove image"><X /></button>
  </div>
)
const NewImage = ({ file, onRemove }) => <Thumb src={useObjectUrl(file)} label="New" onRemove={onRemove} />

function ProjectEditor({ open, row, onClose, onSaved, toast }) {
  const initial = useMemo(() => formFor(row), [row])
  const [form, setForm] = useState(initial)
  const [kept, setKept] = useState(row?.images ?? [])
  const [files, setFiles] = useState([])
  const [saving, setSaving] = useState(false)
  const [tried, setTried] = useState(false)

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const dirty = JSON.stringify(form) !== JSON.stringify(initial) || files.length > 0 || kept.length !== (row?.images ?? []).length

  const save = async () => {
    setTried(true)
    if (!form.title.trim()) return
    setSaving(true)
    try {
      const uploaded = await Promise.all(files.map((f) => uploadImage(f)))
      const { date, ...rest } = form
      const payload = {
        ...rest,
        title: form.title.trim(),
        tech_stack: form.tech_stack ? form.tech_stack.split(',').map((s) => s.trim()).filter(Boolean) : [],
        images: [...kept, ...uploaded.map((src) => ({ src, caption: form.title.trim() }))],
      }
      // the date decides the order on the site: newest on top. Left alone unless it was changed.
      if (date !== initial.date) payload.created_at = new Date(`${date}T12:00:00`).toISOString()
      const { error } = row ? await db.projects.update(row.id, payload) : await db.projects.insert(payload)
      if (error) throw error
      toast(row ? 'Project saved' : 'Project added', 'success')
      onSaved()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={row ? 'Edit project' : 'New project'} description={row ? row.title : 'Shown in the Projects library of your site.'}
      dirty={dirty} saving={saving} submitLabel={row ? 'Save changes' : 'Add project'} onSubmit={save}>
      <Field label="Title" error={tried && !form.title.trim() ? 'Give the project a title.' : ''}>
        <Input value={form.title} onChange={set('title')} placeholder="BiteTrack" autoFocus />
      </Field>
      <Field label="Tagline or type" hint="A few words under the title. For art and graphics, the kind of piece, such as Illustration.">
        <Input value={form.subtitle} onChange={set('subtitle')} placeholder="Nutrition tracker app" />
      </Field>
      <Field label="Which shelf does it belong to?">
        <Segmented value={form.category} onChange={(category) => setForm({ ...form, category })} options={CATEGORIES} />
      </Field>
      <Field label="Description">
        <Textarea rows={4} value={form.description} onChange={set('description')} placeholder="What it is and what you did." />
      </Field>
      <Field label="Tools used" hint="Separate with commas.">
        <Input value={form.tech_stack} onChange={set('tech_stack')} placeholder="React, Tailwind CSS, Supabase" />
      </Field>

      <Field label="Pictures" hint="The first picture is the cover. Add several and they are laid out as a comic page in the book.">
        {(kept.length > 0 || files.length > 0) && (
          <div className="adm-thumbs">
            {kept.map((img, i) => <Thumb key={img.src} src={img.src} onRemove={() => setKept(kept.filter((_, idx) => idx !== i))} />)}
            {files.map((file, i) => <NewImage key={`${file.name}-${i}`} file={file} onRemove={() => setFiles(files.filter((_, idx) => idx !== i))} />)}
          </div>
        )}
        <DropZone multiple title="Drop pictures here, or click to choose" hint="JPG, PNG or WebP" onFiles={(picked) => setFiles([...files, ...picked])} />
      </Field>

      <div className="adm-two">
        <Field label="Live demo link"><Input type="url" value={form.demo_url} onChange={set('demo_url')} placeholder="https://" /></Field>
        <Field label="GitHub link"><Input type="url" value={form.github_url} onChange={set('github_url')} placeholder="https://github.com/" /></Field>
      </div>

      <Switch checked={form.is_coming_soon} onChange={(is_coming_soon) => setForm({ ...form, is_coming_soon })}
        label="Mark as coming soon" hint="Shows a coming soon note instead of the links." />

      <Field label="Date" hint="Newest projects sit on top of the stack, oldest at the bottom. Change the date to move one.">
        <Input type="date" value={form.date} onChange={set('date')} style={{ maxWidth: 200 }} />
      </Field>
    </Sheet>
  )
}

export default function ProjectsSection({ toast, startNew }) {
  const crud = useCrud({ list: db.projects.list, remove: db.projects.remove, update: db.projects.update, toast, noun: 'Project' })
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')

  // arriving from an Overview shortcut opens the editor straight away
  useEffect(() => { if (startNew) crud.openEditor() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the order of the stack on the site: newest first
  const byDate = useMemo(() => [...crud.items].sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0)), [crud.items])
  const shown = byDate.filter((p) => (category === 'all' || p.category === category) && p.title.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <>
      <SectionHeader title="Projects" description="Everything on the library shelves: development, graphics and creative art." count={crud.items.length}
        query={query} onQuery={setQuery} onNew={() => crud.openEditor()} newLabel="New project" />

      {crud.items.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Segmented value={category} onChange={setCategory} options={[{ value: 'all', label: 'All' }, ...CATEGORIES]} />
        </div>
      )}

      {crud.loading ? <ListSkeleton />
        : crud.items.length === 0 ? (
          <EmptyState icon={FolderGit2} title="No projects yet" body="Add your first project with pictures, tools and links."
            action={<Btn kind="primary" onClick={() => crud.openEditor()}><Plus /> New project</Btn>} />
        ) : shown.length === 0 ? <p className="adm-note" style={{ textAlign: 'center', padding: '30px 0' }}>No projects match.</p>
          : (
            <>
              <p className="adm-note">Newest first, the same order as the stack on your site. Open one to change its date.</p>
              <ul className="adm-list">
                {shown.map((p) => (
                  <Row key={p.id} title={p.title} thumb={p.images?.[0]?.src}
                    meta={`${categoryLabel(p.category)} · ${nice(p.created_at)} · ${p.images?.length ?? 0} ${p.images?.length === 1 ? 'picture' : 'pictures'}`}
                    chip={p.is_coming_soon && <Chip tone="draft">Coming soon</Chip>}
                    onEdit={() => crud.openEditor(p)} onDelete={() => crud.setToDelete(p)} deleting={crud.deleting && crud.toDelete?.id === p.id} />
                ))}
              </ul>
            </>
          )}

      {crud.editor.mounted && (
        <ProjectEditor key={crud.editor.row?.id ?? 'new'} open={crud.editor.open} row={crud.editor.row} toast={toast}
          onClose={crud.closeEditor} onSaved={() => { crud.closeEditor(); crud.reload() }} />
      )}

      <ConfirmDialog open={Boolean(crud.toDelete)} title={`Delete “${crud.toDelete?.title}”?`} body="It will disappear from your site. This can't be undone."
        confirmLabel="Delete project" busy={crud.deleting} onCancel={() => crud.setToDelete(null)} onConfirm={crud.confirmDelete} />
    </>
  )
}
