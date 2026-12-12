import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Email, adminClient, anonClient } from '@/lib/server';

/* Demande d'un code de connexion à 6 chiffres.
   1. L'adresse doit être sur la liste blanche (fondateur, personnel LazeOne, invitation en cours,
      ou membre actif d'une entreprise). Sinon : rien n'est envoyé.
   2. La réponse est toujours la même, pour ne pas révéler quelles adresses sont autorisées. */
const Body = z.object({ email: Email });
const SAME = { ok: true, message: 'Si cette adresse est autorisée, un code vient de lui être envoyé.' };

export async function POST(req: Request) {
  const admin = adminClient(), anon = anonClient();
  if (!admin || !anon) return NextResponse.json({ ok: false, message: 'Service non configuré.' }, { status: 503 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ ok: false, message: 'Adresse e-mail invalide.' }, { status: 400 });
  const email = parsed.data.email;

  const { data: allowed } = await admin.rpc('email_allowed', { p_email: email });
  const { data: prof } = await admin.from('profiles').select('id,is_super_admin').eq('email', email).maybeSingle();
  let active = Boolean(prof?.is_super_admin);
  if (prof && !active) {
    const { count } = await admin.from('memberships').select('user_id', { count: 'exact', head: true }).eq('user_id', prof.id).eq('status', 'active');
    active = (count || 0) > 0;
  }
  if (!allowed && !active) return NextResponse.json(SAME);

  if (!prof) { // première connexion d'une personne invitée : on crée son compte (sans mot de passe)
    const { error } = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (error && !/already/i.test(error.message)) return NextResponse.json(SAME);
  }
  const { error } = await anon.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error && /rate|too many|security purposes/i.test(error.message)) return NextResponse.json({ ok: false, message: 'Trop de demandes : patientez une minute avant de redemander un code.' }, { status: 429 });
  return NextResponse.json(SAME);
}
