// Automatické maily k členskému (Supabase Edge Function, Deno). Volá ju pg_cron každé ráno (supabase/rodicia.sql).
//   den_splatnosti - dni_vopred (štandardne 10.) -> mail „clenske-pripomienka“ všetkým rodičom so zapnutými upozorneniami
//   den_splatnosti (štandardne 15.)               -> mail „clenske-splatnost“, len ak platba za mesiac ešte nie je potvrdená
// Šablóny sú tie isté HTML súbory ako v ukážke (web: /rodicia/maily/<druh>.html), premenné {{…}} sa doplnia tu.
// Každý mail sa zapíše do maily_log – pri opakovanom spustení v ten istý deň nepôjde druhýkrát.
// Tajomstvá (supabase secrets set …): RESEND_API_KEY, MAIL_FROM, SITE_URL (napr. https://okcastkovce.sk), CRON_SECRET.
// Odosielanie cez Resend (https://resend.com, overená doména klubu); iný poskytovateľ = zmeniť len funkciu send().
import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
const MES = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august', 'september', 'október', 'november', 'december'];
const DEN = ['v nedeľu', 'v pondelok', 'v utorok', 'v stredu', 'vo štvrtok', 'v piatok', 'v sobotu'];
const NAZVY: Record<string, string> = {
  'a-muzstvo': 'A-mužstvo', 'u19-starsi-dorast': 'U19 – starší dorast', 'u17-mladsi-dorast': 'U17 – mladší dorast',
  'u15-starsi-ziaci': 'U15 – starší žiaci', 'u15-starsi-ziaci-b': 'U15 B – starší žiaci', 'u13-mladsi-ziaci': 'U13 – mladší žiaci',
  'u13-mladsi-ziaci-b': 'U13 B – mladší žiaci', 'u11-pripravka': 'U11 – prípravka', 'u10-pripravka': 'U10 – prípravka',
  'u9-pripravka': 'U9 – prípravka', 'u7-pripravka': 'U7 – prípravka',
};
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ascii = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const fill = (tpl: string, v: Record<string, string>, raw = new Set(['erb', 'kanal', 'nastavenia'])) =>
  tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v ? (raw.has(k) ? v[k] : esc(v[k])) : m));

async function send(to: string, subject: string, html: string) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env('MAIL_FROM'), to: [to], subject, html, reply_to: 'okcastkovce@okcastkovce.sk' }),
  });
  if (!r.ok) throw new Error(`mail ${r.status}: ${await r.text()}`);
}

Deno.serve(async (req) => {
  if (!env('CRON_SECRET') || req.headers.get('Authorization') !== `Bearer ${env('CRON_SECRET')}`) return new Response('forbidden', { status: 403 });
  // dnešok v slovenskom čase (NOW=YYYY-MM-DD v tele požiadavky na skúšku)
  const body = await req.json().catch(() => ({}));
  const today = /^\d{4}-\d{2}-\d{2}$/.test(body.now ?? '') ? body.now : new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Bratislava' });
  const [y, m, d] = today.split('-').map(Number);
  const { data: nast } = await db.from('clenske_nastavenie').select('*').single();
  const den = nast?.den_splatnosti ?? 15, vopred = nast?.dni_vopred ?? 5;
  const druh = d === den - vopred ? 'pripomienka' : d === den ? 'splatnost' : null;
  if (!druh) return Response.json({ today, odoslane: 0, dovod: 'dnes sa nič neposiela' });

  const mesiac = `${y}-${String(m).padStart(2, '0')}-01`;
  const site = env('SITE_URL').replace(/\/$/, '');
  const res = await fetch(`${site}/rodicia/maily/clenske-${druh}.html`);
  const tpl = res.ok ? await res.text() : '';
  if (!tpl.includes('{{suma}}') || !tpl.includes('{{iban}}')) return Response.json({ error: `šablóna ${res.status} – skontrolujte SITE_URL` }, { status: 500 });
  const subject = druh === 'pripomienka' ? `Členské za ${MES[m - 1]} ${y} – splatné ${den}. ${m}. ${y}` : `Dnes je splatné členské za ${MES[m - 1]} ${y}`;
  const { data: sumy } = await db.from('clenske_sumy').select('kategoria, suma');
  const sumaOf = new Map((sumy ?? []).map((s) => [s.kategoria, s.suma]));
  const { data: deti, error } = await db.from('deti').select('id, meno, kategoria, rodicia (email, meno, notif)').eq('schvalene', true);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const { data: platby } = await db.from('clenske_platby').select('dieta_id').eq('mesiac', mesiac);
  const zaplatene = new Set((platby ?? []).map((p) => p.dieta_id));
  const due = new Date(y, m - 1, den);

  let odoslane = 0;
  const chyby: string[] = [];
  for (const k of deti ?? []) {
    // deti.rodicia je jeden riadok (cudzí kľúč rodic_id)
    const r = k.rodicia as unknown as { email: string; meno: string; notif: { fees?: boolean } } | null;
    if (!r || r.notif?.fees === false) continue;
    if (druh === 'splatnost' && zaplatene.has(k.id)) continue;
    const suma = sumaOf.get(k.kategoria);
    if (suma == null || !nast?.iban) continue; // bez sumy alebo IBAN-u klub ešte maily nespustil
    // zapísať skôr ako poslať: pri súbehu dvoch spustení pošle len to, ktorému zápis prešiel
    const { error: dup } = await db.from('maily_log').insert({ dieta_id: k.id, mesiac, druh });
    if (dup) continue;
    const v = {
      meno: r.meno.split(' ')[0], dieta: k.meno, kategoria: NAZVY[k.kategoria] ?? k.kategoria, mesiac: `${MES[m - 1]} ${y}`,
      splatnost: `${den}. ${m}. ${y}`, den: DEN[due.getDay()], suma: `${String(suma).replace('.', ',')} €`,
      iban: nast.iban, prijemca: nast.prijemca, vs: `${String(y).slice(2)}${String(m).padStart(2, '0')}${String(k.id).padStart(4, '0')}`,
      sprava: `Clenske ${ascii(k.meno)} ${String(m).padStart(2, '0')}/${y}`,
      erb: `${site}/img/erb-mail.png`, kanal: `${site}/rodicia/`, nastavenia: `${site}/rodicia/#/profil`, email_klubu: 'okcastkovce@okcastkovce.sk',
    };
    try { await send(r.email, subject, fill(tpl, v)); odoslane++; await new Promise((ok) => setTimeout(ok, 600)); } catch (e) {
      chyby.push(`${k.id}: ${(e as Error).message}`);
      await db.from('maily_log').delete().match({ dieta_id: k.id, mesiac, druh }); // pri ďalšom spustení v ten deň skúsiť znova
    }
  }
  return Response.json({ today, druh, odoslane, chyby });
});
