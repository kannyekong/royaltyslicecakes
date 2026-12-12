import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import icon from 'astro-icon';

export default defineConfig({
  output: 'server',
  adapter: vercel(),
  build: { format: 'file' },
  compressHTML: true,
  devToolbar: { enabled: false },
  integrations: [
    icon({
      include: {
        'simple-icons': ['instagram', 'facebook', 'whatsapp', 'tiktok'],
      },
    }),
  ],
});
