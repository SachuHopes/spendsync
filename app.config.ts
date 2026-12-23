import type { ExpoConfig } from 'expo/config';
const id = process.env.APP_ID ?? 'ae.spendsync.app';
const config: ExpoConfig = {
  name: 'SpendSync', slug: 'spendsync', version: '1.0.0', orientation: 'portrait', userInterfaceStyle: 'automatic',
  // The package name doubles as the OAuth return address for Google; spendsync:// is used for Microsoft.
  scheme: ['spendsync', id],
  icon: './assets/icon.png',
  ios: { bundleIdentifier: id, supportsTablet: false, infoPlist: { NSFaceIDUsageDescription: 'Unlock SpendSync with Face ID.' } },
  android: {
    package: id, versionCode: 1, allowBackup: false,
    adaptiveIcon: { foregroundImage: './assets/adaptive.png', monochromeImage: './assets/mono.png', backgroundColor: '#1F3DFF' },
    // SMS permissions come from modules/spendsync-native. These are not needed, so they are removed if a library adds them.
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'],
  },
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    ['expo-sqlite', { useSQLCipher: true }],
    ['expo-secure-store', { configureAndroidBackup: false }],
    'expo-web-browser', 'expo-background-task', 'expo-font', 'expo-local-authentication', 'expo-sharing',
    ['expo-notifications', { color: '#1F3DFF' }],
    ['expo-splash-screen', { image: './assets/splash.png', imageWidth: 140, backgroundColor: '#1F3DFF' }],
    ['expo-build-properties', { android: { usesCleartextTraffic: false } }],
  ],
};
export default config;
