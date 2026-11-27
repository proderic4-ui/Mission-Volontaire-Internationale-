/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { PublicSite } from './components/PublicSite';
import { AdminPanel } from './components/AdminPanel';

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export default function App() {
  const [route, setRoute] = useState<'public' | 'admin'>(() =>
    isAdminPath(window.location.pathname) ? 'admin' : 'public'
  );

  useEffect(() => {
    const handlePopState = () => {
      setRoute(isAdminPath(window.location.pathname) ? 'admin' : 'public');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path: '/' | '/admin') => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path === '/admin' ? 'admin' : 'public');
    window.scrollTo({ top: 0 });
  };

  if (route === 'admin') {
    return <AdminPanel onNavigateHome={() => navigateTo('/')} />;
  }

  return <PublicSite onNavigateAdmin={() => navigateTo('/admin')} />;
}
