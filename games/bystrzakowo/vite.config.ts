import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  // Relative paths: Capacitor serves the build from a local directory inside the app.
  base: './',
  server: { host: true },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  // Game version (package.json), sent with the anonymous statistics (src/stats.ts).
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
});
