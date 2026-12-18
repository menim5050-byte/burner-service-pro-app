// Supabase client. Public values only: the publishable key is meant to be visible, every table is locked by RLS.
// When the values are missing the app runs in demo mode (as in uv-rz104).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readAuthHash } from './authHash';

const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
const KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? '';

/** Owner password reset (Meni 18.12): the e-mail link lands here with "type=recovery" in the hash.
 *  Read it before the client reads and removes the hash, so the app can ask for a new password. */
const startHash = readAuthHash(typeof window === 'undefined' ? '' : window.location.hash);
export const openedFromRecovery = startHash.recovery;
/** An expired or used e-mail link lands with an error in the hash instead. */
export const openedWithLinkError = startHash.linkError;

export const isDemoMode = !URL || !KEY;
export const supabase: SupabaseClient | null = isDemoMode ? null : createClient(URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  // Weak signal in a boiler room: a clear error after 15 s instead of an endless spinner.
  global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(15_000) }) },
});
