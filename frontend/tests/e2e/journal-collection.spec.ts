import { test, expect, type Page } from '@playwright/test'
import { loadEnv } from 'vite'
import { fixture, owner } from './planner-fixture'

const journal = '22222222-2222-4222-8222-222222222222'
const host = new URL(loadEnv('development', process.cwd(), 'VITE_').VITE_SUPABASE_URL).hostname
async function collection(page: Page, role: 'owner' | 'editor' | 'viewer' = 'owner', count = 101) {
  await fixture(page)
  let allowed = true, mediaRequests = 0
  const batches: number[] = []
  const rows = Array.from({ length: count }, (_, i) => ({
    id: '33333333-3333-4333-8333-' + String(i).padStart(12,'0'), journal_id: journal, version: 1,
    title: i === 100 ? 'An island morning' : 'Page ' + (i + 1),
    content: i === 100 ? 'Fresh bread and coffee before a boat ride.' : 'Today the city felt a little quieter.',
    entry_date: i === 100 ? '2026-09-30' : '2026-10-02', updated_at: '2026-11-12T12:00:00Z',
    mood_name: i === 100 ? 'Warm smile' : 'Happy', mood_emoji: i === 100 ? '🙂' : '??',
    location_name: i === 100 ? 'Café del Mar' : 'Manila', tags: i === 100 ? ['Slow travel'] : ['weekend'],
    is_archived: false, status: 'published', visibility: 'friends',
    scrapbook_layout: { pages: [{ elements: [
      {type:'sticker',assetId:'https://private.invalid/sticker.svg'},
      {type:'photo',assetId:'photo-id'},
      {type:'sticker',assetId:'builtin-stamp-travel-01.svg',variant:'builtin-jeepney-01.svg'},
    ] }] },
  }))
  await page.route('https://'+host+'/rest/v1/**', async route => {
    const req = route.request(), url = new URL(req.url()), name = url.pathname.split('/').pop()
    const reply = (data: unknown) => route.fulfill({ json: data })
    if (name === 'list_my_journals') return reply(allowed ? [{id:journal,title:'Field notes',owner_id:owner,role,shared:true}] : [])
    if (name === 'journal_role') return reply(allowed ? role : null)
    if (name === 'journal_entry_access') return reply({journal_id:journal,role,version:1})
    if (name === 'save_journal_entry') {
      const body = req.postDataJSON(), row = rows.find(r => r.id === body.target_entry)!
      Object.assign(row, body.details)
      return reply(row)
    }
    if (name === 'media') mediaRequests++
    if (name !== 'journal_entries') return route.fallback()
    const params = url.searchParams
    expect(params.get('journal_id')).toBe('eq.'+journal)
    expect(params.get('deleted_at')).toBe('is.null')
    const offset = Number(params.get('offset') || 0), limit = Number(params.get('limit') || 20)
    batches.push(offset)
    const results = rows.filter(r => r.is_archived === (params.get('is_archived') === 'eq.true'))
    return reply(results.slice(offset, offset + limit))
  })
  return { batches, revoke() { allowed = false }, get mediaRequests() { return mediaRequests } }
}

test('journal index filters across batches, uses local artwork and restores once', async ({ page }) => {
  const f = await collection(page)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/journal')
  await expect(page.getByText('101 entries')).toBeVisible()
  await page.screenshot({path:'test-results/evidence/journal-index.png'})
  expect(f.batches).toEqual([0,100])
  expect(f.mediaRequests).toBe(0)
  await expect(page.locator('article')).toHaveCount(12)
  await expect(page.locator('article img').first()).toHaveAttribute('src','/stickers-builtin/jeepney-01.svg')
  await expect(page.locator('article').first()).not.toContainText('??')
  await page.getByRole('button',{name:/Show more entries/}).click()
  await expect(page.locator('article')).toHaveCount(24)
  await page.getByLabel('Sort entries').selectOption('oldest')
  await expect(page.locator('article h2').first()).toHaveText('An island morning')
  await page.getByLabel('Search journal entries').fill('cafe coffee')
  await expect(page.locator('article')).toHaveCount(1)
  await page.getByRole('button',{name:'#Slow travel'}).click()
  await expect(page.getByLabel('Search journal entries')).toHaveValue('#Slow travel')
  await page.getByLabel('Filter by mood').selectOption('warm smile')
  await page.getByLabel('Filter by month').selectOption('2026-10')
  await expect(page.getByText('No entries match these filters')).toBeVisible()
  await page.getByRole('button',{name:'Clear filters'}).click()
  await page.getByLabel('Filter by mood').selectOption('warm smile')
  await expect(page.locator('article')).toHaveCount(1)
  await page.locator('article').getByRole('button',{name:'Archive'}).click()
  await page.getByRole('button',{name:'Archive Entry'}).click()
  await expect(page.getByText('100 entries')).toBeVisible()
  await page.getByRole('button',{name:'Archive',exact:true}).first().click()
  await page.getByRole('button',{name:'Restore'}).click()
  await expect(page.getByText('Your archive is empty')).toBeVisible()
  await page.getByRole('button',{name:'Entries',exact:true}).click()
  await expect(page.getByText('101 entries')).toBeVisible()
  for (const width of [320,390,768,960,1440]) {
    await page.setViewportSize({width,height:830})
    await expect(page.locator('article').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  expect(errors).toEqual([])
})

test('shared journal empty state respects role and keeps the selected journal on creation', async ({page}) => {
  await collection(page,'viewer',0)
  await page.goto('/journal?journal='+journal)
  await expect(page.getByText('No shared entries yet')).toBeVisible()
  await expect(page.getByRole('link',{name:/Write/})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Archive'})).toHaveCount(0)
  await collection(page,'editor',0)
  await page.reload()
  await expect(page.getByRole('link',{name:'Write Your First Entry'})).toHaveAttribute('href','/journal/new?journal='+journal)
})

test('access removal clears the visible collection',async ({page}) => {
  const f = await collection(page,'viewer',1)
  await page.goto('/journal?journal='+journal)
  await expect(page.locator('article')).toHaveCount(1)
  f.revoke()
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByText(/your access has ended/)).toBeVisible()
  await expect(page.locator('article')).toHaveCount(0)
})
