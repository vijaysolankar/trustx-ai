import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.trustx.app',
  appName: 'TrustX AI',
  webDir: 'dist',
  backgroundColor: '#030712',
  android: {
    backgroundColor: '#030712'
  },
  server: {
    androidScheme: 'https',
    cleartext: true
  }
};

export default config;
