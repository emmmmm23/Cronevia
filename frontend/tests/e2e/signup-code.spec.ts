import {expect, test, type Page} from '@playwright/test'
import {fixture, legacyAuthKey} from './planner-fixture'

const password = 'Morning-Train-729!'
const validCode = '037492'

async function openRegistration(page: Page, redirect = '') {
  const {user, session} = await fixture(page, false)
  const confirmed = {...user, email_confirmed_at: new Date().toISOString()}
  await page.route('**/auth/v1/settings*', route => route.fulfill({json: {mailer_autoconfirm: false}}))
  await page.route('**/auth/v1/user', route => {
    if (route.request().method() === 'PUT') requests.password.push(route.request().postDataJSON().password)
    return route.fulfill({json: confirmed})
  })
  const requests = {password: [] as string[], signup: [] as unknown[], verify: [] as unknown[], resend: [] as unknown[]}
  await page.route('**/auth/v1/signup*', route => {
    requests.signup.push(route.request().postDataJSON())
    return route.fulfill({json: {...user, email_confirmed_at: null}})
  })
  await page.route('**/auth/v1/verify*', route => {
    const body = route.request().postDataJSON()
    requests.verify.push(body)
    if (body.token !== validCode) {
      return route.fulfill({status: 403, json: {code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid'}})
    }
    return route.fulfill({json: {...session, user: confirmed}})
  })
  await page.route('**/auth/v1/resend*', route => {
    requests.resend.push(route.request().postDataJSON())
    return route.fulfill({json: {}})
  })
  await page.goto('/register' + redirect)
  await page.getByLabel('Full Name', {exact: true}).fill('River Santos')
  await page.getByLabel('Email Address', {exact: true}).fill(user.email)
  await page.getByLabel('Password', {exact: true}).fill(password)
  await page.getByLabel('Confirm Password', {exact: true}).fill(password)
  return {requests, session, email: user.email}
}

async function requestCode(page: Page) {
  await page.getByRole('button', {name: 'Create Account', exact: true}).click()
  const code = page.getByLabel('Verification code', {exact: true})
  await expect(code).toBeVisible()
  await expect(page).toHaveURL(/\/register(?:\?|$)/)
  return code
}

async function checkPrivacy(page: Page, ...secrets: string[]) {
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, location.href]))
  for (const value of [legacyAuthKey, 'refresh_token', password, ...secrets]) {
    expect(stored).not.toContain(value)
  }
}

test('signup stops before submitting credentials when email confirmation is disabled', async ({page}) => {
  const {requests} = await openRegistration(page)
  await page.route('**/auth/v1/settings*', route => route.fulfill({json: {mailer_autoconfirm: true}}))
  await page.getByRole('button', {name: 'Create Account', exact: true}).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(requests.signup).toHaveLength(0)
  await expect(page.getByLabel('Verification code')).toBeHidden()
})

test('signup waits for the emailed code before continuing to a protected destination', async ({page}) => {
  const {requests, email, session} = await openRegistration(page, '?redirect=/settings')
  const code = await requestCode(page)
  expect(requests.signup).toEqual([expect.objectContaining({email, password, data: {full_name: 'River Santos'}})])
  await expect(page.getByText(email, {exact: false}).first()).toBeVisible()
  await code.fill(validCode)
  await checkPrivacy(page, validCode)
  await page.getByRole('button', {name: 'Verify email'}).click()
  await expect(page).toHaveURL(/\/settings$/)
  await expect(page.getByRole('button', {name: 'Sign out everywhere'})).toBeVisible()
  expect(requests.verify).toEqual([expect.objectContaining({email, token: validCode, type: 'signup'})])
  await checkPrivacy(page, validCode, session.access_token)
  expect(requests.password).toEqual([password])
})

test('a password that cannot replace an earlier signup never opens the account', async ({page}) => {
  await openRegistration(page)
  await page.route('**/auth/v1/user', route => route.request().method() === 'PUT'
    ? route.fulfill({status: 400, json: {code: 400, error_code: 'current_password_mismatch', msg: 'private'}})
    : route.fallback())
  const code = await requestCode(page)
  await code.fill(validCode)
  await page.getByRole('button', {name: 'Verify email'}).click()
  await expect(page).toHaveURL(/\/login\?.*notice=password_reset/)
  await expect(page.getByText('your password was not saved')).toBeVisible()
  await checkPrivacy(page, validCode)
})

test('a matching password from the same person continues normally', async ({page}) => {
  await openRegistration(page)
  await page.route('**/auth/v1/user', route => route.request().method() === 'PUT'
    ? route.fulfill({status: 422, json: {code: 422, error_code: 'same_password', msg: 'private'}})
    : route.fallback())
  const code = await requestCode(page)
  await code.fill(validCode)
  await page.getByRole('button', {name: 'Verify email'}).click()
  await expect(page).toHaveURL(/\/home$/)
})

test('a failed account check after a valid code asks for sign-in instead of a new code', async ({page}) => {
  await openRegistration(page)
  await page.route('**/auth/v1/user', route => route.request().method() === 'GET'
    ? route.fulfill({status: 503, json: {message: 'private'}}) : route.fallback())
  const code = await requestCode(page)
  await code.fill(validCode)
  await page.getByRole('button', {name: 'Verify email'}).click()
  await expect(page.getByText('Your email is confirmed. Sign in to continue.')).toBeVisible()
})

test('links carrying tokens or expiry errors never sign anyone in or stay in history', async ({page}) => {
  const {session} = await fixture(page, false)
  for (const hash of ['access_token=' + session.access_token + '&refresh_token=x&expires_in=3600&token_type=bearer&type=signup',
    'error=access_denied&error_code=otp_expired&error_description=expired']) {
    await page.goto('about:blank')
    await page.goto('/home#' + hash)
    await expect(page).toHaveURL(/\/login\?redirect=(\/|%2F)home&notice=email_link$/)
    await expect(page.getByText('Email links don’t sign you in')).toBeVisible()
    await page.goBack()
    expect(page.url()).toBe('about:blank')
  }
})

test('an invalid code allows retry and resend after the cooldown without creating another account', async ({page}) => {
  await page.clock.install()
  const {requests, email} = await openRegistration(page, '?redirect=//untrusted.example')
  const code = await requestCode(page)
  const verify = page.getByRole('button', {name: 'Verify email'})
  const resend = page.getByRole('button', {name: /Resend code/i})
  await expect(resend).toBeDisabled()
  await code.fill('984175')
  await verify.click()
  await expect(page.getByRole('alert')).toContainText(/code|expired|invalid/i)
  await expect(code).toBeEditable()
  await checkPrivacy(page, '984175')
  await page.clock.runFor(55_000)
  await expect(resend).toBeDisabled()
  await page.clock.runFor(6_000)
  await expect(resend).toBeEnabled()
  await resend.click()
  await expect.poll(() => requests.resend).toEqual([expect.objectContaining({email, type: 'signup'})])
  await expect(resend).toBeDisabled()
  await code.fill(validCode)
  await verify.click()
  await expect(page).toHaveURL(/\/home$/)
  expect(requests.verify).toHaveLength(2)
  expect(requests.signup).toHaveLength(1)
})

test('password mismatch prevents signup and changing the recipient clears both password fields', async ({page}) => {
  const {requests} = await openRegistration(page)
  const confirmation = page.getByLabel('Confirm Password', {exact: true})
  await confirmation.fill(password + 'x')
  await page.getByRole('button', {name: 'Create Account', exact: true}).click()
  await expect(page.getByRole('alert')).toContainText(/match/i)
  expect(requests.signup).toHaveLength(0)
  await confirmation.fill(password)
  const code = await requestCode(page)
  await code.fill('123')
  await page.getByRole('button', {name: 'Change email'}).click()
  await expect(page.getByLabel('Email Address', {exact: true})).toBeEditable()
  await expect(page.getByLabel('Password', {exact: true})).toHaveValue('')
  await expect(confirmation).toHaveValue('')
  await expect(code).toBeHidden()
  expect(requests.verify).toHaveLength(0)
})

test('an unconfirmed sign-in can request a fresh code without registering again', async ({page}) => {
  const {email, requests} = await openRegistration(page)
  await page.route('**/auth/v1/token*', route => route.fulfill({
    status: 400, json: {code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed'}
  }))
  await page.goto('/login?redirect=/settings')
  await page.getByLabel('Email Address', {exact: true}).fill(email)
  await page.getByLabel('Password', {exact: true}).fill(password)
  await page.getByRole('button', {name: 'Sign In', exact: true}).click()
  await page.getByRole('button', {name: /Resend code/i}).click()
  await expect(page.getByText('Check your inbox for the latest code.')).toBeVisible()
  expect(requests.resend).toHaveLength(1)
  expect(requests.signup).toHaveLength(0)
  await page.getByLabel('Verification code', {exact: true}).fill(validCode)
  await page.getByRole('button', {name: 'Verify email'}).click()
  await expect(page).toHaveURL(/\/settings$/)
})

test('signup does not send credentials when confirmation settings are unreachable', async ({page}) => {
  const {requests} = await openRegistration(page)
  await page.route('**/auth/v1/settings*', route => route.abort())
  await page.getByRole('button', {name: 'Create Account', exact: true}).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(requests.signup).toHaveLength(0)
  await checkPrivacy(page)
})

test('an unexpected automatic signup session is discarded before opening the journal', async ({page}) => {
  const {session} = await openRegistration(page)
  let discarded = false
  await page.route('**/auth/v1/signup*', route => route.fulfill({json: session}))
  await page.route('**/auth/v1/logout*', route => {
    discarded = true
    return route.fulfill({status: 204})
  })
  await page.getByRole('button', {name: 'Create Account', exact: true}).click()
  await expect(page.getByRole('alert')).toContainText('Email verification is unavailable')
  expect(discarded).toBe(true)
  await expect(page).toHaveURL('/register')
  await checkPrivacy(page, session.access_token)
})
