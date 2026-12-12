import { useEffect, useState, type ReactElement } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowRight, BookOpen, ChevronDown, ChevronRight, Database, Feather, Home, Layers3, Lightbulb, Menu, Moon, Settings2, Shield, Sparkles, Sun, UserRound, X } from 'lucide-react'
import { getAccount, loadFoundation, type AuthState } from './api'
import { SectionHeading, type LoadState, type Theme } from './ui'
import { LoginPage, AccountPage } from './AccountPages'
import { HomePage, MyLearning, ContentPage } from './LearningPages'
import { StoragePage } from './StoragePage'
import { GrammarPage, GrammarLesson } from './GrammarPages'
import { GrammarNavigation, KnowledgeTopicPage, TipsPage } from './KnowledgePages'
import { VocabLibraryPage, VocabReviewPage, VocabTopicPage, VocabWeekDetailPage, VocabWeekPage, VocabWordPage, VocabularyHome } from './VocabularyPages'
import { VocabSessionPage, VocabStudyPage } from './VocabularySession'
import { VocabPending } from './VocabParts'

const mainLinks = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/grammar', label: 'Grammar', icon: BookOpen },
  { to: '/vocabulary', label: 'Vocabulary', icon: Layers3 },
  { to: '/tips', label: 'Tips & Tricks', icon: Lightbulb },
  { to: '/ielts', label: 'IELTS', icon: Sparkles },
  { to: '/my-learning', label: 'My Learning', icon: Feather },
]
// Account and administration live under Settings, outside the six-item main sidebar (Master Spec §4).
const settingsLinks = [
  { to: '/account', label: 'Account', detail: 'Profile and sign-out.', icon: UserRound },
  { to: '/content-management', label: 'Content Management', detail: 'Import, review and publish learning content.', icon: Shield },
  { to: '/storage-backup', label: 'Storage & Backup', detail: 'Database status, storage paths and backups.', icon: Database },
]
const otherLinks = [{ to: '/settings', label: 'Settings' }, ...settingsLinks]

function App() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [auth, setAuth] = useState<AuthState | null | undefined>(undefined)
  const [theme, setTheme] = useState<Theme>(() => localStorage.getItem('ew-theme') === 'dark' ? 'dark' : 'light')
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  const reload = () => {
    setState({ kind: 'loading' })
    loadFoundation().then(data => setState({ kind: 'ready', ...data })).catch(() => setState({ kind: 'error' }))
  }
  useEffect(() => { reload() }, [])
  useEffect(() => { getAccount().then(setAuth).catch(() => setAuth(null)) }, [])
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); localStorage.setItem('ew-theme', theme) }, [theme])
  useEffect(() => { setMenuOpen(false) }, [location.pathname])
  useEffect(() => {
    if (/^\/(grammar|vocabulary)(\/|$)/.test(location.pathname)) {
      window.scrollTo(0, 0)
    }
  }, [location.pathname])

  const demo = state.kind === 'ready' ? state.demo : null
  if (auth === undefined) return <div className="auth-loading" role="status">Opening your workspace…</div>
  if (auth === null) return <LoginPage onLogin={setAuth} />
  const isAdmin = auth.user.role === 'admin'
  // The vocabulary catalog is needs_review source data: Admin-only until it is approved, like the knowledge library.
  const vocab = (page: ReactElement) => isAdmin ? <div className="vocab-page">{page}</div> : <VocabPending />
  return <div className="app-shell antialiased">
    <button className="mobile-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={22} /></button>
    {menuOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="brand-row"><Link to="/" className="brand"><span className="brand-mark">e<span>.</span></span><span>English<br /><em>workspace</em></span></Link><button className="close-menu" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X size={20} /></button></div>
      <div className="sidebar-content"><p className="nav-caption">YOUR SPACE</p><nav aria-label="Main navigation">{mainLinks.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></NavLink>)}</nav></div>
      <div className="sidebar-bottom"><div className="sidebar-note"><span className="note-icon"><Feather size={17} /></span><p>A little progress<br />every day.</p></div><NavLink to="/settings" className={({ isActive }) => `theme-switch ${isActive ? 'active' : ''}`}><Settings2 size={18} /><span>Settings</span></NavLink><button className="theme-switch" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}<span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span></button></div>
    </aside>
    <main className="main-area"><div className="topbar"><div className="breadcrumb"><span>English Workspace</span><ChevronRight size={14} /><strong>{[...mainLinks, ...otherLinks].find(x => x.to === location.pathname)?.label || 'Lesson'}</strong></div><div className="topbar-right"><span className={`service-pill ${state.kind === 'ready' ? 'connected' : ''}`}><span className="status-dot" />{state.kind === 'ready' ? 'Local service ready' : state.kind === 'loading' ? 'Connecting' : 'Service offline'}</span><Link to="/account" className="avatar" aria-label="Account">{auth.user.username.slice(0, 2).toUpperCase()}</Link></div></div>
      <div className="page-content"><Routes>
        <Route path="/" element={<HomePage state={state} demo={demo} retry={reload} />} />
        <Route path="/grammar" element={<GrammarPage isAdmin={isAdmin} />} />
        <Route path="/grammar/demo" element={<GrammarPage isAdmin={isAdmin} demoOnly />} />
        <Route path="/grammar/category/:categoryCode" element={<GrammarNavigation view="category" isAdmin={isAdmin} />} />
        <Route path="/grammar/path" element={<GrammarNavigation view="path" isAdmin={isAdmin} />} />
        <Route path="/grammar/topic/:topicId" element={<KnowledgeTopicPage area="grammar" csrf={auth.csrf_token} isAdmin={isAdmin} />} />
        <Route path="/grammar/:lessonId" element={<GrammarLesson csrf={auth.csrf_token} />} />
        <Route path="/vocabulary" element={vocab(<VocabularyHome />)} />
        <Route path="/vocabulary/topic/:topicId" element={vocab(<VocabTopicPage csrf={auth.csrf_token} />)} />
        <Route path="/vocabulary/library" element={vocab(<VocabLibraryPage csrf={auth.csrf_token} />)} />
        <Route path="/vocabulary/entry/:entryId" element={vocab(<VocabWordPage csrf={auth.csrf_token} />)} />
        <Route path="/vocabulary/study" element={vocab(<VocabStudyPage csrf={auth.csrf_token} />)} />
        <Route path="/vocabulary/session/:sessionId" element={vocab(<VocabSessionPage csrf={auth.csrf_token} />)} />
        <Route path="/vocabulary/review" element={vocab(<VocabReviewPage />)} />
        <Route path="/vocabulary/week" element={vocab(<VocabWeekPage csrf={auth.csrf_token} />)} />
        <Route path="/vocabulary/week/:start" element={vocab(<VocabWeekDetailPage />)} />
        <Route path="/tips" element={<TipsPage isAdmin={isAdmin} />} />
        <Route path="/tips/topic/:topicId" element={<KnowledgeTopicPage area="tips" csrf={auth.csrf_token} isAdmin={isAdmin} />} />
        <Route path="/ielts" element={<ComingSoon title="IELTS" description="A focused IELTS space is planned for a later release." />} />
        <Route path="/my-learning" element={<MyLearning />} />
        <Route path="/account" element={<AccountPage auth={auth} onLogout={() => setAuth(null)} />} />
        <Route path="/settings" element={<SettingsPage theme={theme} setTheme={setTheme} />} />
        <Route path="/content-management" element={<ContentPage />} />
        <Route path="/storage-backup" element={<StoragePage auth={auth} />} />
        <Route path="*" element={<ComingSoon title="Page not found" description="This page is not part of your workspace." />} />
      </Routes></div>
    </main>
  </div>
}

function SettingsPage({ theme, setTheme }: { theme: Theme; setTheme: (theme: Theme) => void }) { return <><SectionHeading eyebrow="MAKE IT YOURS" title="Settings." detail="Choose a comfortable reading appearance for this browser." /><div className="settings-panel"><div><Sun size={20} /><span><strong>Appearance</strong><small>Your selection is saved in this browser.</small></span><button className="choice-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? 'Light' : 'Dark'} <ChevronDown size={15} /></button></div>{settingsLinks.map(({ to, label, detail, icon: Icon }) => <Link to={to} key={to}><Icon size={20} /><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={18} /></Link>)}</div></> }

function ComingSoon({ title, description }: { title: string; description: string }) { return <><SectionHeading eyebrow="ENGLISH WORKSPACE" title={title} /><div className="empty-feature"><span><Sparkles size={25} /></span><h2>Coming soon.</h2><p>{description}</p><Link to="/" className="outline-button">Return home <ArrowRight size={16} /></Link></div></> }

export default App
