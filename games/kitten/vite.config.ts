import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The store version and build number (Android versionName / versionCode, bumped together with the iOS build): statistics tell builds apart.
const gradle = readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8');
const version = /versionName "([^"]+)"/.exec(gradle)?.[1] ?? 'dev';
const buildNumber = /versionCode (\d+)/.exec(gradle)?.[1];

export default defineConfig(({ command }) => {
  // Set as environment variables, so both the code (import.meta.env) and index.html (%VITE_...%, the boot guard) see them.
  process.env.VITE_APP_VERSION = buildNumber ? `${version} (${buildNumber})` : version;
  // Test builds are left out of the statistics, as in src/stats.ts.
  process.env.VITE_BOOT_DEV = String(command === 'serve' || Boolean(process.env.VITE_TEST));
  return {
    // Relative paths: Capacitor serves the build from a local folder inside the app.
    base: './',
    server: { host: true },
    build: { target: 'es2022', assetsInlineLimit: 0 },
  };
});
