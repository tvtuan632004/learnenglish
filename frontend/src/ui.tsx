import { RotateCcw } from 'lucide-react'
import type { DemoContent, Health } from './api'

export type LoadState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; health: Health; demo: DemoContent }
export type Theme = 'light' | 'dark'

export function DemoLabel() { return <span className="demo-label">Demo Content</span> }

export function SectionHeading({ eyebrow, title, detail }: { eyebrow: string; title: string; detail?: string }) {
  return <div className="section-heading"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{detail && <p className="intro">{detail}</p>}</div>
}

export function EmptyContent({ retry, state }: { retry: () => void; state: LoadState }) {
  if (state.kind === 'loading') return <div className="message-panel" role="status"><span className="loading-dot" />Connecting to your local workspace…</div>
  if (state.kind === 'error') return <div className="message-panel" role="alert"><div><strong>Could not reach the local service.</strong><p>Start the backend, run its migration, then try again.</p></div><button className="text-button" onClick={retry}><RotateCcw size={16} /> Retry</button></div>
  return null
}
