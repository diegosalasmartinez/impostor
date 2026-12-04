// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://impostor.diegosalas.dev',
  integrations: [sitemap({ filter: (page) => !page.includes('/sala') })],
  vite: {
    plugins: [tailwindcss()],
    // `pnpm dev` + `wrangler dev` en paralelo: la API y los WebSockets van al Worker.
    server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
  },
});