import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Volume2 } from 'lucide-react'
import type { VocabRecommendation, VocabWord } from './api'
import { speak, statusLabels, useEnglishVoice, wordUrl } from './vocab'

export function VocabPending() {
  return <div className="message-panel" role="status"><div><strong>Kho từ vựng đang chờ kiểm duyệt.</strong><p>Dữ liệu từ vocab.txt chưa được kiểm định nên hiện chỉ dành cho tài khoản Admin.</p></div></div>
}

export function VocabCrumbs({ items }: { items: { to?: string; label: string }[] }) {
  return <nav className="kb-crumbs grammar-crumb" aria-label="Đường dẫn Vocabulary">
    <Link to="/vocabulary">Vocabulary</Link>
    {items.map((item, index) => <Fragment key={index}><span aria-hidden="true">›</span>
      {item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</Fragment>)}
  </nav>
}

export function StatusTag({ word }: { word: VocabWord }) {
  const label = word.last_correct === 0 ? 'Chưa nhớ' : word.due ? 'Đến hạn ôn' : statusLabels[word.learning_status]
  return <span className={`vocab-tag vocab-tag-${word.last_correct === 0 ? 'forgotten' : word.due ? 'due' : word.learning_status}`}>{label}</span>
}

export function ListenButton({ text, label = 'Nghe phát âm' }: { text: string; label?: string }) {
  const voice = useEnglishVoice()
  if (!voice) return null
  return <button type="button" className="vocab-icon-button" onClick={() => speak(text, voice)} aria-label={`${label}: ${text}`} title={label}><Volume2 size={18} /></button>
}

export function BookmarkButton({ word, busy, onToggle }: { word: VocabWord; busy?: boolean; onToggle: () => void }) {
  return <button type="button" className="vocab-icon-button" disabled={busy} onClick={onToggle} aria-pressed={word.bookmarked}
    aria-label={`${word.bookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu'} ${word.english}`} title={word.bookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu'}>
    {word.bookmarked ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
  </button>
}

/** One row per word: link, meaning, status and optional selection, bookmark, reasons or actions. */
export function WordRows({ words, selected, onSelect, onBookmark, actions }: {
  words: (VocabWord | VocabRecommendation)[]; selected?: Set<string>; onSelect?: (word: VocabWord, checked: boolean) => void
  onBookmark?: (word: VocabWord) => void; actions?: (word: VocabWord, index: number) => ReactNode
}) {
  return <ul className="vocab-rows">{words.map((word, index) => <li key={word.id} className="vocab-row">
    {onSelect && <input type="checkbox" checked={selected?.has(word.id) ?? false} onChange={event => onSelect(word, event.target.checked)} aria-label={`Chọn ${word.english}`} />}
    <span className="vocab-row-main">
      <Link to={wordUrl(word.id)} lang="en">{word.english}</Link>
      <small className="vocab-ipa">{word.ipa}</small>
      <span>{word.vietnamese}</span>
      {'reasons' in word && word.reasons.length > 0 && <small className="vocab-reasons">{word.reasons.join(' · ')}</small>}
    </span>
    <StatusTag word={word} />
    {onBookmark && <BookmarkButton word={word} onToggle={() => onBookmark(word)} />}
    {actions?.(word, index)}
  </li>)}</ul>
}

export function Stat({ value, label, to }: { value: ReactNode; label: string; to?: string }) {
  const body = <><strong>{value}</strong><span>{label}</span></>
  return to ? <Link className="vocab-stat" to={to}>{body}</Link> : <div className="vocab-stat">{body}</div>
}
