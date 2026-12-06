// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';

// Set SITE_URL in the environment once the production domain is known.
const site = process.env.SITE_URL || 'https://huurbaken-web.vercel.app';

export default defineConfig({
  site,
  output: 'static', // every page is prerendered; only /api/lead runs on demand
  adapter: vercel(),
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/api/') && !/\/(bedankt|thank-you)\/?$/.test(page),
      i18n: { defaultLocale: 'nl', locales: { nl: 'nl-NL', en: 'en-GB' } },
    }),
  ],
});
