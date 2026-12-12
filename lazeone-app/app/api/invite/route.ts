import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Email, Uuid, adminClient } from '@/lib/server';

/* Envoie l'e-mail d'invitation. Le droit d'inviter est contrôlé par la base (fonction invite_member) :
   ici on vérifie que l'appelant est connecté et vient de créer cette invitation (moins de 10 minutes). */
const Body = z.object({ company_id: Uuid, email: Email });

export async function POST(req: Request) {
  const admin = adminClient();
  if (!admin) return NextResponse.json({ sent: false, reason: 'not-configured' });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!token || !parsed.success) return NextResponse.json({ sent: false, reason: 'bad-request' }, { status: 400 });
  const { company_id: cid, email } = parsed.data;
  const { data: u, error: ue } = await admin.auth.getUser(token);
  if (ue || !u.user) return NextResponse.json({ sent: false, reason: 'unauthorized' }, { status: 401 });
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: inv } = await admin.from('invitations').select('id,accepted_at').eq('company_id', cid).eq('email', email).eq('invited_by', u.user.id).gte('created_at', since).maybeSingle();
  if (!inv) return NextResponse.json({ sent: false, reason: 'no-invitation' }, { status: 403 });
  if (inv.accepted_at) return NextResponse.json({ sent: false, reason: 'already-member' });
  const origin = process.env.NEXT_PUBLIC_SITE_URL || req.headers.get('origin') || '';
  const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${origin}/connexion?email=${encodeURIComponent(email)}` });
  if (error) return NextResponse.json({ sent: false, reason: 'mail-failed' });
  return NextResponse.json({ sent: true });
}
