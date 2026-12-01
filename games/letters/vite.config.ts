import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const version = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version;

export default defineConfig({
  // Względne ścieżki: Capacitor serwuje build z lokalnego katalogu w aplikacji.
  base: './',
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(version) },
  server: { host: true },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
