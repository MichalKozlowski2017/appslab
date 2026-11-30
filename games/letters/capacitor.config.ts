import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mkdev.letters',
  appName: 'Na Literę',
  webDir: 'dist',
  ios: { contentInset: 'never' },
  android: { backgroundColor: '#000000' },
};

export default config;
