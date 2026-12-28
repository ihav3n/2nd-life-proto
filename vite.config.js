import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { studyPaths } from './src/shared/study-routes.js';

const localServer = { host: '127.0.0.1', port: 4175, strictPort: true };

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'study-entry-pages',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        // Static hosts need a real index at each URL. All pages share the root assets.
        for (const path of Object.values(studyPaths)) {
          this.emitFile({
            type: 'asset',
            fileName: path.slice(1) + 'index.html',
            source: bundle['index.html'].source,
          });
        }
      },
    },
  ],
  server: localServer,
  preview: localServer,
});
