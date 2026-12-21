import {expect, test, type Page} from '@playwright/test'
import {loadEnv} from 'vite'
import {fixture} from './planner-fixture'

const host = new URL(loadEnv('development', process.cwd(), 'VITE_').VITE_SUPABASE_URL).hostname
const legacy = 'sb-' + host.split('.')[0] + '-auth-token'

async function signIn(page: Page) {
  await page.goto('/login?redirect=/settings')
  await page.locator('#email').fill('planner@example.test')
  await page.locator('#password').fill('fixture-password')
  await page.getByRole('button', {name:'Sign In', exact:true}).click()
  await expect(page.getByRole('button', {name:'Sign out everywhere'})).toBeVisible()
}

test('purges legacy sessions and keeps a password login out of web storage', async ({page}) => {
  const {session} = await fixture(page, false)
  await page.addInitScript(({legacy,session}) => {
    for (const storage of [localStorage, sessionStorage]) {
      for (const suffix of ['', '-code-verifier', '-user']) storage.setItem(legacy+suffix, JSON.stringify(session))
    }
  }, {legacy, session})
  await signIn(page)
  const stored = await page.evaluate(() => JSON.stringify([localStorage,sessionStorage]))
  expect(stored).not.toContain(legacy)
  expect(stored).not.toContain(session.access_token)
  expect(stored).not.toContain('refresh_token')
  await page.reload()
  await expect(page).toHaveURL(/\/login/)
})

test('global logout also clears other open tabs without sharing credentials', async ({page, context}) => {
  const second = await context.newPage()
  for (const tab of [page, second]) {
    await fixture(tab, false)
    await signIn(tab)
  }
  let scope = ''
  await page.route('**/auth/v1/logout?**', route => {
    scope = new URL(route.request().url()).searchParams.get('scope') || ''
    return route.fulfill({status:204})
  })
  await page.getByRole('button', {name:'Sign out everywhere'}).click()
  for (const tab of [page, second]) await expect(tab).toHaveURL(/\/login/)
  expect(scope).toBe('global')
})

test('failed revocation discards the current session and warns the user', async ({page}) => {
  await fixture(page, false)
  await signIn(page)
  await page.route('**/auth/v1/logout?**', route => route.fulfill({status:400,json:{message:'failed'}}))
  await page.getByRole('button', {name:'Sign out everywhere'}).click()
  await expect(page.getByText(/Other devices could not be signed out/)).toBeVisible()
})
