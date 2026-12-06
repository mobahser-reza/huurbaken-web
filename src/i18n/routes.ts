export const languages = { nl: 'Nederlands', en: 'English' } as const;
export type Lang = keyof typeof languages;
export const defaultLang: Lang = 'nl';

/** Every page exists in both languages under a localised slug. */
export const routes = {
  home: { nl: '/nl/', en: '/en/' },
  sell: { nl: '/nl/verkopen/', en: '/en/sell/' },
  how: { nl: '/nl/werkwijze/', en: '/en/how-it-works/' },
  tenants: { nl: '/nl/voor-huurders/', en: '/en/for-tenants/' },
  about: { nl: '/nl/over-ons/', en: '/en/about/' },
  faq: { nl: '/nl/veelgestelde-vragen/', en: '/en/faq/' },
  privacy: { nl: '/nl/privacy/', en: '/en/privacy/' },
  imprint: { nl: '/nl/impressum/', en: '/en/imprint/' },
  thanks: { nl: '/nl/bedankt/', en: '/en/thank-you/' },
} as const;
export type RouteKey = keyof typeof routes;

export const url = (key: RouteKey, lang: Lang) => routes[key][lang];
export const otherLang = (lang: Lang): Lang => (lang === 'nl' ? 'en' : 'nl');
