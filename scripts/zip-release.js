#!/usr/bin/env node

/**
 * Packages the built extension for store submission.
 *
 * Zips `dist/chrome/` and `dist/firefox/` into
 * `releases/shelf-ward-<browser>-<version>.zip`, using the version from
 * package.json. Run via `npm run package`, which builds first.
 */
import { createWriteStream, mkdirSync, readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import archiver from 'archiver';

// ES modules don't provide __dirname, so rebuild it from the module URL.
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/** Reads the release version from package.json. */
function getVersion() {
  const packageJsonPath = resolve(__dirname, '../package.json');
  const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
  return pkg.version;
}

/**
 * Zips one browser's build output. Exits the process on failure so
 * `npm run package` fails loudly instead of producing a partial release.
 *
 * @param {'chrome' | 'firefox'} browser
 */
async function createZip(browser) {
  try {
    const version = getVersion();
    const outputDir = resolve(__dirname, '../releases');
    const outputPath = resolve(outputDir, `shelf-ward-${browser}-${version}.zip`);
    const distPath = resolve(__dirname, `../dist/${browser}`);

    mkdirSync(outputDir, { recursive: true });

    const output = createWriteStream(outputPath);
    const archive = archiver('zip', {
      zlib: { level: 9 } // Maximum compression
    });

    // 'close' fires once the zip is fully written to disk.
    output.on('close', () => {
      const sizeInMB = (archive.pointer() / 1024 / 1024).toFixed(2);
      console.log(`✓ Created: releases/shelf-ward-${browser}-${version}.zip`);
      console.log(`  Size: ${sizeInMB} MB (${archive.pointer()} bytes)`);
    });

    archive.on('error', (err) => {
      throw err;
    });

    // A missing file is only a warning; anything else is a real error.
    archive.on('warning', (err) => {
      if (err.code === 'ENOENT') {
        console.warn('Warning:', err.message);
      } else {
        throw err;
      }
    });

    archive.pipe(output);

    // `false` puts the dist contents at the zip root (manifest.json at the top
    // level), which is what both stores expect.
    console.log(`Building shelf-ward-${browser}-${version}.zip...`);
    archive.directory(distPath, false);

    await archive.finalize();
  } catch (error) {
    console.error(`Error creating ${browser} release package:`, error.message);
    process.exit(1);
  }
}

/** Builds both zips, one after the other. */
async function createAllZips() {
  console.log('Creating release packages for all browsers...\n');
  await createZip('chrome');
  await createZip('firefox');
  console.log('\n✓ All release packages created successfully!');
}

createAllZips();
