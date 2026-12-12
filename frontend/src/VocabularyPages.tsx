import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, CalendarDays, RefreshCw, RotateCcw } from 'lucide-react'
import {
  getVocabOverview, getVocabRecommendations, getVocabSessions, getVocabTopics, getVocabWeek, getVocabWeekDetail, getVocabWord,
  getVocabWords, saveVocabBookmark, saveVocabWeek, useLoaded, type VocabWeek, type VocabWord,
} from './api'
import { LoadMessage, Section } from './LessonParts'
import { SectionHeading } from './ui'
import { BookmarkButton, ListenButton, Stat, StatusTag, VocabCrumbs, WordRows } from './VocabParts'
import { formatDay, formatStamp, kindLabels, sessionUrl, statusLabels, studyUrl, topicUrl } from './vocab'

const back = '/vocabulary'
const reviewLabel = <span className="review-label" title="needs_review: dữ liệu nguồn chưa được kiểm định">Cần kiểm duyệt</span>

// --- overview -----------------------------------------------------------------------------------

export function VocabularyHome() {
  const [overview, retry] = useLoaded(getVocabOverview)
  const [topics, retryTopics] = useLoaded(getVocabTopics)
  return <>
    <SectionHeading eyebrow="YOUR WORD LIBRARY" title="Vocabulary" detail="Tự chọn từ, chủ đề và số lượng. Hệ thống chỉ đề xuất, không bắt buộc lộ trình." />
    <LoadMessage state={overview} retry={retry} missing="Không tìm thấy kho từ vựng." back={back} />
    {overview.kind === 'ready' && <>
      <p className="kb-summary">{reviewLabel} {overview.data.counts.total.toLocaleString('vi-VN')} mục từ · {overview.data.topics} chủ đề</p>
      <WeekStrip week={overview.data.week} />
      {overview.data.open_sessions.length > 0 && <div className="vocab-continue" role="status">
        <strong>Phiên học chưa xong</strong>
        {overview.data.open_sessions.map(session => <Link key={session.id} to={sessionUrl(session.id)} className="text-button">
          {kindLabels[session.kind] ?? session.kind} · {session.mode === 'assessment' ? 'Kiểm tra' : 'Luyện tập'} · {session.answered}/{session.questions} câu <ArrowRight size={15} />
        </Link>)}
      </div>}
    </>}
    <Section id="recommended" title="Đề xuất cho bạn · Recommended for You"><Recommended /></Section>
    <Section id="topics" title="Học theo chủ đề · Browse by Topic">
      <LoadMessage state={topics} retry={retryTopics} missing="Chưa có chủ đề." back={back} />
      {topics.kind === 'ready' && <div className="grammar-card-grid">{topics.data.map(topic => <Link key={topic.id} className="grammar-category-card" to={topicUrl(topic.id)}>
        <BookOpen size={22} aria-hidden="true" /><h2 lang="en">{topic.english}</h2><span>{topic.vietnamese}</span>
        <strong>{topic.total} từ <ArrowRight size={16} /></strong>
        <small>{topic.studied} đã học · {topic.review} cần ôn</small>
      </Link>)}</div>}
    </Section>
    {overview.kind === 'ready' && <>
      <Section id="mine" title="Từ của tôi · My Vocabulary">
        <div className="vocab-stats">
          <Stat value={overview.data.counts.studied} label="Đã học" to="/vocabulary/library?status=studied" />
          <Stat value={overview.data.counts.learning} label="Đang học" to="/vocabulary/library?status=learning" />
          <Stat value={overview.data.counts.forgotten} label="Chưa nhớ" to="/vocabulary/library?status=forgotten" />
          <Stat value={overview.data.counts.mastered} label="Thành thạo" to="/vocabulary/library?status=mastered" />
          <Stat value={overview.data.counts.bookmarked} label="Đã đánh dấu" to="/vocabulary/library?status=bookmarked" />
        </div>
        <Link to="/vocabulary/week" className="inline-link">Lịch sử học tập và chu kỳ tuần <ArrowRight size={15} /></Link>
      </Section>
      <Section id="review" title="Ôn tập · Review">
        <div className="vocab-stats">
          <Stat value={overview.data.counts.due} label="Cần ôn hôm nay" to="/vocabulary/review" />
          <Stat value={overview.data.counts.mistakes} label="Thường trả lời sai" to="/vocabulary/review" />
          <Stat value={overview.data.counts.stale} label="Lâu chưa ôn" to="/vocabulary/review" />
        </div>
        <Link to="/vocabulary/review" className="outline-button">Mở trang ôn tập <ArrowRight size={16} /></Link>
      </Section>
    </>}
  </>
}

function WeekStrip({ week }: { week: VocabWeek }) {
  return <Link to="/vocabulary/week" className="vocab-week-strip">
    <CalendarDays size={20} aria-hidden="true" />
    <span><small>CHU KỲ 7 NGÀY · {formatDay(week.start)} – {formatDay(week.end)}</small>
      <strong>{week.new_words} từ mới{week.goal ? ` / mục tiêu ${week.goal}` : ''} · {week.attempts} lượt học</strong></span>
    <ArrowRight size={16} />
  </Link>
}

function Recommended({ topic }: { topic?: string }) {
  const [seed, setSeed] = useState('')
  const load = useCallback(() => getVocabRecommendations(new URLSearchParams({ size: '6', seed, ...(topic ? { kind: 'topic', topics: topic } : {}) })), [seed, topic])
  const [state, retry] = useLoaded(load)
  return <>
    <LoadMessage state={state} retry={retry} missing="Không tải được đề xuất." back={back} />
    {state.kind === 'ready' && (state.data.items.length ? <>
      <WordRows words={state.data.items} />
      <div className="vocab-actions">
        <Link className="primary-button" to={studyUrl({ kind: 'custom', entries: state.data.items.map(word => word.id).join(',') })}>Học {state.data.items.length} từ này</Link>
        <Link className="outline-button" to={studyUrl(topic ? { kind: 'topic', topics: topic } : { kind: 'recommended' })}>Tùy chỉnh phiên học</Link>
        <button type="button" className="text-button" onClick={() => setSeed(String(Date.now()))}><RefreshCw size={15} /> Làm mới đề xuất</button>
      </div>
    </> : <p>Không còn từ phù hợp để đề xuất.</p>)}
  </>
}

// --- word lists ---------------------------------------------------------------------------------

const statusOptions: [string, string][] = [
  ['all', 'Tất cả'], ['new', 'Chưa học'], ['studied', 'Đã học'], ['learning', 'Đang học'], ['reviewing', 'Đang ôn'], ['mastered', 'Thành thạo'],
  ['due', 'Đến hạn ôn'], ['forgotten', 'Chưa nhớ'], ['mistakes', 'Thường sai'], ['stale', 'Lâu chưa ôn'], ['bookmarked', 'Đã đánh dấu'],
]
const orderOptions: [string, string][] = [['alphabetical', 'A–Z'], ['recent', 'Học gần đây'], ['mistakes', 'Sai nhiều nhất'], ['due', 'Hạn ôn sớm nhất']]

function WordBrowser({ topicId, csrf, defaultStatus = 'all' }: { topicId?: string; csrf: string; defaultStatus?: string }) {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(params.get('q') ?? '')
  const [selected, setSelected] = useState<Map<string, string>>(new Map())
  const [failed, setFailed] = useState(false)
  const status = params.get('status') ?? defaultStatus
  const load = useCallback(() => {
    const query = new URLSearchParams(params)
    query.set('status', status)
    if (topicId) query.set('topic', topicId)
    return getVocabWords(query)
  }, [params, status, topicId])
  const [state, retry] = useLoaded(load)
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }
  const search = (event: FormEvent) => { event.preventDefault(); update('q', draft.trim()) }
  const toggle = (word: VocabWord, checked: boolean) => setSelected(current => {
    const next = new Map(current)
    if (checked) next.set(word.id, word.english); else next.delete(word.id)
    return next
  })
  const bookmark = async (word: VocabWord) => {
    setFailed(false)
    try { await saveVocabBookmark(word.id, !word.bookmarked, csrf); retry() } catch { setFailed(true) }
  }
  const page = state.kind === 'ready' ? state.data : null
  const pages = page ? Math.max(1, Math.ceil(page.total / page.limit)) : 1
  return <>
    <form className="grammar-search" onSubmit={search} role="search">
      <label htmlFor="vocab-search">Tìm từ hoặc nghĩa (có thể gõ không dấu)</label>
      <div className="vocab-search-row"><input id="vocab-search" type="search" value={draft} onChange={event => setDraft(event.target.value)} /><button className="outline-button">Tìm</button></div>
    </form>
    <div className="vocab-toolbar">
      <label>Trạng thái <select value={status} onChange={event => update('status', event.target.value)}>{statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Sắp xếp <select value={params.get('order') ?? 'alphabetical'} onChange={event => update('order', event.target.value)}>{orderOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      {page && page.facets.part_of_speech.length > 0 && <label>Từ loại <select value={params.get('pos') ?? ''} onChange={event => update('pos', event.target.value)}><option value="">Tất cả</option>{page.facets.part_of_speech.map(value => <option key={value}>{value}</option>)}</select></label>}
      {page && page.facets.difficulty.length > 0 && <label>Độ khó <select value={params.get('difficulty') ?? ''} onChange={event => update('difficulty', event.target.value)}><option value="">Tất cả</option>{page.facets.difficulty.map(value => <option key={value}>{value}</option>)}</select></label>}
    </div>
    {selected.size > 0 && <div className="vocab-selection" role="status">
      <span>Đã chọn {selected.size} từ</span>
      <Link className="primary-button" to={studyUrl({ kind: 'custom', entries: [...selected.keys()].join(',') })}>Học các từ đã chọn</Link>
      <button type="button" className="text-button" onClick={() => setSelected(new Map())}>Bỏ chọn</button>
    </div>}
    {failed && <p className="practice-error" role="alert">Chưa lưu được đánh dấu. Thử lại.</p>}
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy chủ đề." back={back} />
    {page && <>
      <p className="kb-summary" role="status">{page.total.toLocaleString('vi-VN')} từ{page.total > 0 && ` · trang ${page.page}/${pages}`}</p>
      {page.items.length ? <WordRows words={page.items} selected={new Set(selected.keys())} onSelect={toggle} onBookmark={bookmark} /> : <p>Không có từ phù hợp với bộ lọc.</p>}
      {pages > 1 && <div className="vocab-pager">
        <button className="outline-button" disabled={page.page <= 1} onClick={() => update('page', String(page.page - 1))}>Trang trước</button>
        <span>Trang {page.page} / {pages}</span>
        <button className="outline-button" disabled={page.page >= pages} onClick={() => update('page', String(page.page + 1))}>Trang sau</button>
      </div>}
    </>}
  </>
}

export function VocabTopicPage({ csrf }: { csrf: string }) {
  const { topicId = '' } = useParams()
  const [topics, retry] = useLoaded(getVocabTopics)
  const topic = topics.kind === 'ready' ? topics.data.find(item => item.id === topicId) : undefined
  if (topics.kind !== 'ready') return <LoadMessage state={topics} retry={retry} missing="Không tìm thấy chủ đề." back={back} />
  if (!topic) return <LoadMessage state={{ kind: 'error', status: 404 }} retry={retry} missing="Không tìm thấy chủ đề." back={back} />
  return <>
    <VocabCrumbs items={[{ label: topic.english }]} />
    <SectionHeading eyebrow={topic.vietnamese.toUpperCase()} title={topic.english} />
    <div className="vocab-stats"><Stat value={topic.total} label="Tổng số từ" /><Stat value={topic.studied} label="Đã học" /><Stat value={topic.review} label="Cần ôn" /><Stat value={topic.mastered} label="Thành thạo" /></div>
    <Section id="topic-recommended" title="Đề xuất trong chủ đề"><Recommended topic={topic.id} /></Section>
    <Section id="topic-words" title="Tất cả từ trong chủ đề"><WordBrowser key={topic.id} topicId={topic.id} csrf={csrf} /></Section>
  </>
}

export function VocabLibraryPage({ csrf }: { csrf: string }) {
  return <>
    <VocabCrumbs items={[{ label: 'Từ của tôi' }]} />
    <SectionHeading eyebrow="MY VOCABULARY" title="Từ của tôi" detail="Từ đã học, đang học, chưa nhớ và đã đánh dấu. Chọn nhiều từ để tự tạo phiên học." />
    <WordBrowser csrf={csrf} defaultStatus="studied" />
  </>
}

// --- word detail --------------------------------------------------------------------------------

const textList = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
type Example = { english: string; vietnamese?: string; analysis_vi?: string }
const examples = (value: unknown): Example[] => Array.isArray(value) ? value.filter((item): item is Example => typeof item === 'object' && item !== null && typeof (item as Example).english === 'string') : []

export function VocabWordPage({ csrf }: { csrf: string }) {
  const { entryId = '' } = useParams()
  const load = useCallback(() => getVocabWord(entryId), [entryId])
  const [state, retry] = useLoaded(load)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  if (state.kind !== 'ready') return <LoadMessage state={state} retry={retry} missing="Không tìm thấy từ." back={back} />
  const word = state.data
  const details = word.details
  const toggle = async () => {
    setBusy(true); setFailed(false)
    try { await saveVocabBookmark(word.id, !word.bookmarked, csrf); retry() } catch { setFailed(true) } finally { setBusy(false) }
  }
  const usage = typeof details.usage === 'string' ? details.usage : null
  const listSections: [string, string, string[]][] = [
    ['forms', 'Dạng từ · Word forms', textList(details.forms)], ['family', 'Họ từ · Word family', textList(details.family)],
    ['collocations', 'Cụm từ thường gặp · Collocations', textList(details.collocations)],
  ]
  return <article className="vocab-word">
    <VocabCrumbs items={[...(word.topics[0] ? [{ to: topicUrl(word.topics[0].id), label: word.topics[0].english }] : []), { label: word.english }]} />
    <div className="vocab-word-head">
      <div><p className="eyebrow">TỪ VỰNG {reviewLabel}</p><h1 lang="en">{word.english}</h1>
        <p className="pronunciation">{word.ipa} <ListenButton text={word.english} /></p></div>
      <div className="vocab-word-actions">
        <StatusTag word={word} />
        <BookmarkButton word={word} busy={busy} onToggle={toggle} />
        <Link className="primary-button" to={studyUrl({ kind: 'custom', entries: word.id })}>Học từ này</Link>
      </div>
    </div>
    {failed && <p className="practice-error" role="alert">Chưa lưu được đánh dấu.</p>}
    <Section id="meaning" title="Nghĩa · Meaning">
      {typeof details.part_of_speech === 'string' && <p><em>{details.part_of_speech}</em></p>}
      {word.meanings.length > 1 ? <ol className="vocab-meanings">{word.meanings.map(item => <li key={item}>{item}</li>)}</ol> : <p className="vocab-meaning">{word.vietnamese}</p>}
      {textList(details.ipa_variants).length > 0 && <p className="quiet-text">Cách ghi phiên âm khác trong nguồn: {textList(details.ipa_variants).join(', ')}</p>}
    </Section>
    {usage && <Section id="usage" title="Cách dùng · Usage"><p>{usage}</p></Section>}
    {listSections.filter(([, , items]) => items.length).map(([id, title, items]) => <Section key={id} id={id} title={title}><ul>{items.map(item => <li key={item}>{item}</li>)}</ul></Section>)}
    {examples(details.examples).length > 0 && <Section id="examples" title="Ví dụ · Examples">{examples(details.examples).map(example => <blockquote key={example.english} className="vocab-example">
      <p lang="en">{example.english}</p>{example.vietnamese && <p>{example.vietnamese}</p>}{example.analysis_vi && <small>{example.analysis_vi}</small>}
    </blockquote>)}</Section>}
    {word.grammar.length > 0 && <Section id="grammar" title="Ngữ pháp liên quan · Related Grammar"><ul>{word.grammar.map(item => <li key={item.id}><Link to={`/grammar/topic/${encodeURIComponent(item.id)}`}>{item.title_en} · {item.title_vi}</Link></li>)}</ul></Section>}
    {word.other_meanings.length > 0 && <Section id="other-meanings" title="Nghĩa khác của cùng từ"><WordRows words={word.other_meanings} /></Section>}
    {word.related.length > 0 && <Section id="related" title="Từ liên quan · Related Vocabulary"><WordRows words={word.related} /></Section>}
    <Section id="progress" title="Trạng thái học tập">
      <div className="vocab-stats">
        <Stat value={statusLabels[word.learning_status]} label="Trạng thái" />
        <Stat value={word.attempts ?? 0} label="Lượt trả lời" />
        <Stat value={`${word.correct ?? 0} / ${word.incorrect ?? 0}`} label="Đúng / sai" />
        <Stat value={formatStamp(word.last_studied_at)} label="Học gần nhất" />
        <Stat value={formatStamp(word.next_review_at)} label="Ôn tiếp theo" />
      </div>
      {word.history.length > 0 && <details className="vocab-history"><summary>Lịch sử trả lời ({word.history.length} gần nhất)</summary><ul>{word.history.map((item, index) => <li key={index}>
        {formatStamp(item.created_at, true)} · {item.mode === 'assessment' ? 'Kiểm tra' : 'Luyện tập'} · {item.correct ? 'Đúng' : 'Sai'}
      </li>)}</ul></details>}
    </Section>
    <Section id="sources" title="Nguồn tham chiếu">
      <ul>{word.topics.map(topic => <li key={topic.id}><Link to={topicUrl(topic.id)}>{topic.english} · {topic.vietnamese}</Link> — {topic.source}, dòng {topic.source_line}</li>)}</ul>
      <p className="quiet-text">Từ loại, ví dụ, word family và liên kết Grammar sẽ hiển thị khi Knowledge Base bổ sung dữ liệu đã kiểm định.</p>
    </Section>
  </article>
}

// --- review -------------------------------------------------------------------------------------

export function VocabReviewPage() {
  const [overview, retry] = useLoaded(getVocabOverview)
  const loadDone = useCallback(() => getVocabSessions('done'), [])
  const [sessions] = useLoaded(loadDone)
  return <>
    <VocabCrumbs items={[{ label: 'Ôn tập' }]} />
    <SectionHeading eyebrow="REVIEW" title="Ôn tập" detail="Ưu tiên từ đến hạn và từ bạn hay quên. Bạn vẫn có thể tự chọn bất kỳ bộ từ nào." />
    <LoadMessage state={overview} retry={retry} missing="Không tải được dữ liệu ôn tập." back={back} />
    {overview.kind === 'ready' && <div className="grammar-card-grid">
      {([['due', 'Cần ôn hôm nay', overview.data.counts.due], ['forgotten', 'Chưa nhớ', overview.data.counts.forgotten], ['mistakes', 'Thường trả lời sai', overview.data.counts.mistakes], ['stale', 'Đã học nhưng lâu chưa ôn', overview.data.counts.stale]] as const).map(([status, label, count]) => <div key={status} className="grammar-category-card vocab-review-card">
        <RotateCcw size={20} aria-hidden="true" /><h2>{label}</h2><strong>{count} từ</strong>
        <span className="vocab-actions">
          {count > 0 ? <Link className="primary-button" to={studyUrl({ kind: 'review', status, size: String(Math.min(count, 20)) })}>Ôn ngay</Link> : <span className="quiet-text">Chưa có từ nào.</span>}
          {count > 0 && <Link className="text-button" to={`/vocabulary/library?status=${status}`}>Xem danh sách</Link>}
        </span>
      </div>)}
      <div className="grammar-category-card vocab-review-card"><BookOpen size={20} aria-hidden="true" /><h2>Tự chọn bộ từ</h2><p>Chọn từ đã học trong thư viện rồi bắt đầu phiên ôn.</p>
        <Link className="outline-button" to="/vocabulary/library?status=studied">Mở thư viện</Link></div>
    </div>}
    <Section id="recent" title="Các phiên đã hoàn thành">
      {sessions.kind === 'ready' && (sessions.data.length ? <ul className="vocab-rows">{sessions.data.map(session => <li key={session.id} className="vocab-row">
        <span className="vocab-row-main"><Link to={sessionUrl(session.id)}>{kindLabels[session.kind] ?? session.kind} · {session.mode === 'assessment' ? 'Kiểm tra' : 'Luyện tập'}</Link><small>{formatStamp(session.completed_at, true)}</small></span>
        <strong>{session.correct ?? 0}/{session.total}</strong>
      </li>)}</ul> : <p>Chưa có phiên nào hoàn thành.</p>)}
    </Section>
  </>
}

// --- weekly cycle -------------------------------------------------------------------------------

function WeekNumbers({ week }: { week: VocabWeek }) {
  const accuracy = week.attempts ? Math.round(week.correct / week.attempts * 100) : null
  return <div className="vocab-stats">
    <Stat value={week.goal ? `${week.new_words} / ${week.goal}` : week.new_words} label={week.goal ? 'Từ mới / mục tiêu' : 'Từ mới'} />
    <Stat value={week.remembered} label="Đang nhớ" /><Stat value={week.not_remembered} label="Chưa nhớ" />
    <Stat value={week.attempts} label={`Lượt học · ${week.words} từ`} /><Stat value={accuracy === null ? '—' : `${accuracy}%`} label="Tỷ lệ đúng" />
  </div>
}

export function VocabWeekPage({ csrf }: { csrf: string }) {
  const [state, retry] = useLoaded(getVocabWeek)
  const [topics] = useLoaded(getVocabTopics)
  const [goal, setGoal] = useState('')
  const [chosen, setChosen] = useState<string[]>([])
  const [saved, setSaved] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle')
  const current = state.kind === 'ready' ? state.data.current : null
  useEffect(() => {
    if (!current) return
    setGoal(current.goal ? String(current.goal) : '')
    setChosen(current.topics.map(topic => topic.id))
  }, [current])
  if (state.kind !== 'ready' || !current) return <LoadMessage state={state} retry={retry} missing="Không tải được chu kỳ tuần." back={back} />
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaved('busy')
    try { await saveVocabWeek(goal ? Number(goal) : null, chosen, csrf); setSaved('done'); retry() } catch { setSaved('failed') }
  }
  const today = new Date().toLocaleDateString('sv-SE')
  return <>
    <VocabCrumbs items={[{ label: 'Chu kỳ tuần' }]} />
    <SectionHeading eyebrow={`CHU KỲ 7 NGÀY · ${formatDay(current.start)} – ${formatDay(current.end)}`} title="Tuần này" detail="Mục tiêu là tùy chọn và có thể đổi bất cứ lúc nào. Không khóa chủ đề hay từ mới; từ chưa nhớ được giữ lại để ôn." />
    <WeekNumbers week={current} />
    <ol className="vocab-days" aria-label="Lượt học theo ngày">{current.days.map(day => <li key={day.date} className={`${day.attempts ? 'active' : ''} ${day.date === today ? 'today' : ''}`}>
      <small>{formatDay(day.date, true)}</small><strong>{day.attempts}</strong>
    </li>)}</ol>
    <div className="vocab-actions">
      <Link className="primary-button" to={studyUrl({ kind: 'recommended' })}>Học theo chu kỳ</Link>
      <Link className="outline-button" to={studyUrl({ kind: 'daily', mode: 'assessment' })}>Kiểm tra trong ngày</Link>
      <Link className="outline-button" to={studyUrl({ kind: 'weekly', mode: 'assessment', size: String(Math.max(1, Math.min(current.new_words, 200))) })}>Kiểm tra cuối tuần</Link>
    </div>
    <p className="quiet-text">Đề xuất trong chu kỳ ưu tiên ôn lại từ đã học trong tuần (chưa ôn hôm nay) trước khi thêm từ mới.</p>
    {current.assessments.length > 0 && <Section id="assessments" title="Bài kiểm tra trong tuần"><ul>{current.assessments.map(item => <li key={item.id}>
      <Link to={sessionUrl(item.id)}>{kindLabels[item.kind] ?? item.kind}</Link> · {formatStamp(item.completed_at, true)} · {item.correct}/{item.total}
    </li>)}</ul></Section>}
    <Section id="week-settings" title="Mục tiêu và chủ đề quan tâm">
      <form onSubmit={save} className="vocab-week-form">
        <label>Mục tiêu từ mới trong tuần (để trống nếu không đặt) <input type="number" min={1} max={5000} value={goal} onChange={event => { setGoal(event.target.value); setSaved('idle') }} /></label>
        {topics.kind === 'ready' && <fieldset><legend>Chủ đề quan tâm (được ưu tiên khi đề xuất)</legend><div className="vocab-topic-checks">{topics.data.map(topic => <label key={topic.id}>
          <input type="checkbox" checked={chosen.includes(topic.id)} onChange={event => { setChosen(event.target.checked ? [...chosen, topic.id] : chosen.filter(id => id !== topic.id)); setSaved('idle') }} /> {topic.english}
        </label>)}</div></fieldset>}
        <button className="primary-button" disabled={saved === 'busy'}>Lưu</button>
        {saved === 'done' && <span role="status" className="quiet-text"> Đã lưu.</span>}
        {saved === 'failed' && <span role="alert" className="practice-error"> Chưa lưu được.</span>}
      </form>
    </Section>
    <Section id="history" title="Các tuần trước · Weekly History">
      {state.data.history.length ? <ul className="vocab-rows">{state.data.history.map(week => <li key={week.start} className="vocab-row">
        <span className="vocab-row-main"><Link to={`/vocabulary/week/${week.start}`}>{formatDay(week.start)} – {formatDay(week.end)}</Link>
          <small>{week.new_words} từ mới · {week.attempts} lượt · {week.not_remembered} chưa nhớ · {week.assessments.length} bài kiểm tra</small></span>
        <ArrowRight size={16} />
      </li>)}</ul> : <p>Chưa có tuần nào trước tuần này.</p>}
    </Section>
  </>
}

export function VocabWeekDetailPage() {
  const { start = '' } = useParams()
  const load = useCallback(() => getVocabWeekDetail(start), [start])
  const [state, retry] = useLoaded(load)
  if (state.kind !== 'ready') return <LoadMessage state={state} retry={retry} missing="Không tìm thấy tuần này." back="/vocabulary/week" />
  const week = state.data
  return <>
    <VocabCrumbs items={[{ to: '/vocabulary/week', label: 'Chu kỳ tuần' }, { label: `${formatDay(week.start)} – ${formatDay(week.end)}` }]} />
    <SectionHeading eyebrow="WEEKLY LOG" title={`Tuần ${formatDay(week.start)} – ${formatDay(week.end)}`} />
    <WeekNumbers week={week} />
    {week.words.length > 0 && <div className="vocab-actions"><Link className="primary-button" to={studyUrl({ kind: 'custom', entries: week.words.slice(0, 200).map(word => word.id).join(',') })}>Ôn lại từ của tuần này</Link></div>}
    {week.assessments.length > 0 && <Section id="week-assessments" title="Bài kiểm tra"><ul>{week.assessments.map(item => <li key={item.id}><Link to={sessionUrl(item.id)}>{kindLabels[item.kind] ?? item.kind}</Link> · {item.correct}/{item.total}</li>)}</ul></Section>}
    <Section id="week-words" title={`Từ học lần đầu trong tuần (${week.words.length})`}>{week.words.length ? <WordRows words={week.words} /> : <p>Không có từ mới trong tuần này.</p>}</Section>
  </>
}

