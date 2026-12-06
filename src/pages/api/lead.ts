import type { APIRoute } from 'astro';
import { routes } from '../../i18n/routes';

/**
 * Lead intake endpoint — the one on-demand route of the site.
 *
 * Accepts form-encoded (no-JS) and multipart/JSON (fetch) submissions, validates
 * server-side, drops obvious spam, then delivers the lead to whichever channels
 * are configured:
 *   - RESEND_API_KEY + LEAD_TO_EMAIL  -> email via Resend
 *   - LEAD_WEBHOOK_URL                -> JSON POST (CRM, Slack, Make, n8n …)
 * With nothing configured the lead is written to the server log (demo mode).
 */
export const prerender = false;

const TYPES = ['apartment', 'building', 'mixed', 'portfolio', 'other'] as const;
const STATUS = ['full', 'partial', 'vacant'] as const;
const TIMELINE = ['asap', '3m', '6m', 'explore'] as const;
const CONTACT = ['any', 'morning', 'afternoon', 'evening'] as const;

type Lead = {
  lang: 'nl' | 'en';
  propertyType: (typeof TYPES)[number];
  street: string;
  postcode: string;
  city: string;
  units: number;
  size: number | null;
  rentalStatus: (typeof STATUS)[number];
  timeline: (typeof TIMELINE)[number];
  name: string;
  email: string;
  phone: string;
  contactTime: (typeof CONTACT)[number];
  message: string;
  source: string;
  receivedAt: string;
};

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const oneOf = <T extends readonly string[]>(v: unknown, list: T, fallback: T[number]): T[number] =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T[number]) : fallback;

function validate(raw: Record<string, unknown>): { lead?: Lead; errors: string[] } {
  const errors: string[] = [];
  const lang = raw.lang === 'en' ? 'en' : 'nl';
  const propertyType = str(raw.propertyType, 20);
  if (!(TYPES as readonly string[]).includes(propertyType)) errors.push('propertyType');
  const postcode = str(raw.postcode, 5);
  if (!/^\d{5}$/.test(postcode)) errors.push('postcode');
  const city = str(raw.city, 80);
  if (city.length < 2) errors.push('city');
  const units = Number(str(raw.units, 6));
  if (!Number.isInteger(units) || units < 1) errors.push('units');
  const sizeRaw = str(raw.size, 7);
  const size = sizeRaw ? Number(sizeRaw) : null;
  if (size !== null && (!Number.isFinite(size) || size < 10)) errors.push('size');
  const name = str(raw.name, 100);
  if (name.length < 2) errors.push('name');
  const email = str(raw.email, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push('email');
  const phone = str(raw.phone, 30);
  if (phone && !/^[+()0-9\s/.-]{6,30}$/.test(phone)) errors.push('phone');
  if (raw.consent !== 'yes' && raw.consent !== true) errors.push('consent');
  if (errors.length) return { errors };

  return {
    errors,
    lead: {
      lang,
      propertyType: propertyType as Lead['propertyType'],
      street: str(raw.street, 120),
      postcode,
      city,
      units,
      size,
      rentalStatus: oneOf(raw.rentalStatus, STATUS, 'full'),
      timeline: oneOf(raw.timeline, TIMELINE, 'explore'),
      name,
      email,
      phone,
      contactTime: oneOf(raw.contactTime, CONTACT, 'any'),
      message: str(raw.message, 2000),
      source: str(raw.source, 40) || 'unknown',
      receivedAt: new Date().toISOString(),
    },
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

async function deliver(lead: Lead) {
  const env = import.meta.env;
  const tasks: Promise<unknown>[] = [];

  if (env.RESEND_API_KEY && env.LEAD_TO_EMAIL) {
    const rows = Object.entries(lead)
      .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#4f5f69">${esc(k)}</td><td style="padding:4px 0"><b>${esc(String(v ?? '—'))}</b></td></tr>`)
      .join('');
    tasks.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.LEAD_FROM_EMAIL || 'Huurbaken <onboarding@resend.dev>',
          to: [env.LEAD_TO_EMAIL],
          reply_to: lead.email,
          subject: `New lead: ${lead.propertyType}, ${lead.units} unit(s) in ${lead.postcode} ${lead.city}`,
          html: `<h2 style="font-family:Georgia,serif;color:#0e2a3b">New property lead</h2><table style="font-family:system-ui,sans-serif;font-size:14px">${rows}</table>`,
        }),
      }).then((r) => { if (!r.ok) throw new Error(`Resend ${r.status}`); }),
    );
  }

  if (env.LEAD_WEBHOOK_URL) {
    tasks.push(
      fetch(env.LEAD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'lead', lead }),
      }).then((r) => { if (!r.ok) throw new Error(`Webhook ${r.status}`); }),
    );
  }

  // Always log (without contact details) so every lead is traceable in the function logs.
  console.log('[lead]', JSON.stringify({ ...lead, email: '[redacted]', phone: lead.phone ? '[redacted]' : '', name: '[redacted]' }));
  if (!tasks.length) console.log('[lead] No delivery channel configured — demo mode.');

  const results = await Promise.allSettled(tasks);
  const failed = results.filter((r) => r.status === 'rejected');
  failed.forEach((r) => console.error('[lead] delivery failed:', (r as PromiseRejectedResult).reason));
  // Fail only if every configured channel failed; one working channel is enough.
  if (tasks.length && failed.length === tasks.length) throw new Error('All delivery channels failed');
}

export const POST: APIRoute = async ({ request, redirect }) => {
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  const type = request.headers.get('content-type') || '';
  let raw: Record<string, unknown> = {};
  try {
    if (type.includes('application/json')) raw = await request.json();
    else raw = Object.fromEntries((await request.formData()).entries());
  } catch {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 });
  }
  const lang = raw.lang === 'en' ? 'en' : 'nl';

  // Honeypot filled: pretend success so bots learn nothing.
  if (str(raw.website, 200)) {
    return wantsJson ? Response.json({ ok: true }) : redirect(routes.thanks[lang], 303);
  }

  const { lead, errors } = validate(raw);
  if (!lead) {
    if (wantsJson) return Response.json({ ok: false, error: 'validation', fields: errors }, { status: 422 });
    return redirect(`${routes.sell[lang]}?error=${encodeURIComponent(errors.join(','))}`, 303);
  }

  try {
    await deliver(lead);
  } catch {
    if (wantsJson) return Response.json({ ok: false, error: 'delivery' }, { status: 502 });
    return redirect(`${routes.sell[lang]}?error=delivery`, 303);
  }

  return wantsJson ? Response.json({ ok: true }) : redirect(routes.thanks[lang], 303);
};

export const ALL: APIRoute = () => new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
