import { createElement, useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Award, Briefcase, ExternalLink, FolderGit2, GraduationCap, LayoutDashboard, LogOut, Plus, Sparkles, Wrench } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { db } from '../hooks/usePortfolioData'
import CollectionSection from './CollectionSection'
import ProjectsSection from './ProjectsSection'
import TagsSection from './TagsSection'
import { aboutConfig, certificationsConfig, educationConfig, experienceConfig, skillsConfig } from './configs'
import { Btn, Toast } from './ui'

// The site manager: add, edit, reorder and delete what the site shows, without touching the code.
// Changes are written to the same database the site reads from, so they show up once saved.

const SECTIONS = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', Icon: FolderGit2 },
  { id: 'experience', label: 'Experience', Icon: Briefcase },
  { id: 'skills', label: 'Skills', Icon: Wrench },
  { id: 'certifications', label: 'Certifications', Icon: Award },
  { id: 'education', label: 'Education', Icon: GraduationCap },
  { id: 'about', label: 'About me', Icon: Sparkles },
]

const fromHash = () => {
  const id = window.location.hash.slice(1)
  return SECTIONS.some((s) => s.id === id) ? id : 'overview'
}

const TILES = [
  { id: 'projects', label: 'Projects', source: db.projects, Icon: FolderGit2 },
  { id: 'experience', label: 'Experience', source: db.experience, Icon: Briefcase },
  { id: 'skills', label: 'Skills', source: db.skills, Icon: Wrench, noAdd: true },
  { id: 'certifications', label: 'Certificates', source: db.certifications, Icon: Award },
  { id: 'education', label: 'Education', source: db.education, Icon: GraduationCap },
  { id: 'about', label: 'About me tags', source: db.tags, Icon: Sparkles, noAdd: true },
]

function Overview({ go }) {
  const [counts, setCounts] = useState({})
  useEffect(() => {
    let live = true
    TILES.forEach(async ({ id, source }) => {
      const { data } = await source.list()
      if (live) setCounts((c) => ({ ...c, [id]: data?.length ?? 0 }))
    })
    return () => { live = false }
  }, [])
  return (
    <>
      <header className="adm-head">
        <div>
          <p className="adm-kicker">Site manager</p>
          <h1 className="adm-title">Welcome back</h1>
          <p className="adm-sub">Pick what you want to update. Changes show on your site right after you save.</p>
        </div>
      </header>
      <ul className="adm-tiles">
        {TILES.map(({ id, label, Icon, noAdd }) => (
          <li key={id} className="adm-tile">
            <span className="ic">{createElement(Icon)}</span>
            <p className="n">{counts[id] ?? '–'}</p>
            <p className="l">{label}</p>
            <div className="acts">
              {!noAdd && <Btn size="sm" kind="primary" onClick={() => go(id, true)}><Plus /> Add new</Btn>}
              <Btn size="sm" onClick={() => go(id)}>Manage</Btn>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function Dashboard() {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const [section, setSection] = useState(fromHash)
  const [startNew, setStartNew] = useState(false) // bumped to remount a section when a shortcut should open its editor
  const [toastState, setToastState] = useState({ message: '', type: '' })
  const timer = useRef(0)

  const toast = useCallback((message, type) => {
    setToastState({ message, type })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToastState({ message: '', type: '' }), 3500)
  }, [])

  const go = (id, create = false) => {
    setStartNew(create)
    setSection(id)
    window.history.replaceState(null, '', `#${id}`)
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const onHash = () => { setStartNew(false); setSection(fromHash()) }
    window.addEventListener('hashchange', onHash)
    return () => { window.removeEventListener('hashchange', onHash); clearTimeout(timer.current) }
  }, [])
  useEffect(() => { document.title = 'Site manager' }, [])

  const out = async () => { await signOut(); navigate('/') }

  const view = {
    overview: <Overview go={go} />,
    projects: <ProjectsSection key={`p${startNew}`} toast={toast} startNew={startNew} />,
    experience: <CollectionSection key={`e${startNew}`} config={experienceConfig} toast={toast} startNew={startNew} />,
    skills: <TagsSection config={skillsConfig} toast={toast} />,
    certifications: <CollectionSection key={`c${startNew}`} config={certificationsConfig} toast={toast} startNew={startNew} />,
    education: <CollectionSection key={`d${startNew}`} config={educationConfig} toast={toast} startNew={startNew} />,
    about: <TagsSection config={aboutConfig} toast={toast} />,
  }[section]

  return (
    <div className="adm">
      <Toast message={toastState.message} type={toastState.type} />
      <div className="adm-shell">
        <aside className="adm-side">
          <div className="adm-brand"><b>Desiree Soronio</b><span>Site manager</span></div>
          <nav className="adm-nav" aria-label="Sections">
            {SECTIONS.map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => go(id)} aria-current={section === id ? 'page' : undefined}>{createElement(Icon)}{label}</button>
            ))}
          </nav>
          <div className="adm-side-foot">
            <a className="adm-link" href="/" target="_blank" rel="noopener noreferrer"><ExternalLink />View my site</a>
            <button type="button" onClick={out}><LogOut />Sign out</button>
            <p className="adm-email" title={session?.user?.email}>{session?.user?.email}</p>
          </div>
        </aside>

        <div style={{ flex: 1, minWidth: 0 }}>
          <header className="adm-top">
            <div className="adm-top-row">
              <b>Site manager</b>
              <span>
                <a className="adm-icon" href="/" target="_blank" rel="noopener noreferrer" aria-label="View my site"><ExternalLink size={16} /></a>
                <button type="button" className="adm-icon" onClick={out} aria-label="Sign out"><LogOut size={16} /></button>
              </span>
            </div>
            <nav aria-label="Sections">
              {SECTIONS.map(({ id, label }) => <button key={id} type="button" onClick={() => go(id)} aria-current={section === id ? 'page' : undefined}>{label}</button>)}
            </nav>
          </header>
          <main className="adm-main"><div className="adm-wrap">{view}</div></main>
        </div>
      </div>
    </div>
  )
}
