import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

const allowStrictCspByNeverInlining = {
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
};

export default defineConfig({
  site: 'https://tuomassalminen.dev',
  integrations: [sitemap()],
  ...allowStrictCspByNeverInlining,
});
