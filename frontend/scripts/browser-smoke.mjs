import assert from 'node:assert/strict'
/* global document, window, getComputedStyle */
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const base = process.env.EW_SMOKE_WEB_URL
const screenshots = new URL('../../backend/runtime/screenshots/', import.meta.url)
await mkdir(screenshots, { recursive: true })

const edgeProcess = spawn(edge, [
  '--headless=new', '--no-first-run', '--disable-gpu',
  `--user-data-dir=${process.env.EW_SMOKE_PROFILE_DIR}`,
  `--remote-debugging-port=${process.env.EW_SMOKE_CDP_PORT}`,
  'about:blank',
], { stdio: 'ignore' })
let browser
try {
  let ready = false
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const result = await fetch(`http://127.0.0.1:${process.env.EW_SMOKE_CDP_PORT}/json/version`)
      if (result.ok) { ready = true; break }
    } catch { /* Edge is still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  if (!ready) throw new Error('Edge DevTools did not become ready')
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.EW_SMOKE_CDP_PORT}`)
  const context = browser.contexts()[0]
  const page = await context.newPage()
  page.on('response', response => { if (response.url().includes('/api/auth/login')) console.error('Login HTTP status:', response.status()) })
  page.on('requestfailed', request => { if (request.url().includes('/api/')) console.error('API request failed:', request.url(), request.failure()?.errorText) })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(base, { waitUntil: 'commit', timeout: 15000 })
  await page.getByText('Good to see you.').waitFor()
  await page.screenshot({ path: fileURLToPath(new URL('auth-login.png', screenshots)) })
  await page.getByLabel('Username').fill(process.env.EW_SMOKE_USERNAME)
  await page.getByLabel('Password').fill(process.env.EW_SMOKE_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Local service ready').waitFor({ timeout: 5000 }).catch(async error => {
    console.error('Post-login screen:', (await page.locator('body').innerText()).slice(0, 300))
    throw error
  })
  await page.getByText('Demo Content').first().waitFor()
  await page.reload()
  await page.getByText('Local service ready').waitFor()

  const routes = [
    ['/', 'A quieter place', 'home.png'],
    ['/grammar', 'Grammar, made clearer', 'grammar.png'],
    ['/grammar/G02-SENTENCE', 'Sentence Foundations'],
    ['/grammar/G06-PRESENT-SIMPLE', 'Present Simple with ordinary verbs', 'grammar-lesson.png'],
    ['/vocabulary', 'This week', 'vocabulary.png'],
    ['/vocabulary/word', 'curious'],
    ['/tips', 'SMALL IDEAS'],
    ['/ielts', 'Coming soon'],
    ['/my-learning', 'My Learning'],
    ['/content-management', 'Content Management'],
    ['/settings', 'Appearance'],
    ['/storage-backup', 'Backup location', 'storage.png'],
    ['/account', 'Your account'],
  ]
  for (const [route, expected, screenshot] of routes) {
    await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' })
    await page.getByText('Local service ready').waitFor()
    await page.getByText(expected).first().waitFor()
    assert.match(await page.locator('body').textContent(), new RegExp(expected))
    assert.equal(await page.locator('nav[aria-label="Main navigation"] a').count(), 6)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `${route} overflows desktop`)
    if (screenshot) await page.screenshot({ path: fileURLToPath(new URL(screenshot, screenshots)) })
  }
  await page.goto(`${base}/vocabulary`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: /reflect/ }).click()
  await page.getByRole('heading', { name: 'reflect' }).waitFor()
  await page.goto(`${base}/grammar/demo`, { waitUntil: 'domcontentloaded' })
  await page.locator('.library-row').first().waitFor()
  assert.equal(await page.locator('.library-row').count(), 4)
  await page.getByRole('link', { name: /Present forms of be/ }).click()
  await page.getByRole('heading', { name: 'Present forms of be', level: 1 }).waitFor()
  const body = await page.locator('body').innerText()
  for (const text of ['Theory · Lý thuyết', 'S + am/is/are + C', 'Are you ready?', 'Bạn đã sẵn sàng chưa?', '/ˈred.i/', 'Check the main verb']) assert.ok(body.includes(text), `Lesson is missing ${text}`)
  assert.ok(!body.includes('Đáp án mẫu:'), 'Sample answers must stay hidden before an answer is submitted')
  const fill = page.getByRole('form', { name: 'Câu 1', exact: true })
  await fill.getByRole('textbox').fill('are')
  await fill.getByRole('button', { name: 'Kiểm tra' }).click()
  await fill.getByText('Chưa khớp đáp án mẫu').waitFor()
  await fill.getByRole('textbox').fill('is')
  await fill.getByRole('button', { name: 'Kiểm tra' }).click()
  await fill.getByText('Khớp đáp án mẫu').waitFor()
  await page.getByRole('link', { name: /Bài tiếp: Present Simple/ }).click()
  await page.getByRole('heading', { name: 'Present Simple with ordinary verbs', level: 1 }).waitFor()
  await page.goto(`${base}/grammar/G01-POS`, { waitUntil: 'domcontentloaded' })
  const choice = page.getByRole('form', { name: 'Câu 1', exact: true })
  await choice.locator('label').filter({ hasText: 'B.' }).click()
  assert.equal(await choice.getByRole('radio', { name: 'B. verb' }).isChecked(), true)
  await choice.getByRole('button', { name: 'Kiểm tra' }).click()
  await choice.getByText('Đáp án mẫu: B. verb').waitFor()
  await page.screenshot({ path: fileURLToPath(new URL('grammar-practice.png', screenshots)), fullPage: true })
  await page.goto(`${base}/grammar`, { waitUntil: 'domcontentloaded' })
  await page.locator('.grammar-category-card').first().waitFor()
  const upgraded = Boolean(process.env.EW_SMOKE_KNOWLEDGE_UPGRADE)
  const v05 = process.env.EW_SMOKE_KNOWLEDGE_UPGRADE?.includes('v0_5')
  assert.equal(await page.locator('.grammar-category-card').count(), 7)
  await page.getByText(upgraded ? '143 chủ điểm trong 7 nhóm' : '135 chủ điểm trong 7 nhóm').waitFor()
  assert.equal(await page.locator('.kb-row, .library-row').count(), 0)
  await page.screenshot({ path: fileURLToPath(new URL('knowledge-library.png', screenshots)) })
  await page.locator('a[href="/grammar/category/word_classes"]').click()
  await page.waitForURL('**/grammar/category/word_classes')
  await page.getByRole('heading', { name: 'Từ loại', exact: true }).waitFor()
  await page.locator('.grammar-topic-card').first().waitFor()
  assert.equal(await page.locator('.grammar-topic-card').count(), 11)
  await page.screenshot({ path: fileURLToPath(new URL('grammar-word-classes-cards.png', screenshots)) })
  const search = page.getByRole('searchbox', { name: 'Tìm chủ điểm trong nhóm' })
  await search.fill('danh tu')
  assert.ok(await page.locator('.grammar-topic-card').count() > 0)
  assert.ok(await page.locator('.grammar-topic-card').count() < 11)
  assert.equal(await page.locator('a[href="/grammar/topic/T01"]').count(), 0)
  await search.fill('missing-topic-123')
  await page.getByText('Không có chủ điểm khớp với tìm kiếm.').waitFor()
  await page.getByRole('link', { name: 'Về Grammar' }).click()
  if (upgraded) {
    await page.getByRole('link', { name: /Lộ trình theo bài tiên quyết/ }).click()
    await page.locator('.kb-path .kb-id').first().waitFor()
    const path = page.locator('.kb-path .kb-id')
    const ids = await path.allTextContents()
    assert.ok(ids.includes('B01') && ids.includes('T13'))
    await page.locator('.kb-path a[href="/grammar/topic/B01"]').click()
    await page.getByRole('heading', { name: 'Subject', level: 1 }).waitFor()
    const breadcrumb = page.getByRole('navigation', { name: 'Đường dẫn Grammar' })
    await breadcrumb.getByRole('link', { name: 'Nền tảng câu và động từ' }).waitFor()
    await page.getByRole('link', { name: /^Tiếp:/ }).waitFor()
    const prerequisites = await page.locator('#prerequisites a').evaluateAll(links => links.map(link => link.getAttribute('href').split('/').at(-1)))
    assert.ok(prerequisites.length > 0 && prerequisites.every(id => ids.indexOf(id) >= 0 && ids.indexOf(id) < ids.indexOf('B01')))
    await page.getByRole('button', { name: 'Mở lý thuyết' }).waitFor()
    assert.equal(await page.locator('#theory, #examples, #practice').count(), 0)
    await page.getByRole('button', { name: 'Mở lý thuyết' }).click()
    assert.equal(await page.getByRole('link', { name: /^Tiếp:/ }).count(), 0)
    assert.equal(await page.locator('.guided-sources').count(), 0)
    await page.locator('#theory').getByText(/Định nghĩa và vai trò/).waitFor()
    await page.getByRole('button', { name: 'Tiếp tục' }).click()
    await page.locator('#formulas').getByText('S + V', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Tiếp tục' }).click()
    await page.locator('#examples').getByText('Lan làm việc ở đây.').waitFor()
    await page.locator('#examples').getByText('Lan là chủ ngữ, works là động từ hữu hạn.').waitFor()
    assert.equal(await page.locator('#examples .example-block').count(), 1)
    await page.screenshot({ path: fileURLToPath(new URL('grammar-guided-example.png', screenshots)) })
    for (let index = 0; index < 10; index++) await page.getByRole('button', { name: 'Tiếp tục' }).click()
    const exercise = page.getByRole('form', { name: 'Câu 1', exact: true })
    assert.equal(await page.locator('#practice form').count(), 1)
    assert.equal(await page.getByRole('button', { name: 'Tiếp tục' }).count(), 0)
    await exercise.getByRole('textbox').fill('The students in my class')
    await exercise.getByRole('button', { name: 'Kiểm tra' }).click()
    await exercise.getByText('Khớp đáp án mẫu', { exact: true }).waitFor()
    await exercise.getByText(/Cụm danh từ gồm students/).waitFor()
    await page.getByRole('button', { name: 'Tiếp tục' }).click()
    await page.getByRole('form', { name: 'Câu 2', exact: true }).waitFor()
    await page.screenshot({ path: fileURLToPath(new URL('knowledge-v04-subject.png', screenshots)) })
    await breadcrumb.getByRole('link', { name: 'Grammar', exact: true }).click()
  }
  await page.locator('a[href="/grammar/category/tenses"]').click()
  await page.getByRole('heading', { name: 'Các thì', exact: true }).waitFor()
  assert.equal(await page.locator('a[href="/grammar/topic/W01"]').count(), 0)
  if (upgraded) await page.getByText('CEFR A1', { exact: true }).first().waitFor()
  await page.screenshot({ path: fileURLToPath(new URL('grammar-category-tenses.png', screenshots)) })
  await page.locator('a[href="/grammar/topic/T01"]').click()
  await page.getByRole('heading', { name: 'Present Simple', level: 1 }).waitFor()
  await page.locator('.guided-sources summary').click()
  const topicText = await page.locator('body').innerText()
  for (const text of ['Hiện tại đơn', 'Cần kiểm duyệt', 'V01', 'IELTS Fighter']) assert.ok(topicText.includes(text), `Topic is missing ${text}`)
  await page.getByRole('button', { name: 'Mở lý thuyết' }).click()
  for (let index = 0; index < (upgraded ? 12 : 3); index++) await page.getByRole('button', { name: 'Tiếp tục' }).click()
  const tense = page.getByRole('form', { name: 'Câu 1', exact: true })
  await tense.getByRole('textbox').fill('present simple')
  await tense.getByRole('button', { name: 'Kiểm tra' }).click()
  await tense.getByText('Khớp đáp án mẫu').waitFor()
  await page.screenshot({ path: fileURLToPath(new URL('knowledge-topic.png', screenshots)), fullPage: true })
  await page.goto(`${base}/grammar/topic/K21`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Second', level: 1 }).waitFor()
  await page.waitForURL(/\/grammar\/topic\/S02\.03$/)
  await page.goto(`${base}/grammar/topic/S07`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Reported Speech', level: 1 }).waitFor()
  assert.equal(await page.locator('#children .kb-row').count(), 11)
  await page.goto(`${base}/tips`, { waitUntil: 'domcontentloaded' })
  await page.locator('.kb-group').first().waitFor()
  assert.equal(await page.locator('.kb-group').count(), 3)
  if (v05) {
    for (let index = 1; index <= 10; index++) {
      const id = `E${String(index).padStart(2, '0')}`
      await page.locator(`a[href="/tips/topic/${id}"]`).click()
      const theory = page.locator('#theory p').first()
      await theory.waitFor()
      assert.ok((await theory.innerText()).length > 35)
      assert.equal(await page.getByRole('heading', { name: 'Cần bổ sung' }).count(), 0)
      if (index === 1) await page.screenshot({ path: fileURLToPath(new URL('knowledge-v05-e01.png', screenshots)) })
      await page.getByRole('link', { name: 'Back to Tips & Tricks' }).click()
    }
    await page.goto(`${base}/grammar/category/word_classes`, { waitUntil: 'domcontentloaded' })
    const interjection = page.locator('a[href="/grammar/topic/W10"]')
    await interjection.getByText('CEFR A1').waitFor()
    await interjection.getByText(/Cần đào sâu/).waitFor()
    assert.doesNotMatch(await interjection.innerText(), /Cần bổ sung|0 công thức/)
    await interjection.click()
    await page.getByRole('heading', { name: 'Interjection', level: 1 }).waitFor()
    assert.equal(await page.getByRole('heading', { name: 'Cần bổ sung' }).count(), 0)
    await page.goto(`${base}/grammar/topic/K06`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Mở lý thuyết' }).click()
    await page.getByRole('button', { name: 'Tiếp tục' }).click()
    await page.getByRole('heading', { name: 'Quy tắc và mẫu vị trí' }).waitFor()
    await page.screenshot({ path: fileURLToPath(new URL('knowledge-v05-k06.png', screenshots)) })
  } else {
    await page.locator('.kb-row', { hasText: 'E01' }).click()
    await page.getByText('Chưa có nội dung lý thuyết cho mục này.').waitFor()
    await page.getByRole('heading', { name: 'Cần bổ sung' }).waitFor()
  }
  await page.goto(`${base}/grammar/G99-MISSING`, { waitUntil: 'domcontentloaded' })
  await page.getByText('Không tìm thấy bài học.').waitFor()
  await page.route('**/api/demo', route => route.abort())
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.getByText('Could not reach the local service.').waitFor()
  await page.unroute('**/api/demo')
  await page.getByRole('button', { name: 'Retry' }).click()
  await page.getByText('Local service ready').waitFor()
  await page.goto(`${base}/storage-backup`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Create manual backup' }).click()
  await page.getByText('Manual backup created and validated.').waitFor()
  await page.locator('.backup-row strong', { hasText: 'manual' }).first().waitFor()
  await page.route('**/api/admin/backups', route => route.abort())
  await page.goto(`${base}/storage-backup`, { waitUntil: 'domcontentloaded' })
  await page.getByText('Storage status is unavailable.').waitFor()
  await page.unroute('**/api/admin/backups')
  await page.getByRole('button', { name: 'Retry' }).click()
  await page.getByRole('button', { name: 'Create manual backup' }).waitFor()
  await page.setViewportSize({ width: 500, height: 844 })
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.getByText('Demo Content').first().waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'Home overflows narrow viewport')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Grammar' }).click()
  await page.getByText('Grammar, made clearer.').waitFor()
  assert.equal(await page.locator('.sidebar-open').count(), 0)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'Grammar overflows narrow viewport')
  for (const route of ['/grammar/G05-BE', '/grammar', '/grammar/topic/T01', '/vocabulary', '/account', '/storage-backup']) {
    await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' })
    await page.locator('.topbar .service-pill.connected').waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `${route} overflows narrow viewport`)
    if (route === '/grammar/G05-BE') await page.screenshot({ path: fileURLToPath(new URL('grammar-lesson-narrow.png', screenshots)) })
    if (route === '/storage-backup') await page.screenshot({ path: fileURLToPath(new URL('storage-narrow.png', screenshots)) })
  }
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.getByText('Demo Content').first().waitFor()
  await page.screenshot({ path: fileURLToPath(new URL('home-narrow.png', screenshots)) })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  assert.equal(await page.locator('html.dark').count(), 1)
  await page.waitForTimeout(350)
  await page.screenshot({ path: fileURLToPath(new URL('home-dark.png', screenshots)) })
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement?.matches('a,button')), true)
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${base}/grammar`, { waitUntil: 'domcontentloaded' })
  const card = page.locator('a[href="/grammar/category/tenses"]')
  await card.waitFor()
  assert.equal(await page.locator('html.dark').count(), 1)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true)
  await page.screenshot({ path: fileURLToPath(new URL('grammar-overview-dark-narrow.png', screenshots)) })
  await card.click()
  await page.getByRole('searchbox', { name: 'Tìm chủ điểm trong nhóm' }).waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Switch to light mode' }).click()

  await page.goto(`${base}/account`, { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Username').fill('smoke_learner')
  await page.getByLabel('Initial password').fill(process.env.EW_SMOKE_LEARNER_PASSWORD)
  await page.getByRole('button', { name: 'Create Learner' }).click()
  await page.getByText('Learner smoke_learner created.').waitFor()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByText('Good to see you.').waitFor()
  await page.getByLabel('Username').fill('smoke_learner')
  await page.getByLabel('Password').fill(process.env.EW_SMOKE_LEARNER_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Local service ready').waitFor()
  await page.goto(`${base}/account`, { waitUntil: 'domcontentloaded' })
  assert.equal(await page.getByRole('button', { name: 'Create Learner' }).count(), 0)
  await page.goto(`${base}/storage-backup`, { waitUntil: 'domcontentloaded' })
  await page.getByText('Admin access required.').waitFor()
  await page.goto(`${base}/grammar`, { waitUntil: 'domcontentloaded' })
  await page.getByText('Kho kiến thức đang chờ kiểm duyệt.').waitFor()
  await page.locator('.library-row').nth(3).waitFor()
  assert.equal(await page.locator('.library-row').count(), 4)
  assert.equal(await page.locator('.kb-row').count(), 0)
  await page.getByRole('link', { name: 'Account', exact: true }).first().click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByText('Good to see you.').waitFor()
  console.log(`PASS: interactive login, ${routes.length} routes, knowledge ${v05 ? 'V0.5, E01–E10, W10, K06 rules and CEFR' : upgraded ? 'V0.4 upgrade, prerequisite order, Vietnamese explanations' : 'V0.2 baseline'}, practice, alias, learner review gate and logout`)
  console.log(`Screenshots: ${fileURLToPath(screenshots)}`)
} finally {
  if (browser) {
    try {
      const session = await browser.newBrowserCDPSession()
      await session.send('Browser.close')
    } catch { /* Edge may already be closing. */ }
    await browser.close().catch(() => {})
  }
  edgeProcess.kill()
}
