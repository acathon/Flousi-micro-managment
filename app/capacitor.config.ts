import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'tn.flousi.app',
  appName: 'Flousi',
  webDir: 'dist/flousi/browser',
  plugins: {
    // fetch() goes through Android's own HTTP client, so the app can read prefero.tn
    // directly (no browser CORS limits). HTTPS only.
    CapacitorHttp: { enabled: true },
    // edge to edge; the app pads itself with env(safe-area-inset-*) (index.html has viewport-fit=cover)
    SystemBars: { insetsHandling: 'native' },
  },
};

export default config;
