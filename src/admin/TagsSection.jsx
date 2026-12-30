import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useCrud } from './crud'
import { Btn, Input, ListSkeleton, SectionHeader, Spinner } from './ui'

// Short labels grouped under headings (skills, hobbies...). Add one in the box, remove one with its x.
// Each label is one row: `nameKey` holds the text and `groupKey` the group it sits in.

function Group({ group, rows, nameKey, groupKey, source, nextOrder, toast, reload, remove }) {
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)

  const add = async (e) => {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    if (rows.some((r) => r[nameKey].toLowerCase() === value.toLowerCase())) return toast(`“${value}” is already in this list`, 'error')
    setAdding(true)
    const { error } = await source.insert({ [nameKey]: value, [groupKey]: group.key, display_order: nextOrder })
    setAdding(false)
    if (error) return toast(error.message, 'error')
    setText('')
    reload()
  }

  return (
    <section className="adm-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <h2 style={{ fontSize: 17, fontWeight: 700 }}>{group.label}</h2>
        <span className="adm-hint" style={{ fontSize: 12.5, color: 'var(--soft)' }}>{rows.length}</span>
      </div>
      {group.hint && <p className="adm-note" style={{ margin: '2px 0 0' }}>{group.hint}</p>}
      {rows.length > 0 ? (
        <ul className="adm-tags">
          {rows.map((r) => (
            <li key={r.id} className="adm-tag">
              {r[nameKey]}
              <button type="button" onClick={() => remove(r)} aria-label={`Remove ${r[nameKey]}`}><X /></button>
            </li>
          ))}
        </ul>
      ) : <p className="adm-note" style={{ marginTop: 14 }}>Nothing here yet.</p>}
      <form onSubmit={add} className="adm-add">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={group.placeholder ?? 'Add one'} aria-label={`Add to ${group.label}`} />
        <Btn kind="primary" type="submit" disabled={adding || !text.trim()}>{adding ? <Spinner /> : <Plus />} Add</Btn>
      </form>
    </section>
  )
}

export default function TagsSection({ config, toast }) {
  const { source, nameKey, groupKey } = config
  const crud = useCrud({ list: source.list, remove: source.remove, toast, noun: config.noun })

  // a removal updates the list first and tells the database after
  const remove = async (row) => {
    crud.setItems(crud.items.filter((r) => r.id !== row.id))
    const { error } = await source.remove(row.id)
    if (error) { toast(error.message, 'error'); crud.reload() }
  }
  const nextOrder = crud.items.reduce((max, r) => Math.max(max, r.display_order ?? 0), -1) + 1

  return (
    <>
      <SectionHeader title={config.title} description={config.description} />
      {crud.loading ? <ListSkeleton /> : (
        <div className="adm-groups">
          {config.groups.map((group) => (
            <Group key={group.key} group={group} rows={crud.items.filter((r) => r[groupKey] === group.key)} nameKey={nameKey} groupKey={groupKey}
              source={source} nextOrder={nextOrder} toast={toast} reload={crud.reload} remove={remove} />
          ))}
        </div>
      )}
    </>
  )
}
