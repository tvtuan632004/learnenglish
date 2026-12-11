import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import {
  ArrowRight, BookOpen, ChevronDown, ChevronRight, CircleHelp, Database,
  Feather, Home, Layers3, Lightbulb, Menu, Moon, RotateCcw, Settings2, Shield,
  Sparkles, Sun, UserRound, X,
} from 'lucide-react'
import { createLearner, createManualBackup, getAccount, getBackups, getStorage, loadFoundation, signIn, signOut, type AuthState, type BackupItem, type DemoContent, type Health, type StorageStatus } from './api'

type LoadState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; health: Health; demo: DemoContent }
type Theme = 'light' | 'dark'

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

function DemoLabel() { return <span className="demo-label">Demo Content</span> }

function SectionHeading({ eyebrow, title, detail }: { eyebrow: string; title: string; detail?: string }) {
  return <div className="section-heading"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{detail && <p className="intro">{detail}</p>}</div>
}

function EmptyContent({ retry, state }: { retry: () => void; state: LoadState }) {
  if (state.kind === 'loading') return <div className="message-panel" role="status"><span className="loading-dot" />Connecting to your local workspace…</div>
  if (state.kind === 'error') return <div className="message-panel" role="alert"><div><strong>Could not reach the local service.</strong><p>Start the backend, run its migration, then try again.</p></div><button className="text-button" onClick={retry}><RotateCcw size={16} /> Retry</button></div>
  return null
}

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

  const demo = state.kind === 'ready' ? state.demo : null
  if (auth === undefined) return <div className="auth-loading" role="status">Opening your workspace…</div>
  if (auth === null) return <LoginPage onLogin={setAuth} />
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
        <Route path="/grammar" element={<GrammarPage demo={demo} state={state} retry={reload} />} />
        <Route path="/grammar/lesson" element={<GrammarLesson demo={demo} state={state} retry={reload} />} />
        <Route path="/vocabulary" element={<VocabularyPage demo={demo} state={state} retry={reload} />} />
        <Route path="/vocabulary/word" element={<WordPage demo={demo} state={state} retry={reload} />} />
        <Route path="/tips" element={<TipsPage demo={demo} state={state} retry={reload} />} />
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

function LoginPage({ onLogin }: { onLogin: (auth: AuthState) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setError('')
    try { onLogin(await signIn(username, password)) }
    catch { setError('Could not sign in. Check your details or local service and try again.') }
    finally { setBusy(false) }
  }
  return <div className="auth-screen"><div className="auth-intro"><span className="brand-mark">e<span>.</span></span><p className="eyebrow">YOUR LEARNING SPACE</p><h1>Welcome back<br />to your <i>workspace.</i></h1><p>A calm place for focused English learning.</p><span className="auth-quote">“Little by little, a little becomes a lot.”</span></div><div className="auth-form-wrap"><form className="auth-form" onSubmit={submit}><p className="eyebrow">SIGN IN</p><h2>Good to see you.</h2><p>Use your local English Workspace account.</p><label htmlFor="username">Username</label><input id="username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required /><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} /></button><small>No account yet? The first Admin is created locally with the CLI.</small></form></div></div>
}

function AccountPage({ auth, onLogout }: { auth: AuthState; onLogout: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [created, setCreated] = useState('')
  const logout = async () => {
    setBusy(true); setError('')
    try { await signOut(auth.csrf_token); onLogout() }
    catch { setError('Could not sign out. Try again.') }
    finally { setBusy(false) }
  }
  const addLearner = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setCreated('')
    try { const user = await createLearner(username, password, auth.csrf_token); setCreated(`Learner ${user.username} created.`); setUsername(''); setPassword('') }
    catch { setError('Could not create Learner. Check the username and password.') }
    finally { setBusy(false) }
  }
  return <><SectionHeading eyebrow="ACCOUNT & SECURITY" title="Your account." detail="A private local space for your English learning." /><div className="settings-panel"><div><UserRound size={20} /><span><strong>{auth.user.username}</strong><small>{auth.user.role === 'admin' ? 'Administrator' : 'Learner'} · Session expires seven days after sign-in.</small></span></div></div><button className="outline-button account-logout" onClick={logout} disabled={busy}>Sign out <ArrowRight size={16} /></button>{auth.user.role === 'admin' && <form className="admin-form" onSubmit={addLearner}><p className="eyebrow">ADMINISTRATION</p><h2>Create a Learner</h2><p>Only an Admin can create another account. Passwords are never shown again.</p><label htmlFor="new-username">Username</label><input id="new-username" value={username} onChange={event => setUsername(event.target.value)} required /><label htmlFor="new-password">Initial password</label><input id="new-password" type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={12} required /><button className="primary-button" type="submit" disabled={busy}>Create Learner <ArrowRight size={16} /></button></form>}{error && <p className="form-error" role="alert">{error}</p>}{created && <p className="form-success" role="status">{created}</p>}</>
}

function HomePage({ state, demo, retry }: { state: LoadState; demo: DemoContent | null; retry: () => void }) {
  return <><div className="home-hero"><div><p className="eyebrow">A SPACE TO THINK & GROW</p><h1>A quieter place<br />to <i>learn English.</i></h1><p>Build your understanding, one thoughtful lesson at a time.</p><Link to="/grammar" className="primary-button">Explore grammar <ArrowRight size={17} /></Link></div><div className="hero-art" aria-hidden="true"><div className="art-circle"><span>Words become<br /><i>windows.</i></span></div><span className="art-flower">✳</span><span className="art-line" /></div></div>
    <div className="home-grid"><section className="home-main"><div className="row-heading"><div><p className="eyebrow">PICK UP WHERE YOU ARE</p><h2>Your learning desk</h2></div><DemoLabel /></div><EmptyContent state={state} retry={retry} />{demo && <div className="lesson-list"><Link to="/grammar/lesson" className="lesson-row"><span className="lesson-icon"><BookOpen size={21} /></span><span><small>GRAMMAR · {demo.grammar[0]?.minutes} MIN READ</small><strong>{demo.grammar[0]?.title}</strong><em>A gentle place to begin</em></span><ArrowRight size={18} /></Link><Link to="/vocabulary" className="lesson-row"><span className="lesson-icon sage"><Layers3 size={21} /></span><span><small>VOCABULARY · WEEKLY CYCLE</small><strong>Words for the week</strong><em>{demo.vocabulary.length} illustrative words to explore</em></span><ArrowRight size={18} /></Link></div>}</section><aside className="home-aside"><div className="quote-block"><span>“</span><p>Language is a habit of noticing.</p><small>A NOTE FOR TODAY</small></div><div className="aside-rule" /><p className="eyebrow">YOUR PACE</p><p className="aside-copy">There is no rush here. Explore what interests you, and come back when you’re ready.</p><Link to="/my-learning" className="inline-link">Visit My Learning <ArrowRight size={15} /></Link></aside></div>
    <div className="explore-strip"><div><p className="eyebrow">A LITTLE INSPIRATION</p><h2>Make room for a new idea.</h2></div><Link to="/tips" className="outline-button">Browse Tips & Tricks <ArrowRight size={16} /></Link></div>
  </>
}

function GrammarPage({ demo, state, retry }: { demo: DemoContent | null; state: LoadState; retry: () => void }) {
  return <><SectionHeading eyebrow="THE LIBRARY" title="Grammar, made clearer." detail="Explore one idea at a time. These sample lessons show the shape of the future library." /><div className="content-heading"><span>Explore lessons</span><DemoLabel /></div><EmptyContent state={state} retry={retry} />{demo && <div className="library-list">{demo.grammar.map((item, index) => <Link to="/grammar/lesson" className="library-row" key={item.title}><span className="list-number">0{index + 1}</span><span><small>{item.category.toUpperCase()}</small><strong>{item.title}</strong></span><span className="read-time">{item.minutes} min read</span><ArrowRight size={18} /></Link>)}</div>}<div className="quiet-note"><CircleHelp size={18} /><p>Full lessons and practice activities will arrive with the approved knowledge base.</p></div></>
}

function GrammarLesson({ demo, state, retry }: { demo: DemoContent | null; state: LoadState; retry: () => void }) {
  const title = demo?.grammar[0]?.title || 'Sample lesson'
  return <><Link to="/grammar" className="back-link">← Back to Grammar</Link><div className="article-layout"><article className="article"><div className="article-meta"><DemoLabel /><span>GRAMMAR · SAMPLE LESSON</span></div><h1>{title}</h1><p className="article-lead">A first look at how simple patterns help us talk about everyday life.</p><div className="article-rule" /><EmptyContent state={state} retry={retry} />{demo && <><h2>Start with a clear thought.</h2><p>We use the present simple to describe habits and things that are generally true. This short sample shows the reading layout; it is not a complete grammar lesson.</p><div className="example-block"><small>EXAMPLE · DEMO CONTENT</small><p>“I read a little every morning.”</p></div><h2>Try noticing the pattern.</h2><p>Look for a simple subject and a verb. Later lessons will include reviewed explanations and meaningful practice.</p></>}</article><aside className="article-side"><p className="eyebrow">IN THIS LESSON</p><a href="#top">A clear thought</a><a href="#top">The pattern</a><div className="aside-rule" /><p>Illustrative layout only. Assessment rules are not yet defined.</p></aside></div></>
}

function VocabularyPage({ demo, state, retry }: { demo: DemoContent | null; state: LoadState; retry: () => void }) {
  return <><SectionHeading eyebrow="WORDS, WITH CONTEXT" title="This week’s words." detail="A small sample of the weekly cycle. Real schedules and review rules await approval." /><div className="week-banner"><div><small>WEEKLY CYCLE · PREVIEW</small><h2>Notice. Understand. Use.</h2><p>Meet each word, then bring it into your own sentence.</p></div><span>01 <i>/</i> 04</span></div><div className="content-heading"><span>Words to explore</span><DemoLabel /></div><EmptyContent state={state} retry={retry} />{demo && <div className="word-grid">{demo.vocabulary.map((item, index) => <Link to="/vocabulary/word" className="word-card" key={item.word}><small>0{index + 1} / {item.partOfSpeech}</small><strong>{item.word}</strong><p>{item.meaning}</p><span>Explore word <ArrowRight size={15} /></span></Link>)}</div>}</>
}

function WordPage({ demo, state, retry }: { demo: DemoContent | null; state: LoadState; retry: () => void }) {
  const word = demo?.vocabulary[0]
  return <><Link to="/vocabulary" className="back-link">← Back to Vocabulary</Link><div className="word-detail"><div><DemoLabel /><p className="eyebrow">WORD DETAIL · SAMPLE</p><h1>{word?.word || 'Word detail'}</h1><p className="pronunciation">{word?.partOfSpeech || 'Vocabulary preview'}</p><EmptyContent state={state} retry={retry} />{word && <div className="definition"><small>MEANING</small><p>{word.meaning}.</p></div>}</div><aside><span className="detail-symbol">“</span><p>Every new word is another way to see the world.</p></aside></div><div className="quiet-note"><CircleHelp size={18} /><p>Examples, audio and review actions will follow the approved content and learning policies.</p></div></>
}

function TipsPage({ demo, state, retry }: { demo: DemoContent | null; state: LoadState; retry: () => void }) {
  return <><SectionHeading eyebrow="SMALL IDEAS, LASTING HABITS" title="Tips & Tricks." detail="A place for practical ways to make learning feel more natural." /><EmptyContent state={state} retry={retry} />{demo && <div className="tip-feature"><div><DemoLabel /><p className="eyebrow">FEATURED IDEA</p><h2>{demo.tip.title}</h2><p>{demo.tip.text}</p></div><span aria-hidden="true">✳</span></div>}<div className="quiet-note"><Lightbulb size={18} /><p>More reviewed guidance will be added with the knowledge package.</p></div></>
}

function MyLearning() { return <><SectionHeading eyebrow="YOUR JOURNEY" title="My Learning." detail="Your personal learning history will live here once accounts and progress rules are approved." /><div className="empty-feature"><span><Feather size={25} /></span><h2>A space for your progress.</h2><p>There are no saved lessons or learning records in Foundation V0.1.</p><Link to="/grammar" className="outline-button">Explore the demo library <ArrowRight size={16} /></Link></div></> }

function ContentPage() { return <><SectionHeading eyebrow="WORKSPACE TOOLS" title="Content Management." detail="A future home for reviewed learning materials." /><div className="empty-feature"><span><BookOpen size={25} /></span><h2>Ready for the knowledge base.</h2><p>Import and editing tools will be shaped around the approved content schema. No official material has been added yet.</p><DemoLabel /></div></> }

function StoragePage({ auth }: { auth: AuthState }) {
  const [view, setView] = useState<{ storage: StorageStatus; backups: BackupItem[] } | null>(null)
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading')
  const [notice, setNotice] = useState('')
  const refresh = () => {
    setPhase('loading')
    Promise.all([getStorage(), getBackups()])
      .then(([storage, backups]) => { setView({ storage, backups: backups.items }); setPhase('ready') })
      .catch(() => setPhase('error'))
  }
  useEffect(() => { if (auth.user.role === 'admin') refresh() }, [auth.user.role])
  const makeBackup = async () => {
    setNotice('')
    try { await createManualBackup(auth.csrf_token); setNotice('Manual backup created and validated.'); refresh() }
    catch { setNotice('Backup failed. Check the configured backup location.'); setPhase('error') }
  }
  if (auth.user.role !== 'admin') return <><SectionHeading eyebrow="WORKSPACE TOOLS" title="Storage & Backup." /><div className="empty-feature"><Shield size={25} /><h2>Admin access required.</h2><p>Storage and backup operations are available to Administrators only.</p></div></>
  return <><SectionHeading eyebrow="WORKSPACE TOOLS" title="Storage & Backup." detail="A local safety net for your database, with paths configured in the backend environment file." />
    {phase === 'loading' && <div className="message-panel" role="status"><span className="loading-dot" />Loading storage status…</div>}
    {phase === 'error' && <div className="message-panel" role="alert"><strong>Storage status is unavailable.</strong><button className="text-button" onClick={refresh}><RotateCcw size={16} /> Retry</button></div>}
    {notice && <p className={notice.startsWith('Backup failed') ? 'form-error' : 'form-success'} role="status">{notice}</p>}
    {view && <><div className="settings-panel"><div><Database size={20} /><span><strong>Database</strong><small>{view.storage.database_path}</small></span><span className={`service-pill ${view.storage.database_available ? 'connected' : ''}`}>{view.storage.database_available ? 'Ready' : 'Missing'}</span></div><div><Database size={20} /><span><strong>Backup location</strong><small>{view.storage.backup_path}</small></span><span className={`service-pill ${view.storage.backup_available ? 'connected' : ''}`}>{view.storage.backup_available ? 'Available' : 'Unavailable'}</span></div><div><Feather size={20} /><span><strong>Media location</strong><small>{view.storage.media_path}</small></span></div></div><div className="storage-actions"><div><p className="eyebrow">DATABASE COPIES</p><h2>Backups</h2><p>Automatic copies run daily while the app is active. The newest 14 automatic copies are kept; manual copies stay until you remove them.</p></div><button className="primary-button" onClick={makeBackup}>Create manual backup <ArrowRight size={16} /></button></div><div className="storage-list">{view.backups.length === 0 ? <p>No backups yet.</p> : view.backups.map(item => <div className="backup-row" key={item.id}><span><strong>{item.kind}</strong><small>{new Date(item.created_at).toLocaleString()} · {Math.round(item.size / 1024)} KB · {item.revision}</small></span><code>{item.id}</code></div>)}</div><div className="quiet-note"><CircleHelp size={18} /><p>To restore, stop the app and run the local restore CLI with a backup ID. The CLI validates the copy and makes a safety backup first.</p></div></>}
  </>
}

function SettingsPage({ theme, setTheme }: { theme: Theme; setTheme: (theme: Theme) => void }) { return <><SectionHeading eyebrow="MAKE IT YOURS" title="Settings." detail="Choose a comfortable reading appearance for this browser." /><div className="settings-panel"><div><Sun size={20} /><span><strong>Appearance</strong><small>Your selection is saved in this browser.</small></span><button className="choice-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? 'Light' : 'Dark'} <ChevronDown size={15} /></button></div>{settingsLinks.map(({ to, label, detail, icon: Icon }) => <Link to={to} key={to}><Icon size={20} /><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={18} /></Link>)}</div></> }

function ComingSoon({ title, description }: { title: string; description: string }) { return <><SectionHeading eyebrow="ENGLISH WORKSPACE" title={title} /><div className="empty-feature"><span><Sparkles size={25} /></span><h2>Coming soon.</h2><p>{description}</p><Link to="/" className="outline-button">Return home <ArrowRight size={16} /></Link></div></> }

export default App
