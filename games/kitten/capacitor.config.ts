import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mkdev.kitten',
  appName: 'Kotek',
  webDir: 'dist',
  ios: { contentInset: 'never' },
  android: { backgroundColor: '#f3c9b0' },
  // Dark clock and icons on the light rooms, whatever the theme of the phone.
  plugins: { SystemBars: { style: 'LIGHT' } },
};

export default config;
