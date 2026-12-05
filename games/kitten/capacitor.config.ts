import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mkdev.kitten',
  appName: 'Miaumi',
  webDir: 'dist',
  ios: { contentInset: 'never' },
  android: { backgroundColor: '#f3c9b0' },
  // Dark clock and icons on the light rooms, whatever the theme of the phone.
  plugins: {
    SystemBars: { style: 'LIGHT' },
    // While the game is open, the kitten speaks for itself.
    LocalNotifications: { smallIcon: 'ic_stat_paw', iconColor: '#e8876a', presentationOptions: [] },
  },
};

export default config;
