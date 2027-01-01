import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
export default defineConfig({
  site: 'https://waelbenazzeddine.github.io',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (url) => !url.includes('/404/') })],
  build: { inlineStylesheets: 'never' },
});
