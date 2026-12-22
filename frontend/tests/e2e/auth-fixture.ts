import type {Page} from '@playwright/test'

// Each full navigation represents a new fixture sign-in. Tests of guest access,
// reload or logout behavior opt out and sign in through the real UI instead.
export async function mockSignIn(page:Page, session:{access_token:string;refresh_token:string}) {
  const fragment = new URLSearchParams({
    access_token:session.access_token, refresh_token:session.refresh_token,
    expires_in:'3600', token_type:'bearer', type:'e2e-fixture',
  }).toString()
  await page.addInitScript(hash => {
    if (window !== window.top || location.hash || location.pathname === '/reset-password' ||
        !['localhost','127.0.0.1'].includes(location.hostname)) return
    history.replaceState(history.state,'',location.pathname+location.search+'#'+hash)
  }, fragment)
}
