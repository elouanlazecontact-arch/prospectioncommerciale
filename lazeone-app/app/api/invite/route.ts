import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/* Envoie l'e-mail d'invitation Supabase.
   Le droit d'inviter est déjà contrôlé par la base (fonction invite_member) :
   ici on vérifie seulement que l'appelant est connecté et vient bien de créer cette invitation. */
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return NextResponse.json({ sent: false, reason: 'not-configured' });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  let body: { company_id?: string; email?: string } = {};
  try { body = await req.json(); } catch { /* vide */ }
  const email = String(body.email || '').toLowerCase().trim(), cid = String(body.company_id || '');
  if (!token || !email || !cid) return NextResponse.json({ sent: false, reason: 'bad-request' }, { status: 400 });
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u, error: ue } = await admin.auth.getUser(token);
  if (ue || !u.user) return NextResponse.json({ sent: false, reason: 'unauthorized' }, { status: 401 });
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: inv } = await admin.from('invitations').select('id,accepted_at').eq('company_id', cid).ilike('email', email).eq('invited_by', u.user.id).gte('created_at', since).maybeSingle();
  if (!inv) return NextResponse.json({ sent: false, reason: 'no-invitation' }, { status: 403 });
  if (inv.accepted_at) return NextResponse.json({ sent: false, reason: 'already-member' });
  const origin = req.headers.get('origin') || process.env.NEXT_PUBLIC_SITE_URL || '';
  const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${origin}/connexion?mode=invitation` });
  if (error) return NextResponse.json({ sent: false, reason: error.message });
  return NextResponse.json({ sent: true });
}
