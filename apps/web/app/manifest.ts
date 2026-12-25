import type { MetadataRoute } from 'next';

// PWA manifest. The offline service worker is deferred: its caching rules must be designed
// so that no decrypted vault data is ever cached (see docs/ROADMAP.md).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Fug',
    short_name: 'Fug',
    description: 'Local-first password manager',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a0a0a',
    theme_color: '#0a0a0a',
  };
}
