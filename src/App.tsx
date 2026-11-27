import { lazy, Suspense, useState } from 'react';
import { Loader2, MessageSquareHeart } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { CommandCenterView } from './components/CommandCenterView';
import { LaunchpadView } from './components/LaunchpadView';
import { AiMentorDrawer } from './components/AiMentorDrawer';
import { AuthModal } from './components/AuthModal';

// Lazy-load secondary workspace views & heavy chart/IDE bundles for fast initial load speed
const DailyLoopView = lazy(() =>
  import('./components/DailyLoopView').then((m) => ({ default: m.DailyLoopView }))
);
const CodingLabView = lazy(() =>
  import('./components/CodingLabView').then((m) => ({ default: m.CodingLabView }))
);
const ProofLedgerView = lazy(() =>
  import('./components/ProofLedgerView').then((m) => ({ default: m.ProofLedgerView }))
);
const ClaimBuilderView = lazy(() =>
  import('./components/ClaimBuilderView').then((m) => ({ default: m.ClaimBuilderView }))
);
const OpportunitySimulatorView = lazy(() =>
  import('./components/OpportunitySimulatorView').then((m) => ({
    default: m.OpportunitySimulatorView,
  }))
);
const MarketplaceNetworkView = lazy(() =>
  import('./components/MarketplaceNetworkView').then((m) => ({
    default: m.MarketplaceNetworkView,
  }))
);
const DiagnosticWizardModal = lazy(() =>
  import('./components/DiagnosticWizardModal').then((m) => ({
    default: m.DiagnosticWizardModal,
  }))
);
const PressureTestArenaModal = lazy(() =>
  import('./components/PressureTestArenaModal').then((m) => ({
    default: m.PressureTestArenaModal,
  }))
);

function ViewLoadingFallback() {
  return (
    <div className="min-h-[360px] flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#130d2a]/80 border border-white/10 p-8">
      <Loader2 className="w-6 h-6 text-fuchsia-400 animate-spin" aria-hidden="true" />
      <p className="text-xs font-medium text-slate-300">Loading Rance module...</p>
    </div>
  );
}

function WorkspaceShell() {
  const {
    state,
    activeModule,
    diagnosticOpen,
    arenaOpen,
    toastMessage,
    mentorOpen,
    openMentorWithPrompt,
  } = useApp();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <>
      {!state.hasCompletedLaunchpad ? (
        <LaunchpadView />
      ) : (
        <div className="min-h-screen flex rance-workspace-bg text-slate-100">
          <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

          <div className="flex-1 min-w-0 flex flex-col">
            <TopHeader onOpenMobileNav={() => setMobileNavOpen(true)} />

            <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24">
              <Suspense fallback={<ViewLoadingFallback />}>
                {activeModule === 'command-center' && <CommandCenterView />}
                {activeModule === 'daily-loop' && <DailyLoopView />}
                {activeModule === 'coding-lab' && <CodingLabView />}
                {activeModule === 'proof-ledger' && <ProofLedgerView />}
                {activeModule === 'claim-builder' && <ClaimBuilderView />}
                {activeModule === 'opportunity-simulator' && <OpportunitySimulatorView />}
                {activeModule === 'marketplace-network' && <MarketplaceNetworkView />}
              </Suspense>
            </main>
          </div>

          {/* Global Interactive Modals (only loaded when opened) */}
          <Suspense fallback={null}>
            {diagnosticOpen && <DiagnosticWizardModal />}
            {arenaOpen && <PressureTestArenaModal />}
          </Suspense>
        </div>
      )}

      {/* Private Account Login / Sign Up Modal (Works on Launchpad and inside Workspace) */}
      <AuthModal />

      {/* Always-Accessible Personal AI Mentor Drawer */}
      <AiMentorDrawer />

      {/* Floating Bottom-Right AI Mentor Quick-Launch Button */}
      {!mentorOpen && (
        <button
          type="button"
          onClick={() => openMentorWithPrompt()}
          aria-label="Open Rance AI Mentor"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full rance-cta-gradient text-white text-xs font-semibold shadow-lg shadow-fuchsia-600/30 border border-fuchsia-400/40 transition-all hover:scale-[1.03]"
        >
          <MessageSquareHeart className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>AI Mentor</span>
        </button>
      )}

      {/* Live Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 right-5 z-50 max-w-md px-4 py-3 rounded-xl bg-[#1a1138]/95 backdrop-blur-md text-slate-100 text-xs font-medium shadow-2xl border border-violet-400/30"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
