
import React, { useState, useEffect, Suspense } from 'react';
import { StoreProvider, useStore } from './context/Store';
import { Login } from './pages/Login';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { SearchModal } from './components/SearchModal';
import { ErrorBoundary } from './components/ErrorBoundary';

const CHUNK_RELOAD_KEY = 'lexprime_chunk_reload_at';

const isChunkLoadError = (error: unknown): boolean => {
  const msg = String((error as { message?: string })?.message || error || '').toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('loading chunk')
  );
};

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (isChunkLoadError(error)) {
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
        if (Date.now() - lastReload > 15000) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
          window.location.reload();
          // Keep Suspense pending while browser reloads so ErrorBoundary doesn't flash
          return new Promise<{ default: T }>(() => {});
        }
      }
      throw error;
    }
  });
}

const Dashboard = lazyWithRetry(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const Cases = lazyWithRetry(() => import('./pages/Cases').then(m => ({ default: m.Cases })));
const Deadlines = lazyWithRetry(() => import('./pages/Deadlines').then(m => ({ default: m.Deadlines })));
const Calendario = lazyWithRetry(() => import('./pages/Calendario').then(m => ({ default: m.Calendario })));
const Clients = lazyWithRetry(() => import('./pages/Clients').then(m => ({ default: m.Clients })));
const Settings = lazyWithRetry(() => import('./pages/Settings').then(m => ({ default: m.Settings })));
const Team = lazyWithRetry(() => import('./pages/Team').then(m => ({ default: m.Team })));
const Publications = lazyWithRetry(() => import('./pages/Publications').then(m => ({ default: m.Publications })));
const Calculations = lazyWithRetry(() => import('./pages/Calculations'));
const Receipts = lazyWithRetry(() => import('./pages/Receipts').then(m => ({ default: m.Receipts })));

const PageLoader: React.FC<{ theme?: string }> = ({ theme }) => (
  <div className="flex-1 h-full min-h-[240px] flex items-center justify-center p-8">
    <div className="flex flex-col items-center gap-3">
      <div className={`w-8 h-8 border-2 border-t-transparent rounded-full animate-spin ${theme === 'hybrid' ? 'border-[#00a884]' : 'border-blue-600'}`} />
      <span className={`text-xs font-medium ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>Carregando módulo...</span>
    </div>
  </div>
);

const AppContent: React.FC = () => {
  const { currentUser, pendingAction, theme } = useStore();
  const [currentPage, setCurrentPage] = useState('dashboard');

  const [showSearch, setShowSearch] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Global Keyboard shortcut for Search (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (!currentUser) return;
        e.preventDefault();
        setShowSearch(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentUser]);

  // Handle Quick Actions Navigation
  useEffect(() => {
    if (pendingAction === 'newCase' || pendingAction?.startsWith('editCase:')) setCurrentPage('cases');
    if (pendingAction === 'newClient' || pendingAction?.startsWith('viewClient:')) setCurrentPage('clients');
    if (pendingAction === 'newDeadline' || pendingAction?.startsWith('editDeadline:')) setCurrentPage('deadlines');
    if (pendingAction?.startsWith('viewReceipt:')) setCurrentPage('receipts');
  }, [pendingAction]);

  // Route Protection for Settings
  useEffect(() => {
    if (currentPage === 'settings' && currentUser && !currentUser.isAdmin) {
      setCurrentPage('dashboard');
    }
  }, [currentPage, currentUser]);

  if (!currentUser) {
    return <Login />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard setPage={setCurrentPage} />;
      case 'cases': return <Cases />;
      case 'deadlines': return <Deadlines />;
      case 'calendario': return <Calendario />;
      case 'clients': return <Clients />;
      case 'settings': return <Settings />;
      case 'team': return <Team />;
      case 'publications': return <Publications setPage={setCurrentPage} />;
      case 'calculations': return <Calculations />;
      case 'receipts': return <Receipts />;
      default: return <Dashboard setPage={setCurrentPage} />;
    }
  };

  return (
    <div className={`flex h-screen w-screen overflow-hidden transition-colors font-sans animate-fade-in ${theme === 'hybrid' ? 'bg-[#222e35]' : 'bg-white'}`}>

      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[110] md:hidden animate-fade-in"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <Sidebar
        activePage={currentPage}
        setPage={setCurrentPage}
        isOpen={isSidebarOpen}
        close={() => setIsSidebarOpen(false)}
        collapsed={isSidebarCollapsed}
        toggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        onOpenSearch={() => setShowSearch(true)}
      />

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative pt-12 md:pt-0">
        <Navbar
          onMenuClick={() => setIsSidebarOpen(true)}
          onSearchClick={() => setShowSearch(true)}
        />

        <SearchModal
          isOpen={showSearch}
          onClose={() => setShowSearch(false)}
          setPage={setCurrentPage}
        />

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <ErrorBoundary key={currentPage} fallbackTitle="Erro ao carregar esta página">
            <Suspense fallback={<PageLoader theme={theme} />}>
              {renderPage()}
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
};

export default App;
