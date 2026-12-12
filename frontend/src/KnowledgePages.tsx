import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CircleAlert, CircleHelp, Clock, ExternalLink, GitBranch, Layers3, Network, Shapes, Split } from 'lucide-react'
import { checkTopicPractice, getKnowledge, getTopic, useLoaded, type KnowledgeDetail, type KnowledgeGroup, type TopicSummary } from './api'
import { Inline, LoadMessage, PracticeQuestion, Section } from './LessonParts'
import { SectionHeading } from './ui'

type Area = 'grammar' | 'tips'

const formulaKinds: Record<string, string> = {
  affirmative: 'Khẳng định', negative: 'Phủ định', question: 'Nghi vấn',
  be_affirmative: 'Khẳng định với be', be_negative: 'Phủ định với be', be_question: 'Nghi vấn với be',
  pattern: 'Cấu trúc', backshift: 'Lùi thì',
}
const origins: Record<string, string> = { synthesis: 'Tổng hợp từ nguồn', extension: 'Mở rộng (đề xuất)' }

export function ReviewLabel() { return <span className="review-label" title="needs_review: chưa được kiểm định độc lập">Cần kiểm duyệt</span> }

/** What a topic still lacks. Group topics are judged by their children; tips only need text. */
function missing(topic: TopicSummary, area: Area): string[] {
  if (topic.entry_type === 'category') return []
  if (topic.entry_type === 'learning_tip' || topic.entry_type === 'exercise_type') return topic.has_content ? [] : ['nội dung']
  if (topic.children > 0) return []
  if (area === 'tips') return topic.has_content ? [] : ['nội dung']
  return [!topic.has_content && 'lý thuyết', topic.formula_required !== false && !topic.formulas && 'công thức', !topic.examples && 'ví dụ', !topic.exercises && 'bài tập'].filter((item): item is string => Boolean(item))
}

function needsDepth(topic: TopicSummary, gaps: string[]) {
  return topic.entry_type === 'lesson' && gaps.length === 0 && (topic.examples < 10 || topic.exercises < 10)
}

function contents(topic: TopicSummary): string {
  if (topic.children > 0) return `${topic.children} mục con`
  return [topic.formulas && `${topic.formulas} công thức`, topic.examples && `${topic.examples} ví dụ`, topic.exercises && `${topic.exercises} bài tập`].filter(Boolean).join(' · ')
}

export function KnowledgeLibrary({ area, isAdmin }: { area: Area; isAdmin: boolean }) {
  if (!isAdmin) return <div className="message-panel" role="status"><div><strong>Kho kiến thức đang chờ kiểm duyệt.</strong><p>Nội dung chưa kiểm duyệt chỉ hiển thị cho tài khoản Admin. Learner sẽ thấy sau khi nội dung được duyệt.</p></div></div>
  if (area === 'grammar') return <GrammarNavigation />
  return <ReviewLibrary area={area} />
}

const categoryPresentation = {
  word_classes: [Shapes, 'Nhận biết từ loại và cách chúng hoạt động trong câu.'],
  foundations: [Layers3, 'Tìm hiểu thành phần câu, mẫu câu và nền tảng động từ.'],
  tenses: [Clock, 'Diễn đạt thời gian và góc nhìn về hành động.'],
  comparison: [Split, 'Phân biệt cách dùng của những thì dễ nhầm.'],
  other_structures: [BookOpen, 'Khám phá các cấu trúc ngữ pháp thường gặp.'],
  sentence_structures: [Network, 'Tìm hiểu cách tổ chức và biến đổi câu.'],
  relative_clauses: [GitBranch, 'Nối thông tin bằng mệnh đề quan hệ.'],
} as const

const categoryUrl = (code: string) => `/grammar/category/${encodeURIComponent(code)}`
const loadGrammar = () => getKnowledge('grammar')
const searchKey = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

function GrammarCrumb({ category, lesson }: { category?: { code: string; title_vi: string }; lesson?: string }) {
  return <nav className="kb-crumbs grammar-crumb" aria-label="Đường dẫn Grammar">
    <Link to="/grammar">Grammar</Link><span aria-hidden="true">›</span>
    {category && (lesson ? <Link to={categoryUrl(category.code)}>{category.title_vi}</Link> : <span aria-current="page">{category.title_vi}</span>)}
    {lesson && <><span aria-hidden="true">›</span><span aria-current="page">{lesson}</span></>}
    {!category && <span aria-current="page">Lộ trình học</span>}
  </nav>
}

export function GrammarNavigation({ view = 'overview', isAdmin = true }: { view?: 'overview' | 'category' | 'path'; isAdmin?: boolean }) {
  if (!isAdmin) return <><Link to="/grammar" className="back-link">← Về Grammar</Link><KnowledgeLibrary area="grammar" isAdmin={false} /></>
  return <GrammarReview view={view} />
}

function GrammarReview({ view }: { view: 'overview' | 'category' | 'path' }) {
  const { categoryCode } = useParams()
  const [state, retry] = useLoaded(loadGrammar)
  return <>
    {view !== 'overview' && <Link to="/grammar" className="back-link">← Về Grammar</Link>}
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy kho kiến thức." />
    {state.kind === 'ready' && (() => {
      const { groups, learning_path: path } = state.data
      if (view === 'category') {
        const group = groups.find(group => group.code === categoryCode)
        return group ? <GrammarCategory key={group.id} group={group} /> : <p role="status">Không tìm thấy nhóm kiến thức.</p>
      }
      if (view === 'path') return <>
        <GrammarCrumb />
        <SectionHeading eyebrow="GRAMMAR" title="Lộ trình theo bài tiên quyết" detail="Các chủ điểm có liên kết tiên quyết được xếp theo thứ tự học." />
        {path.length ? <ol className="kb-path list-decimal pl-6">{path.map(topic => <li key={topic.id}><TopicRow topic={topic} area="grammar" /></li>)}</ol> : <p>Chưa có lộ trình tiên quyết.</p>}
      </>
      return <>
        <div className="kb-summary"><ReviewLabel /><span>{state.data.total} chủ điểm trong {groups.length} nhóm</span></div>
        <div className="grammar-card-grid">{groups.map(group => {
          const [Icon, description] = categoryPresentation[group.code as keyof typeof categoryPresentation] ?? [BookOpen, 'Khám phá các chủ điểm trong nhóm này.']
          return <Link key={group.id} to={categoryUrl(group.code)} className="grammar-category-card">
            <Icon size={22} aria-hidden="true" />
            <h2>{group.title_vi}</h2>
            <span lang="en">{group.title_en}</span>
            <p>{description}</p>
            <strong>{group.topics.length} chủ điểm <ArrowRight size={16} aria-hidden="true" /></strong>
          </Link>
        })}</div>
        {path.length > 0 && <section className="grammar-path-entry"><Link className="outline-button" to="/grammar/path"><GitBranch size={17} /> Lộ trình theo bài tiên quyết <ArrowRight size={16} /></Link></section>}
      </>
    })()}
  </>
}

function GrammarCategory({ group }: { group: KnowledgeGroup }) {
  const [query, setQuery] = useState('')
  const terms = searchKey(query).trim().split(/\s+/).filter(Boolean)
  const matches = group.topics.filter(topic => terms.every(term => searchKey(`${topic.id} ${topic.title_vi} ${topic.title_en} ${topic.cefr ?? ''}`).includes(term)))
  return <>
    <GrammarCrumb category={group} />
    <SectionHeading eyebrow={group.title_en} title={group.title_vi} />
    <label className="grammar-search"><span>Tìm chủ điểm trong nhóm</span>
      <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Tên tiếng Việt, tiếng Anh hoặc mã" />
    </label>
    <div className="kb-summary"><ReviewLabel /><span role="status">{terms.length ? `${matches.length} / ${group.topics.length}` : group.topics.length} chủ điểm</span></div>
    {matches.length ? <div className="grammar-card-grid">{matches.map(topic => <GrammarTopicCard key={topic.id} topic={topic} />)}</div>
      : <p>{terms.length ? 'Không có chủ điểm khớp với tìm kiếm.' : 'Nhóm này chưa có chủ điểm.'}</p>}
  </>
}

function GrammarTopicCard({ topic }: { topic: TopicSummary }) {
  const gaps = missing(topic, 'grammar')
  return <Link to={`/grammar/topic/${encodeURIComponent(topic.id)}`} className="grammar-category-card grammar-topic-card">
    <div className="grammar-topic-meta">
      <span>{topic.id}</span>
      {topic.cefr && <span>CEFR {topic.cefr}</span>}
    </div>
    <h2>{topic.title_vi}</h2>
    <span lang="en">{topic.title_en}</span>
    {gaps.length > 0 && <small className="kb-gap">Cần bổ sung: {gaps.join(', ')}</small>}
      {needsDepth(topic, gaps) && <small>Mức nền tảng · Cần đào sâu</small>}
    {topic.children > 0 && <small>{topic.children} mục con</small>}
    <div className="grammar-topic-footer">
      <small>{(topic.formula_required !== false || topic.formulas > 0) && `${topic.formulas} ${topic.formula_required === false ? 'mẫu' : 'công thức'} · `}{topic.examples} ví dụ · {topic.exercises} bài tập</small>
      <ArrowRight size={16} aria-hidden="true" />
    </div>
  </Link>
}

function ReviewLibrary({ area }: { area: Area }) {
  const load = useCallback(() => getKnowledge(area), [area])
  const [state, retry] = useLoaded(load)
  return <>
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy kho kiến thức." back={`/${area}`} />
    {state.kind === 'ready' && (state.data.total === 0
      ? <div className="message-panel"><div><strong>Chưa có kho kiến thức.</strong><p>Import gói kiến thức bằng lệnh <code>app.content_cli import-knowledge</code>.</p></div></div>
      : <>
        <div className="kb-summary"><ReviewLabel /><span>{state.data.total} chủ điểm trong {state.data.groups.length} nhóm</span></div>
        <nav className="kb-group-nav" aria-label="Nhóm kiến thức">{state.data.groups.map((group, index) => <a key={group.id} href={`#group-${group.code}`}>{String(index + 1).padStart(2, '0')} · {group.title_vi}</a>)}</nav>
        {state.data.groups.map((group, index) => <GroupSection key={group.id} group={group} index={index} area={area} />)}
        <div className="quiet-note"><CircleHelp size={18} /><p>Thứ tự nhóm là đề xuất từ cơ bản đến nâng cao, chưa phải lộ trình hay mức CEFR chính thức. Toàn bộ nội dung đang ở trạng thái <em>needs_review</em>: chưa được kiểm định độc lập.</p></div>
      </>)}
  </>
}

function GroupSection({ group, index, area }: { group: KnowledgeGroup; index: number; area: Area }) {
  const roots = group.topics.filter(topic => !topic.parent_id)
  return <section className="kb-group" id={`group-${group.code}`} aria-labelledby={`group-${group.code}-title`}>
    <div className="kb-group-heading"><span className="list-number">{String(index + 1).padStart(2, '0')}</span><div><h2 id={`group-${group.code}-title`}>{group.title_vi}</h2><p>{group.title_en} · {group.topics.length} chủ điểm</p></div></div>
    <div className="kb-list">{roots.map(topic => <div key={topic.id}>
      <TopicRow topic={topic} area={area} />
      {topic.children > 0 && <div className="kb-children">{group.topics.filter(child => child.parent_id === topic.id).map(child => <TopicRow key={child.id} topic={child} area={area} />)}</div>}
    </div>)}</div>
  </section>
}

function TopicRow({ topic, area }: { topic: TopicSummary; area: Area }) {
  const gaps = missing(topic, area)
  return <Link to={`/${area}/topic/${topic.id}`} className="kb-row">
    <span className="kb-id">{topic.id}</span>
    <span className="kb-title"><strong>{topic.title_en}</strong><em>{topic.title_vi}</em></span>
    <span className="kb-meta">{area === 'grammar' && topic.cefr && <small>CEFR {topic.cefr}</small>}{area === 'grammar' ? <small>{topic.formulas} công thức · {topic.examples} ví dụ · {topic.exercises} bài tập{topic.children > 0 && ` · ${topic.children} mục con`}</small> : contents(topic) && <small>{contents(topic)}</small>}{gaps.length > 0 && <small className="kb-gap">Cần bổ sung: {gaps.join(', ')}</small>}</span>
    <ArrowRight size={16} />
  </Link>
}

export function KnowledgeTopicPage({ area, csrf, isAdmin }: { area: Area; csrf: string; isAdmin: boolean }) {
  if (!isAdmin) return <><Link to={`/${area}`} className="back-link">← Back</Link><KnowledgeLibrary area={area} isAdmin={false} /></>
  return <TopicDetail area={area} csrf={csrf} />
}

function TopicDetail({ area, csrf }: { area: Area; csrf: string }) {
  const { topicId = '' } = useParams()
  const navigate = useNavigate()
  const load = useCallback(() => getTopic(topicId), [topicId])
  const [state, retry] = useLoaded(load)
  const topic = state.kind === 'ready' ? state.data : null
  useEffect(() => {
    if (topic?.resolved_from) navigate(`/${topic.category.area}/topic/${topic.id}`, { replace: true, state: { from: topic.resolved_from } })
  }, [topic, navigate])
  const back = `/${topic?.category.area ?? area}`
  return <>{(!topic || topic.category.area !== 'grammar') && <Link to={back} className="back-link">← Back to {area === 'grammar' ? 'Grammar' : 'Tips & Tricks'}</Link>}
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy chủ điểm." back={back} />
    {topic && <>{topic.category.area === 'grammar' && <GrammarCrumb category={topic.category} lesson={topic.title_vi} />}<TopicArticle key={topic.id} topic={topic} csrf={csrf} /></>}
  </>
}

type GuidedStep = {
  id: string
  title: string
  preview: string
  requiresCheck?: boolean
  render: (setChecked: (checked: boolean) => void) => ReactNode
}

function GuidedLesson({ steps, children }: { steps: GuidedStep[]; children: ReactNode }) {
  const [index, setIndex] = useState(-1)
  const [checked, setChecked] = useState(false)
  const step = steps[index]
  const move = (next: number) => {
    setChecked(false)
    setIndex(next)
    requestAnimationFrame(() => document.getElementById('guided-lesson-title')?.focus())
  }
  if (!step) return <section aria-labelledby="guided-lesson-title">
    <h2 id="guided-lesson-title" tabIndex={-1}>Nội dung bài học</h2>
    <div className="kb-list">
      {steps.filter((item, position) => steps.findIndex(candidate => candidate.id === item.id) === position).map(item => (
        <div className="message-panel" key={item.id}>
          <div><strong>{item.id === 'examples' ? 'Ví dụ' : item.id === 'practice' ? 'Luyện tập' : item.title}</strong><p><Inline text={item.preview} /></p></div>
          {item === steps[0] && <button className="primary-button" onClick={() => move(0)}>Mở lý thuyết <ArrowRight size={16} /></button>}
        </div>
      ))}
    </div>
    {children}
  </section>
  return <div id={step.id} className="lesson-section">
    <h2 id="guided-lesson-title" tabIndex={-1}>{step.title}</h2>
    {step.requiresCheck && <p className="practice-intro">Thử trả lời rồi bấm Kiểm tra để xem giải thích và sang câu tiếp theo.</p>}
    {step.render(setChecked)}
    <div className="guided-controls">
      <button className="back-link" onClick={() => move(index - 1)}><ArrowLeft size={16} /> {index === 0 ? 'Về tóm tắt' : 'Bước trước'}</button>
      {(!step.requiresCheck || checked) &&
        <button className="primary-button" onClick={() => move(index === steps.length - 1 ? -1 : index + 1)}>
          {index === steps.length - 1 ? 'Về tóm tắt bài' : 'Tiếp tục'} <ArrowRight size={16} />
        </button>}
    </div>
  </div>
}

function TopicArticle({ topic, csrf }: { topic: KnowledgeDetail; csrf: string }) {
  const area = topic.category.area
  const gaps = missing({ ...topic, formulas: topic.formulas.length, examples: topic.examples.length }, area)
  const foundationOnly = needsDepth({ ...topic, formulas: topic.formulas.length, examples: topic.examples.length }, gaps)
  const patterns = topic.formula_required === false ? topic.patterns_vi : null
  const structureTitle = topic.formula_required === false ? 'Quy tắc và mẫu vị trí' : 'Công thức'
  const link = (item: TopicSummary) => `/${area}/topic/${item.id}`
  const parts: [string, string, boolean][] = [
    ['theory', 'Lý thuyết · Theory', true], ['formulas', 'Công thức · Formulas', topic.formulas.length > 0], ['examples', 'Ví dụ · Examples', topic.examples.length > 0],
    ['children', 'Mục con · Subtopics', topic.children.length > 0], ['practice', 'Luyện tập · Practice', topic.questions.length > 0], ['gaps', 'Cần bổ sung', gaps.length > 0],
    ['review', 'Ghi chú kiểm duyệt', topic.review_notes.length > 0], ['sources', 'Nguồn tham khảo', topic.sources.length > 0],
  ]
  const theory = topic.content_vi
      ? topic.content_vi.split(/\n\s*\n/).map((paragraph, index) => <p key={index} lang="vi"><Inline text={paragraph} /></p>)
      : <p className="kb-empty">Chưa có nội dung lý thuyết cho mục này.</p>
  const formulas = <div className="formula-list">{topic.formulas.map(formula => <div className="formula-row" key={formula.id}>
      <small>{formulaKinds[formula.kind] ?? formula.kind}</small><code className="formula-pattern">{formula.pattern}</code>
      {formula.explanation_vi && <p lang="vi"><Inline text={formula.explanation_vi} /></p>}
    </div>)}</div>
  const renderExample = (example: KnowledgeDetail['examples'][number]) => <div className="example-block" key={example.id}>
      <small>{example.id}</small><p lang="en">{example.english}</p><p className="example-vi" lang="vi">{example.vietnamese}</p>
      {example.explanation_vi && <p className="example-vi" lang="vi"><Inline text={example.explanation_vi} /></p>}
    </div>
  const renderQuestion = (question: KnowledgeDetail['questions'][number], index: number, setChecked?: (checked: boolean) => void) =>
    <PracticeQuestion key={question.id} name={`${topic.id}-${question.id}`} question={question} number={index + 1} guided={area === 'grammar'} onAnswerChange={() => setChecked?.(false)} check={async answer => {
      const result = await checkTopicPractice(topic.id, question.id, answer, csrf)
      setChecked?.(true)
      return result
    }} />
  const steps: GuidedStep[] = [
    { id: 'theory', title: 'Lý thuyết', preview: topic.content_vi ? topic.content_vi.split(/\s+/).slice(0, 16).join(' ') + '…' : 'Xem nội dung hiện có', render: () => theory },
    ...(topic.formulas.length || patterns ? [{
      id: 'formulas',
      title: structureTitle,
      preview: topic.formula_note_vi ?? (patterns ? 'Các mẫu được nêu trong bài' : `${topic.formulas.length} công thức`),
      render: () => <>{patterns && <p lang="vi"><Inline text={patterns} /></p>}{topic.formulas.length > 0 && formulas}</>,
    }] : []),
    ...topic.examples.map((example, index) => ({ id: 'examples', title: `Ví dụ ${index + 1} / ${topic.examples.length}`, preview: `${topic.examples.length} ví dụ song ngữ`, render: () => renderExample(example) })),
    ...topic.questions.map((question, index) => ({ id: 'practice', title: `Luyện tập ${index + 1} / ${topic.questions.length}`, preview: `${topic.questions.length} câu tự kiểm tra`, requiresCheck: true, render: (setChecked: (checked: boolean) => void) => renderQuestion(question, index, setChecked) })),
  ]
  const sources = <><ul className="kb-notes">{topic.sources.map(source => <li key={source.id}>
      <a href={source.url} target="_blank" rel="noopener noreferrer">{source.name} <ExternalLink size={13} /></a> <small>{source.relation === 'source_topic' ? 'tham khảo theo chủ đề' : 'chỉ là bối cảnh chung'}{source.scope ? ` · ${source.scope}` : ''}</small>
    </li>)}</ul><p className="practice-intro">Nguồn liên kết theo chủ đề, không phải trích dẫn từng câu. Nội dung được tự diễn đạt, không sao chép nguyên văn.</p></>
  const pager = <div className="lesson-pager">
      {topic.previous ? <Link to={link(topic.previous)} className={area === 'grammar' ? 'back-link' : 'outline-button'}><ArrowLeft size={16} /> {topic.previous.title_en}</Link> : <span />}
      {topic.next ? <Link to={link(topic.next)} className={area === 'grammar' ? 'back-link' : 'primary-button'}>Tiếp: {topic.next.title_en} <ArrowRight size={16} /></Link> : <Link to={`/${area}`} className={area === 'grammar' ? 'back-link' : 'outline-button'}>Về thư viện</Link>}
    </div>
  return <div className="article-layout"><article className="article lesson-article">
    <div className="article-meta"><ReviewLabel /><span>{topic.category.title_vi.toUpperCase()} · {topic.id}</span></div>
    <h1>{topic.title_en}</h1>
    <p className="lesson-vi-title">{topic.title_vi}</p>
    {foundationOnly && <p className="practice-intro">Mức nền tảng · Cần đào sâu bằng thêm ví dụ hoặc bài tập.</p>}
    <p className="kb-crumbs">
      {area === 'tips' && <Link to={`/${area}#group-${topic.category.code}`}>{topic.category.title_vi}</Link>}
      {topic.parent && <> › <Link to={link(topic.parent)}>{topic.parent.title_en} · {topic.parent.title_vi}</Link></>}
      <span className="kb-origin">{origins[topic.origin] ?? topic.origin}</span>
      {topic.aliases.length > 0 && <span className="kb-origin">Mã cũ: {topic.aliases.join(', ')}</span>}
    </p>
    <div className="article-rule" />
    {topic.prerequisites.length > 0 && <Section id="prerequisites" title="Bài tiên quyết"><ul>
      {topic.prerequisites.map(item => <li key={item.id}><Link className="inline-link" to={link(item)}>{item.title_vi} · {item.id}</Link></li>)}
    </ul></Section>}
    {area === 'grammar' ? <GuidedLesson steps={steps}>
      {topic.sources.length > 0 && <details className="guided-sources"><summary>Nguồn tham khảo</summary>{sources}</details>}
      {pager}
    </GuidedLesson> : <>
      <Section id="theory" title="Lý thuyết · Theory">{theory}</Section>
      {topic.formulas.length > 0 && <Section id="formulas" title="Công thức · Formulas">{formulas}</Section>}
      {topic.examples.length > 0 && <Section id="examples" title="Ví dụ · Examples">{topic.examples.map(renderExample)}</Section>}
      {topic.questions.length > 0 && <Section id="practice" title="Luyện tập · Practice">{topic.questions.map((question, index) => renderQuestion(question, index))}</Section>}
    </>}
    {topic.children.length > 0 && <Section id="children" title="Mục con · Subtopics"><div className="kb-list">{topic.children.map(child => <TopicRow key={child.id} topic={child} area={area} />)}</div></Section>}
    {gaps.length > 0 && <Section id="gaps" title="Cần bổ sung"><p className="kb-gap-note"><CircleAlert size={17} /> Mục này còn thiếu {gaps.join(', ')}.</p></Section>}
    {topic.review_notes.length > 0 && <Section id="review" title="Ghi chú kiểm duyệt"><ul className="kb-notes">{topic.review_notes.map(note => <li key={note.id}><strong>{note.id}</strong> {note.note} <small>({note.status ?? 'chưa rõ trạng thái'})</small></li>)}</ul></Section>}
    {area === 'tips' && <>{topic.sources.length > 0 && <Section id="sources" title="Nguồn tham khảo">{sources}</Section>}{pager}</>}
  </article>
  {area === 'tips' && <aside className="article-side"><p className="eyebrow">IN THIS TOPIC</p>{parts.filter(([, , shown]) => shown).map(([key, label]) => <a key={key} href={`#${key}`}>{label}</a>)}<div className="aside-rule" /><p>Nội dung đang chờ kiểm duyệt.</p></aside>}
  </div>
}

export function TipsPage({ isAdmin }: { isAdmin: boolean }) {
  return <><SectionHeading eyebrow="SMALL IDEAS, LASTING HABITS" title="Tips & Tricks." detail="Phương pháp học, cách ghi nhớ và các dạng bài tập để tham khảo. Đây không phải bài ngữ pháp." />
    <KnowledgeLibrary area="tips" isAdmin={isAdmin} /></>
}
