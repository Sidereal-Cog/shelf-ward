import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'fs';

export default defineConfig(({ mode }) => {
  const isFirefox = mode.includes('firefox');
  const isDev = mode.includes('development');
  const outDir = `dist/${isFirefox ? 'firefox' : 'chrome'}`;

  return {
    plugins: [
      react(),
      {
        name: 'copy-manifest-and-icons',
        writeBundle() {
          const manifestSrc = isFirefox ? 'manifest-firefox.json' : 'manifest-chrome.json';

          if (!existsSync(outDir)) {
            mkdirSync(outDir, { recursive: true });
          }

          copyFileSync(manifestSrc, `${outDir}/manifest.json`);

          const iconsDir = 'public/assets';
          const iconsOutDir = `${outDir}/assets`;
          if (existsSync(iconsDir)) {
            if (!existsSync(iconsOutDir)) {
              mkdirSync(iconsOutDir, { recursive: true });
            }
            readdirSync(iconsDir).forEach((file) => {
              if (file.endsWith('.png')) {
                copyFileSync(`${iconsDir}/${file}`, `${iconsOutDir}/${file}`);
              }
            });
          }
        },
      },
    ],
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: isDev ? 'inline' : false,
      rollupOptions: {
        input: {
          options: resolve(__dirname, 'options.html'),
          background: resolve(__dirname, 'src/background.ts'),
          content: resolve(__dirname, 'src/content.ts'),
        },
        output: {
          entryFileNames: (chunk) => {
            if (chunk.name === 'background') return 'background.js';
            if (chunk.name === 'content') return 'content.js';
            return 'assets/[name]-[hash].js';
          },
        },
      },
    },
  };
});
