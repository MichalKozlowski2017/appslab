import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mkdev.letters',
  appName: 'Na Literę',
  webDir: 'dist',
  ios: { contentInset: 'never' },
  android: { backgroundColor: '#fffdf7' },
  // Dark clock and icons on the light paper; the default follows the phone's theme (white icons in dark mode).
  plugins: { SystemBars: { style: 'LIGHT' } },
};

export default config;
