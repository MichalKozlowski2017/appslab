import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The store version and build number (Android versionName / versionCode, bumped together with the iOS build): statistics tell builds apart.
const gradle = readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8');
const version = /versionName "([^"]+)"/.exec(gradle)?.[1] ?? 'dev';
const buildNumber = /versionCode (\d+)/.exec(gradle)?.[1];

export default defineConfig({
  // Relative paths: Capacitor serves the build from a local folder inside the app.
  base: './',
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(buildNumber ? `${version} (${buildNumber})` : version) },
  server: { host: true },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
