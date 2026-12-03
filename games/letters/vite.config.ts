import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const version = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version;
// The store build number (Android versionCode, bumped together with the iOS build): statistics tell builds apart.
const buildNumber = /versionCode (\d+)/.exec(readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8'))?.[1];
const fullVersion = buildNumber ? `${version} (${buildNumber})` : version;

export default defineConfig({
  // Względne ścieżki: Capacitor serwuje build z lokalnego katalogu w aplikacji.
  base: './',
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(fullVersion) },
  server: { host: true },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
