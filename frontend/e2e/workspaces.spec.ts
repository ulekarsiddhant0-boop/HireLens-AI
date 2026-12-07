import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

async function capture(page: Page, name: string) {
  if (process.env.HIRELENS_CAPTURE_SCREENSHOTS !== '1') return
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({
    path: `../docs/screenshots/${name}.png`,
    fullPage: true,
    animations: 'disabled',
  })
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((id) => localStorage.setItem('hirelens-visitor', id), randomUUID())
})

test('try the landing page example without sending the answer to the API', async ({ page }) => {
  const apiRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url())
  })
  await page.goto('/#demo')
  const demo = page.getByRole('region', { name: 'See the evidence in an answer.' })
  await expect(
    demo.getByRole('heading', { name: 'See the evidence in an answer.' }),
  ).toBeInViewport()
  await demo.getByLabel('Example interview question').selectOption('api')
  const answer = demo.getByLabel('Example answer')
  const evaluate = demo.getByRole('button', { name: 'Evaluate example' })
  await answer.fill('   ')
  await evaluate.click()
  await expect(demo.getByRole('alert')).toHaveText('Enter a sample answer before evaluating it.')
  await expect(answer).toBeFocused()
  await answer.fill('Use an idempotency key and a unique constraint.')
  await evaluate.click()
  await expect(demo.getByRole('status')).toContainText('2 of 3 concepts matched')
  await expect(demo.getByText('“idempotency key”')).toBeVisible()
  await expect(demo.getByText(/what the server returns/)).toBeVisible()
  expect(apiRequests).toEqual([])
})

test('practice, review evidence, generate a learning roadmap and record actionable feedback', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: /Your next opportunity/ })).toBeVisible()
  await capture(page, 'landing')
  await page.goto('/overview?scope=demo')
  await expect(page.getByText('Demonstration data', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible()
  await capture(page, 'candidate-overview')
  await page.goto('/practice')
  await page.getByLabel('Question count').selectOption('1')
  await page.getByRole('button', { name: 'Start interview' }).click()
  await page
    .getByLabel('Your answer')
    .fill(
      'An index enables faster reads by reducing scans. I would compare query plans and latency.',
    )
  await page.getByRole('button', { name: 'Evaluate answer' }).click()
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible()
  await page.getByLabel('Feedback rating').selectOption('5')
  await page.getByLabel('Was the feedback actionable?').selectOption('yes')
  await page.getByRole('button', { name: 'Save feedback' }).click()
  await expect(page.getByText('Feedback saved')).toBeVisible()
  await page.getByRole('link', { name: 'Review evaluations' }).click()
  await expect(page.getByRole('heading', { name: 'Answer evaluation' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Quoted evidence' })).toBeVisible()
  await page.locator('summary').filter({ hasText: 'Correctness' }).click()
  await capture(page, 'evaluation')
  await page.goto('/learning')
  await page.getByRole('button', { name: 'Generate roadmap' }).click()
  await expect(page.getByText(/^Practice /).first()).toBeVisible()
  await page.goto('/analytics')
  await expect(page.getByText(/interview completed|interviews completed/i).first()).toBeVisible()
  const events = await page.evaluate(async () => {
    const response = await fetch('/api/product/analytics', {
      headers: { 'X-HireLens-Visitor': localStorage.getItem('hirelens-visitor') ?? '' },
    })
    return response.json()
  })
  expect(JSON.stringify(events)).toContain('interview_completed')
})

test('use the mobile menu and persist the light theme', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/overview?scope=demo')
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  const menu = page.getByRole('dialog', { name: 'Workspace menu' })
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await menu.getByRole('link', { name: 'Practice Interview' }).click()
  await expect(page.getByRole('heading', { name: 'Practice interview' })).toBeVisible()
  await expect(page.getByLabel('Question count')).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByLabel('Question count')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await capture(page, 'mobile-practice')
})

test('switch workspaces and open Studio settings with the keyboard', async ({ page }) => {
  await page.goto('/overview')
  const switcher = page.getByRole('navigation', { name: 'Switch workspace' })
  await switcher.getByRole('link', { name: 'Product Intelligence Studio' }).click()
  await expect(page.getByRole('heading', { name: 'Prompt lab' })).toBeVisible()
  await page.keyboard.press('Control+k')
  const command = page.getByRole('combobox', { name: 'Search pages and actions' })
  await expect(command).toBeFocused()
  await command.fill('settings')
  await expect(page.getByRole('option', { name: 'Settings Workspace' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await command.press('Enter')
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(switcher.getByRole('link', { name: 'Product Intelligence Studio' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await expect(page.getByRole('main')).toBeFocused()
})

test('compare prompts, run the offline benchmark and export its measured output', async ({
  page,
}) => {
  await page.goto('/prompts')
  await page.getByLabel('Interview question').fill('Why would you use a database index?')
  await page
    .getByLabel('Candidate answer')
    .fill('It helps reads by reducing scans and takes storage.')
  await page.getByRole('button', { name: 'Run comparison' }).click()
  await expect(page.getByRole('heading', { name: 'Run results' })).toBeVisible()
  await capture(page, 'prompt-lab')
  await page.goto('/benchmarks')
  await page.getByRole('button', { name: 'Run benchmark' }).click()
  await expect(page.getByRole('heading', { name: 'Run results' })).toBeVisible()
  await capture(page, 'benchmark')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /JSON/i }).click()
  expect((await download).suggestedFilename()).toMatch(/\.json$/)
})

test('record a research finding, link it to an evidence-backed feature and export a report', async ({
  page,
}) => {
  await page.goto('/research')
  await page.getByLabel('Study title').fill('Evidence clarity usability study')
  await page
    .getByLabel('Study objective')
    .fill('Check whether readers can identify the evidence behind their feedback.')
  await page.getByRole('button', { name: 'Create study' }).click()
  await expect(page.getByText('Study created', { exact: true })).toBeVisible()
  await page.getByLabel('Insight title').fill('Readers need a direct source link')
  await page
    .getByLabel('Observation', { exact: true })
    .fill('Synthetic test observation about opening the answer from feedback.')
  await page.getByRole('button', { name: 'Save insight' }).click()
  await expect(page.getByText('Insight saved')).toBeVisible()
  await page.goto('/roadmap')
  await expect(page.getByRole('heading', { name: 'Product roadmap' })).toBeVisible()
  await page.getByRole('button', { name: 'New proposal' }).click()
  const title = 'Open the source answer from feedback'
  await page.getByLabel('Feature title').fill(title)
  await page
    .getByLabel('User problem', { exact: true })
    .fill('Readers lose the context of a short evidence quotation.')
  await page.getByLabel('Reach', { exact: true }).fill('100')
  await page.getByLabel('Impact', { exact: true }).fill('2')
  await page.getByLabel('Confidence', { exact: true }).fill('50')
  await page.getByLabel('Effort', { exact: true }).fill('2')
  await page
    .getByLabel('Evidence record')
    .selectOption({ label: 'Readers need a direct source link' })
  await page.getByRole('button', { name: 'Add evidence' }).click()
  await page.getByRole('button', { name: 'Create proposal' }).click()
  await expect(page.getByText('RICE 50', { exact: true })).toBeVisible()
  await page.locator('summary').filter({ hasText: title }).click()
  await expect(page.getByRole('link', { name: 'Research evidence' })).toBeVisible()
  await page.getByText('Product specification', { exact: true }).click()
  await page.getByText('Write specification', { exact: true }).click()
  await page
    .getByLabel('Acceptance criteria', { exact: true })
    .filter({ visible: true })
    .fill('Opening evidence navigates to the original evaluated answer.')
  await page.getByRole('button', { name: 'Save specification' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  const specification = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export specification' }).click()
  expect((await specification).suggestedFilename()).toMatch(/\.md$/)
  await capture(page, 'product-roadmap')
  await page.goto('/reports')
  await expect(page.getByText('Readers need a direct source link', { exact: true })).toBeVisible()
  const report = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export Markdown' }).click()
  expect((await report).suggestedFilename()).toMatch(/\.md$/)
})
