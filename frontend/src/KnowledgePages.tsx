import { useCallback, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CircleAlert, CircleHelp, ExternalLink } from 'lucide-react'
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
  if (topic.children > 0) return []
  if (area === 'tips') return topic.has_content ? [] : ['nội dung']
  return [!topic.has_content && 'lý thuyết', !topic.formulas && 'công thức', !topic.examples && 'ví dụ', !topic.exercises && 'bài tập'].filter((item): item is string => Boolean(item))
}

function contents(topic: TopicSummary): string {
  if (topic.children > 0) return `${topic.children} mục con`
  return [topic.formulas && `${topic.formulas} công thức`, topic.examples && `${topic.examples} ví dụ`, topic.exercises && `${topic.exercises} bài tập`].filter(Boolean).join(' · ')
}

export function KnowledgeLibrary({ area, isAdmin }: { area: Area; isAdmin: boolean }) {
  if (!isAdmin) return <div className="message-panel" role="status"><div><strong>Kho kiến thức đang chờ kiểm duyệt.</strong><p>Nội dung chưa kiểm duyệt chỉ hiển thị cho tài khoản Admin. Learner sẽ thấy sau khi nội dung được duyệt.</p></div></div>
  return <ReviewLibrary area={area} />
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
        {state.data.learning_path.length > 0 && <details className="kb-path mb-6" open><summary>Lộ trình theo bài tiên quyết</summary>
          <ol className="list-decimal pl-6">{state.data.learning_path.map(topic => <li key={topic.id}><TopicRow topic={topic} area="grammar" /></li>)}</ol>
        </details>}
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
    <span className="kb-meta">{contents(topic) && <small>{contents(topic)}</small>}{gaps.length > 0 && <small className="kb-gap">Cần bổ sung: {gaps.join(', ')}</small>}</span>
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
  return <><Link to={back} className="back-link">← Back to {area === 'grammar' ? 'Grammar' : 'Tips & Tricks'}</Link>
    <LoadMessage state={state} retry={retry} missing="Không tìm thấy chủ điểm." back={back} />
    {topic && <TopicArticle topic={topic} csrf={csrf} />}
  </>
}

function TopicArticle({ topic, csrf }: { topic: KnowledgeDetail; csrf: string }) {
  const area = topic.category.area
  const gaps = missing({ ...topic, formulas: topic.formulas.length, examples: topic.examples.length }, area)
  const link = (item: TopicSummary) => `/${area}/topic/${item.id}`
  const parts: [string, string, boolean][] = [
    ['theory', 'Lý thuyết · Theory', true], ['formulas', 'Công thức · Formulas', topic.formulas.length > 0], ['examples', 'Ví dụ · Examples', topic.examples.length > 0],
    ['children', 'Mục con · Subtopics', topic.children.length > 0], ['practice', 'Luyện tập · Practice', topic.questions.length > 0], ['gaps', 'Cần bổ sung', gaps.length > 0],
    ['review', 'Ghi chú kiểm duyệt', topic.review_notes.length > 0], ['sources', 'Nguồn tham khảo', topic.sources.length > 0],
  ]
  return <div className="article-layout"><article className="article lesson-article">
    <div className="article-meta"><ReviewLabel /><span>{topic.category.title_vi.toUpperCase()} · {topic.id}</span></div>
    <h1>{topic.title_en}</h1>
    <p className="lesson-vi-title">{topic.title_vi}</p>
    <p className="kb-crumbs">
      <Link to={`/${area}#group-${topic.category.code}`}>{topic.category.title_vi}</Link>
      {topic.parent && <> › <Link to={link(topic.parent)}>{topic.parent.title_en} · {topic.parent.title_vi}</Link></>}
      <span className="kb-origin">{origins[topic.origin] ?? topic.origin}</span>
      {topic.aliases.length > 0 && <span className="kb-origin">Mã cũ: {topic.aliases.join(', ')}</span>}
    </p>
    <div className="article-rule" />
    {topic.prerequisites.length > 0 && <Section id="prerequisites" title="Bài tiên quyết"><ul>
      {topic.prerequisites.map(item => <li key={item.id}><Link className="inline-link" to={link(item)}>{item.title_vi} · {item.id}</Link></li>)}
    </ul></Section>}
    <Section id="theory" title="Lý thuyết · Theory">{topic.content_vi
      ? topic.content_vi.split(/\n\s*\n/).map((paragraph, index) => <p key={index} lang="vi"><Inline text={paragraph} /></p>)
      : <p className="kb-empty">Chưa có nội dung lý thuyết cho mục này.</p>}</Section>
    {topic.formulas.length > 0 && <Section id="formulas" title="Công thức · Formulas"><div className="formula-list">{topic.formulas.map(formula => <div className="formula-row" key={formula.id}>
      <small>{formulaKinds[formula.kind] ?? formula.kind}</small><code className="formula-pattern">{formula.pattern}</code>
      {formula.explanation_vi && <p lang="vi"><Inline text={formula.explanation_vi} /></p>}
    </div>)}</div></Section>}
    {topic.examples.length > 0 && <Section id="examples" title="Ví dụ · Examples">{topic.examples.map(example => <div className="example-block" key={example.id}>
      <small>{example.id}</small><p lang="en">{example.english}</p><p className="example-vi" lang="vi">{example.vietnamese}</p>
      {example.explanation_vi && <p className="example-vi" lang="vi"><Inline text={example.explanation_vi} /></p>}
    </div>)}</Section>}
    {topic.children.length > 0 && <Section id="children" title="Mục con · Subtopics"><div className="kb-list">{topic.children.map(child => <TopicRow key={child.id} topic={child} area={area} />)}</div></Section>}
    {topic.questions.length > 0 && <Section id="practice" title="Luyện tập · Practice">
      <p className="practice-intro">Tự kiểm tra. Đáp án mẫu và giải thích chỉ hiện sau khi bạn trả lời; không chấm điểm, không lưu lịch sử.</p>
      {topic.questions.map((question, index) => <PracticeQuestion key={question.id} name={`${topic.id}-${question.id}`} question={question} number={index + 1} check={answer => checkTopicPractice(topic.id, question.id, answer, csrf)} />)}
    </Section>}
    {gaps.length > 0 && <Section id="gaps" title="Cần bổ sung"><p className="kb-gap-note"><CircleAlert size={17} /> Mục này còn thiếu {gaps.join(', ')}.</p></Section>}
    {topic.review_notes.length > 0 && <Section id="review" title="Ghi chú kiểm duyệt"><ul className="kb-notes">{topic.review_notes.map(note => <li key={note.id}><strong>{note.id}</strong> {note.note} <small>({note.status ?? 'chưa rõ trạng thái'})</small></li>)}</ul></Section>}
    {topic.sources.length > 0 && <Section id="sources" title="Nguồn tham khảo"><ul className="kb-notes">{topic.sources.map(source => <li key={source.id}>
      <a href={source.url} target="_blank" rel="noopener noreferrer">{source.name} <ExternalLink size={13} /></a> <small>{source.relation === 'source_topic' ? 'tham khảo theo chủ đề' : 'chỉ là bối cảnh chung'}{source.scope ? ` · ${source.scope}` : ''}</small>
    </li>)}</ul><p className="practice-intro">Nguồn liên kết theo chủ đề, không phải trích dẫn từng câu. Nội dung được tự diễn đạt, không sao chép nguyên văn.</p></Section>}
    <div className="lesson-pager">
      {topic.previous ? <Link to={link(topic.previous)} className="outline-button"><ArrowLeft size={16} /> {topic.previous.title_en}</Link> : <span />}
      {topic.next ? <Link to={link(topic.next)} className="primary-button">Tiếp: {topic.next.title_en} <ArrowRight size={16} /></Link> : <Link to={`/${area}`} className="outline-button">Về thư viện</Link>}
    </div>
  </article>
  <aside className="article-side"><p className="eyebrow">IN THIS TOPIC</p>{parts.filter(([, , shown]) => shown).map(([key, label]) => <a key={key} href={`#${key}`}>{label}</a>)}<div className="aside-rule" /><p>Nội dung đang chờ kiểm duyệt.</p></aside>
  </div>
}

export function TipsPage({ isAdmin }: { isAdmin: boolean }) {
  return <><SectionHeading eyebrow="SMALL IDEAS, LASTING HABITS" title="Tips & Tricks." detail="Phương pháp học, cách ghi nhớ và các dạng bài tập để tham khảo. Đây không phải bài ngữ pháp." />
    <KnowledgeLibrary area="tips" isAdmin={isAdmin} /></>
}
