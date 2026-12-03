import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mkdev.kitten',
  appName: 'Kotek',
  webDir: 'dist',
  ios: { contentInset: 'never' },
  android: { backgroundColor: '#000000' },
};

export default config;
