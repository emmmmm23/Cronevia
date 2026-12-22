/**
 * Supabase Client Configuration
 * 
 * This is the single source of truth for Supabase connection.
 * All components should import this client, not create their own.
 * 
 * SECURITY:
 * - Uses VITE_SUPABASE_ANON_KEY (safe for frontend)
 * - Protected by Row Level Security (RLS) policies
 * - Never use service_role key in frontend code
 */

import '@/services/recovery-boot'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
export function clearBrowserSession(){
  for (const store of ['localStorage', 'sessionStorage'] as const) {
    try {
      for (const suffix of ['', '-code-verifier', '-user']) {
        window[store].removeItem(authStorageKey + suffix)
      }
    } catch { /* Private browsing can deny storage. */ }
  }
}

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. ' +
    'Please check your .env file and ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.'
  )
}
if (supabaseAnonKey.startsWith('sb_secret_')) throw new Error('A server-only credential cannot be used by the browser.')
try {
  const payload = JSON.parse(atob((supabaseAnonKey.split('.')[1] || '').replace(/-/g,'+').replace(/_/g,'/')))
  if (payload.role === 'service_role') throw new Error('A server-only credential cannot be used by the browser.')
} catch (error) {
  if (error instanceof Error && error.message.includes('server-only')) throw error
}

export const authStorageKey='sb-'+new URL(supabaseUrl).hostname.split('.')[0]+'-auth-token'
// Discard legacy credentials before the SDK can read them, even on public routes.
clearBrowserSession()

/** Keep recovery credentials separate from the ordinary in-memory session. */
export function createRecoveryClient() {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { storageKey: 'cronevia-password-recovery', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
/**
 * Supabase client instance
 * 
 * Features:
 * - Authentication (sign up, sign in, sign out, session management)
 * - Database queries (protected by RLS)
 * - Storage operations (protected by storage policies)
 * - Real-time subscriptions (optional)
 */
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storageKey: authStorageKey,
    // Use the SDK's in-memory store. Never broadcast session payloads to other tabs.
    persistSession: false,
    autoRefreshToken: true,
    
    // A link must never choose which account is signed in: signup uses emailed codes and
    // recovery-boot handles resets. Only the dev server accepts the e2e fixture marker.
    detectSessionInUrl: import.meta.env.DEV ? (_url, params) => params.type === 'e2e-fixture' : false,
  },
})

/** Verify a password in an isolated, non-persistent session without downgrading MFA. */
export async function verifyCurrentPassword(password: string) {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user?.email || !password) throw new Error('Enter your current password to continue.')
  const verifier = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'cronevia-password-verification' },
  })
  try {
    const result = await verifier.auth.signInWithPassword({ email: user.email, password })
    if (result.error || result.data.user?.id !== user.id) throw new Error('Your current password could not be verified.')
  } finally { await verifier.auth.signOut({ scope: 'local' }) }
}

/**
 * Helper function to get the current user
 * Returns null if not authenticated
 */
export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) {
    console.error('Error fetching current user:', error)
    return null
  }
  return user
}

/**
 * Helper function to get the current session
 * Returns null if no active session
 */
export async function getCurrentSession() {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) {
    console.error('Error fetching session:', error)
    return null
  }
  return session
}

/**
 * Helper to check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await getCurrentSession()
  return session !== null
}

/**
 * Type exports for convenience
 */
export type { User, Session, AuthError } from '@supabase/supabase-js'
