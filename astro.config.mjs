import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://52xry.com',
  devToolbar: { enabled: false },
  integrations: [sitemap({ filter: (url) => new URL(url).pathname !== '/editor/' })],
  vite: {
    plugins: [tailwindcss()]
  }
});
