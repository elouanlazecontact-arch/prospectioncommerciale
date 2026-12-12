/* Envoi d'une demande du formulaire vers le CRM LazeOne (table crm_leads, dépôt seulement). */
const URL_ = process.env.NEXT_PUBLIC_LEADS_URL || 'https://vrwvjevltocrxzdcubwf.supabase.co/rest/v1/crm_leads';
const KEY = process.env.NEXT_PUBLIC_LEADS_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZyd3ZqZXZsdG9jcnh6ZGN1YndmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxMzI4MjQsImV4cCI6MjEwNzcwODgyNH0.nl5WMI-RxF6MRQUBKWejGd9icFB0y04CfVublaiIaAQ';
export async function submitLead(v: Record<string, string>) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({
      nom: (v.nom || '').trim().slice(0, 120), entreprise: (v.entreprise || '').trim().slice(0, 160),
      email: (v.email || '').trim().slice(0, 200), tel: (v.tel || '').trim().slice(0, 40), outil: v.outil || '',
      message: (v.message || '').trim().slice(0, 3000), consent: true, source: 'site',
    }),
  });
  if (!r.ok) throw new Error(String(r.status));
}
