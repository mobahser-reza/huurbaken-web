/**
 * Progressive enhancement for the lead form:
 * - splits the form into two steps with a progress bar
 * - pre-fills type/postcode from the quick form on the homepage (?type=&postcode=)
 * - validates inline in the visitor's language
 * - submits with fetch and redirects to the thank-you page
 * Without JavaScript the form posts normally to /api/lead, which redirects itself.
 */
type Errors = Record<'required' | 'type' | 'postcode' | 'email' | 'phone' | 'consent' | 'number' | 'generic', string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[+()0-9\s/.-]{6,30}$/;
const POSTCODE = /^\d{5}$/;

export function initLeadForm(form: HTMLFormElement) {
  const errors: Errors = JSON.parse(form.dataset.errors || '{}');
  const steps = [...form.querySelectorAll<HTMLFieldSetElement>('[data-step]')];
  const progress = form.querySelector<HTMLElement>('[data-progress]')!;
  const stepNum = form.querySelector<HTMLElement>('[data-step-num]')!;
  const stepTitle = form.querySelector<HTMLElement>('[data-step-title]')!;
  const bar = form.querySelector<HTMLElement>('[data-bar]')!;
  const back = form.querySelector<HTMLButtonElement>('[data-back]')!;
  const submit = form.querySelector<HTMLButtonElement>('[data-submit]')!;
  const formError = form.querySelector<HTMLElement>('[data-form-error]')!;
  const titles = steps.map((s) => s.querySelector('legend')?.textContent?.replace(/^\d\s·\s/, '') ?? '');
  let current = 0;

  form.classList.add('enhanced');
  progress.hidden = false;
  back.hidden = false;

  // Pre-fill from query string (homepage quick form).
  const params = new URLSearchParams(location.search);
  const type = params.get('type');
  if (type) {
    const radio = form.querySelector<HTMLInputElement>(`input[name="propertyType"][value="${CSS.escape(type)}"]`);
    if (radio) radio.checked = true;
  }
  const pc = params.get('postcode');
  if (pc && POSTCODE.test(pc)) (form.elements.namedItem('postcode') as HTMLInputElement).value = pc;
  (form.querySelector('[data-source]') as HTMLInputElement).value = type || pc ? 'home-quick-form' : 'sell-page';
  if (type === 'portfolio' || type === 'building') {
    const units = form.elements.namedItem('units') as HTMLInputElement;
    if (units.value === '1') units.value = '';
  }

  const show = (i: number, focus = true) => {
    current = i;
    steps.forEach((s, n) => (s.hidden = n !== i));
    stepNum.textContent = String(i + 1);
    stepTitle.textContent = titles[i];
    bar.style.width = `${((i + 1) / steps.length) * 100}%`;
    if (focus) {
      const first = steps[i].querySelector<HTMLElement>('input:not([type=hidden]), select, textarea');
      form.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      first?.focus({ preventScroll: true });
    }
  };

  const setInvalid = (field: HTMLElement | null, msg: string | null) => {
    if (!field) return;
    field.classList.toggle('invalid', !!msg);
    const err = field.querySelector<HTMLElement>('.error');
    if (err && msg) err.textContent = msg;
    field.querySelectorAll('input, select, textarea').forEach((el) => {
      if (msg) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    });
  };

  const validateInput = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string | null => {
    const v = el.value.trim();
    if (el instanceof HTMLInputElement && el.type === 'radio') {
      return form.querySelector(`input[name="${el.name}"]:checked`) ? null : errors.type;
    }
    if (el instanceof HTMLInputElement && el.type === 'checkbox') return el.checked ? null : errors.consent;
    if (el.hasAttribute('required') && !v) return el.name === 'postcode' ? errors.postcode : el.type === 'email' ? errors.email : el.type === 'number' ? errors.number : errors.required;
    if (!v) return null;
    switch (el.name) {
      case 'postcode': return POSTCODE.test(v) ? null : errors.postcode;
      case 'email': return EMAIL.test(v) ? null : errors.email;
      case 'phone': return PHONE.test(v) ? null : errors.phone;
      case 'units':
      case 'size': return /^\d+$/.test(v) && Number(v) >= Number(el.getAttribute('min') || 0) ? null : errors.number;
      case 'name': return v.length >= 2 ? null : errors.required;
    }
    return null;
  };

  const validateStep = (i: number) => {
    let firstBad: HTMLElement | null = null;
    const seen = new Set<string>();
    steps[i].querySelectorAll<HTMLInputElement>('input:not([type=hidden]), select, textarea').forEach((el) => {
      if (el.closest('.hp') || seen.has(el.name)) return;
      seen.add(el.name);
      const msg = validateInput(el);
      setInvalid(el.closest('[data-field]'), msg);
      if (msg && !firstBad) firstBad = el;
    });
    if (firstBad) (firstBad as HTMLElement).focus();
    return !firstBad;
  };

  // Re-validate a field once the visitor corrects it.
  form.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    const field = el.closest<HTMLElement>('[data-field]');
    if (field?.classList.contains('invalid')) setInvalid(field, validateInput(el));
  });
  form.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.type === 'radio' || el.type === 'checkbox') setInvalid(el.closest('[data-field]'), validateInput(el));
  });
  form.querySelector<HTMLInputElement>('input[name="postcode"]')?.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    el.value = el.value.replace(/\D/g, '').slice(0, 5);
  });

  form.querySelector('[data-next]')!.addEventListener('click', () => { if (validateStep(0)) show(1); });
  back.addEventListener('click', () => show(0));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (current === 0) { if (validateStep(0)) show(1); return; }
    if (!validateStep(1)) return;
    if (!validateStep(0)) { show(0); validateStep(0); return; }

    formError.hidden = true;
    const label = submit.innerHTML;
    submit.disabled = true;
    submit.textContent = form.dataset.sending || '…';
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || res.statusText);
      try { sessionStorage.setItem('hb-lead-sent', '1'); } catch {}
      location.assign(form.dataset.thanks!);
    } catch {
      formError.hidden = false;
      submit.disabled = false;
      submit.innerHTML = label;
    }
  });

  show(0, false);
}
