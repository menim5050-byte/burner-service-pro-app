import { StrictMode, Suspense, lazy, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Live from './Live';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { UpdateBar } from './ui/Update';

// Decided at build time: with Supabase settings the demo (and its bundled content) is dropped from the build.
const demo = !import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// The demo needs the private content files (src/private, content/). In the public code repository they are
// absent: the glob is then empty and only the live app exists.
const Root = demo
  ? lazy(() => {
      const load = import.meta.glob<{ default: ComponentType }>('./private/DemoApp.tsx')['./private/DemoApp.tsx'];
      return load ? load() : Promise.resolve({ default: () => <p className="p-6">Demo is not part of this build.</p> });
    })
  : Live;

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <ErrorBoundary><Suspense fallback={null}><Root /></Suspense></ErrorBoundary>
    {!demo && import.meta.env.PROD && <UpdateBar />}
  </StrictMode>,
);

// Installed app (icon on the phone) and opening without signal: live builds only, never in the demo.
if (!demo && import.meta.env.PROD && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* app works without it */ }); });
}
