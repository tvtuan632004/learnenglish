import { useEffect, useState } from 'react'
import { ArrowRight, CircleHelp, Database, Feather, RotateCcw, Shield } from 'lucide-react'
import { createManualBackup, getBackups, getStorage, type AuthState, type BackupItem, type StorageStatus } from './api'
import { SectionHeading } from './ui'

export function StoragePage({ auth }: { auth: AuthState }) {
  const [view, setView] = useState<{ storage: StorageStatus; backups: BackupItem[] } | null>(null)
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading')
  const [notice, setNotice] = useState('')
  const refresh = () => {
    setPhase('loading')
    setView(null)
    Promise.all([getStorage(), getBackups()])
      .then(([storage, backups]) => { setView({ storage, backups: backups.items }); setPhase('ready') })
      .catch(() => setPhase('error'))
  }
  useEffect(() => { if (auth.user.role === 'admin') refresh() }, [auth.user.role])
  const makeBackup = async () => {
    setNotice('')
    try { await createManualBackup(auth.csrf_token); setNotice('Manual backup created and validated.'); refresh() }
    catch { setNotice('Backup failed. Check the configured backup location.') }
  }
  if (auth.user.role !== 'admin') return <><SectionHeading eyebrow="WORKSPACE TOOLS" title="Storage & Backup." /><div className="empty-feature"><Shield size={25} /><h2>Admin access required.</h2><p>Storage and backup operations are available to Administrators only.</p></div></>
  return <><SectionHeading eyebrow="WORKSPACE TOOLS" title="Storage & Backup." detail="A local safety net for your database, with paths configured in the backend environment file." />
    {phase === 'loading' && <div className="message-panel" role="status"><span className="loading-dot" />Loading storage status…</div>}
    {phase === 'error' && <div className="message-panel" role="alert"><strong>Storage status is unavailable.</strong><button className="text-button" onClick={refresh}><RotateCcw size={16} /> Retry</button></div>}
    {notice && <p className={notice.startsWith('Backup failed') ? 'form-error' : 'form-success'} role="status">{notice}</p>}
    {view && <><div className="settings-panel"><div><Database size={20} /><span><strong>Database</strong><small>{view.storage.database_path}</small></span><span className={`service-pill ${view.storage.database_available ? 'connected' : ''}`}>{view.storage.database_available ? 'Ready' : 'Missing'}</span></div><div><Database size={20} /><span><strong>Backup location</strong><small>{view.storage.backup_path}</small></span><span className={`service-pill ${view.storage.backup_available ? 'connected' : ''}`}>{view.storage.backup_available ? 'Available' : 'Unavailable'}</span></div><div><Feather size={20} /><span><strong>Media location</strong><small>{view.storage.media_path}</small></span></div></div><div className="storage-actions"><div><p className="eyebrow">DATABASE COPIES</p><h2>Backups</h2><p>Automatic copies run daily while the app is active. The newest 14 automatic copies are kept; manual copies stay until you remove them.</p></div><button className="primary-button" onClick={makeBackup}>Create manual backup <ArrowRight size={16} /></button></div><div className="storage-list">{view.backups.length === 0 ? <p>No backups yet.</p> : view.backups.map(item => <div className="backup-row" key={item.id}><span><strong>{item.kind}</strong><small>{new Date(item.created_at).toLocaleString()} · {Math.round(item.size / 1024)} KB · {item.revision}</small></span><code>{item.id}</code></div>)}</div><div className="quiet-note"><CircleHelp size={18} /><p>To restore, stop the app and run the local restore CLI with a backup ID. The CLI validates the copy and makes a safety backup first.</p></div></>}
  </>
}
