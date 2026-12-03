/**
 * Build config for the extension.
 *
 * One config builds either browser, picked by `--mode` (`production`,
 * `production-firefox`, `development`, `development-firefox`; see the
 * scripts in package.json):
 * - Vite/Rollup builds the React options page (`options.html`).
 * - A custom plugin bundles `content.ts` and `background.ts` with esbuild.
 * - Another plugin copies the right manifest, license files and icons into
 *   `dist/<browser>/`.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { build as esbuild } from 'esbuild';
import type { Plugin } from 'vite';

export default defineConfig(({ mode }) => {
  const isFirefox = mode.includes('firefox');
  const isDev = mode.includes('development');
  const outDir = `dist/${isFirefox ? 'firefox' : 'chrome'}`;

  // Content scripts can't be ES modules and must be one self-contained file,
  // so they're bundled by esbuild as IIFEs instead of going through Rollup
  // (which would split shared code into chunks). Runs after Vite finishes so
  // emptyOutDir doesn't wipe the output. To add a new script, add it here.
  const bundleContentScripts: Plugin = {
    name: 'bundle-content-scripts',
    async closeBundle() {
      await Promise.all(
        ['content', 'background'].map((entry) =>
          esbuild({
            entryPoints: [resolve(__dirname, `src/${entry}.ts`)],
            bundle: true,
            format: 'iife',
            outfile: resolve(__dirname, outDir, `${entry}.js`),
            define: { 'process.env.NODE_ENV': isDev ? '"development"' : '"production"' },
            sourcemap: isDev ? 'inline' : false,
            minify: !isDev,
          })
        )
      );
    },
  };

  return {
    plugins: [
      react(),
      bundleContentScripts,
      // Chrome and Firefox need different manifests (e.g. service_worker vs.
      // background scripts, Firefox's gecko settings), so each build copies
      // its own as manifest.json, plus LICENSE, NOTICE and the PNG icons.
      {
        name: 'copy-manifest-and-icons',
        writeBundle() {
          const manifestSrc = isFirefox ? 'manifest-firefox.json' : 'manifest-chrome.json';

          if (!existsSync(outDir)) {
            mkdirSync(outDir, { recursive: true });
          }

          copyFileSync(manifestSrc, `${outDir}/manifest.json`);
          copyFileSync('LICENSE', `${outDir}/LICENSE`);
          copyFileSync('NOTICE', `${outDir}/NOTICE`);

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
        },
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
        },
      },
    },
  };
});
