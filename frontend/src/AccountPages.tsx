import { useState, type FormEvent } from 'react'
import { ArrowRight, UserRound } from 'lucide-react'
import { createLearner, signIn, signOut, type AuthState } from './api'
import { SectionHeading } from './ui'

export function LoginPage({ onLogin }: { onLogin: (auth: AuthState) => void }) {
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

export function AccountPage({ auth, onLogout }: { auth: AuthState; onLogout: () => void }) {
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
