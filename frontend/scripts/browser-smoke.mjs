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
    ['/grammar/lesson', 'The present simple'],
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
  await page.goto(`${base}/grammar`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: /Building better sentences/ }).click()
  await page.getByRole('heading', { name: 'Building better sentences' }).waitFor()
  await page.route('**/api/demo', route => route.abort())
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.getByText('Could not reach the local service.').waitFor()
  await page.unroute('**/api/demo')
  await page.getByRole('button', { name: 'Retry' }).click()
  await page.getByText('Local service ready').waitFor()
  await page.goto(`${base}/storage-backup`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Create manual backup' }).click()
  await page.getByText('Manual backup created and validated.').waitFor()
  assert.match(await page.locator('body').innerText(), /manual/)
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
  for (const route of ['/vocabulary', '/account', '/storage-backup']) {
    await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' })
    await page.locator('.topbar .service-pill.connected').waitFor({ state: 'attached' })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `${route} overflows narrow viewport`)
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
  await page.getByRole('link', { name: 'Account', exact: true }).first().click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByText('Good to see you.').waitFor()
  console.log(`PASS: interactive login, reload, ${routes.length} routes, Admin provisioning, Learner view and logout`)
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
