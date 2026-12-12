import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

/* Outils réservés au serveur : la clé SUPABASE_SERVICE_ROLE_KEY ne quitte jamais le serveur. */
export const Email = z.string().trim().toLowerCase().email().max(254);
export const Uuid = z.string().uuid();

export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return null;
  return createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
}
export function anonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
