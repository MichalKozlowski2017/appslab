import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mkdev.pantry',
  appName: 'Pełna Spiżarnia',
  webDir: 'dist',
  ios: { contentInset: 'never' },
  android: { backgroundColor: '#f7efe2' },
};

export default config;
