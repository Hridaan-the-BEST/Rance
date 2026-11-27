import {
  Clock,
  Code2,
  LogIn,
  Menu,
  MessageSquareHeart,
  PlusCircle,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PRESET_METADATA } from '../data/seedData';
import type { ModuleId, PresetId } from '../types';

const MODULE_TITLES: Record<ModuleId, string> = {
  'command-center': 'Home Dashboard',
  'daily-loop': 'Daily Quests',
  'coding-lab': 'Rance Coding Lab',
  'proof-ledger': 'Proof Vault',
  'claim-builder': 'Resume & College Pack',
  'opportunity-simulator': 'Goals & Job Prep',
  'marketplace-network': 'Community Showcase',
};

interface TopHeaderProps {
  onOpenMobileNav: () => void;
}

export function TopHeader({ onOpenMobileNav }: TopHeaderProps) {
  const {
    state,
    activeModule,
    setActiveModule,
    switchPreset,
    toggleSimulatedDecay,
    setDiagnosticOpen,
    openMentorWithPrompt,
    authUser,
    setAuthOpen,
  } = useApp();

  const decayActive = state.simulatedDecayDays > 0;

  return (
    <header className="sticky top-0 z-30 bg-[#0d0821]/85 backdrop-blur-xl border-b border-white/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
      {/* Left: Mobile Trigger + Clean Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <button
            type="button"
            onClick={() => setActiveModule('command-center')}
            className="font-display font-bold text-amber-300 hover:text-amber-200 hidden xl:inline whitespace-nowrap transition-colors"
          >
            Rance
          </button>
          <span className="text-white/25 hidden xl:inline" aria-hidden="true">/</span>
          <h1 className="font-display font-semibold text-white text-sm sm:text-base truncate">
            {MODULE_TITLES[activeModule]}
          </h1>
        </div>
      </div>

      {/* Right: Expected, Easy-to-Understand Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {activeModule !== 'coding-lab' && (
          <button
            type="button"
            onClick={() => setActiveModule('coding-lab')}
            className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 rounded-lg hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Coding Lab</span>
          </button>
        )}

        <label htmlFor="preset-switcher" className="sr-only">
          Switch Sample Student Profile
        </label>
        <select
          id="preset-switcher"
          value={state.profile.presetId === 'custom' ? 'custom' : state.profile.presetId}
          onChange={(e) => {
            if (e.target.value !== 'custom') {
              switchPreset(e.target.value as PresetId);
            }
          }}
          className="hidden md:block text-xs font-medium text-slate-200 bg-[#160f33] border border-white/15 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
        >
          {PRESET_METADATA.map((p) => (
            <option key={p.id} value={p.id} className="bg-[#120b29] text-slate-100">
              {p.shortLabel}
            </option>
          ))}
          {state.profile.presetId === 'custom' && (
            <option value="custom" className="bg-[#120b29] text-slate-100">
              My Plan (Day {state.profile.currentDay})
            </option>
          )}
        </select>

        <button
          type="button"
          onClick={toggleSimulatedDecay}
          aria-pressed={decayActive}
          title="Test what happens if you skip studying for 14 days"
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
            decayActive
              ? 'bg-rose-500/20 text-rose-200 border-rose-400/40 hover:bg-rose-500/30'
              : 'bg-[#160f33] text-slate-200 border-white/15 hover:bg-white/10'
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{decayActive ? '14d Skip: On' : 'Test +14d'}</span>
        </button>

        <button
          type="button"
          onClick={() => openMentorWithPrompt()}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 rounded-lg hover:bg-fuchsia-500/25 transition-colors whitespace-nowrap shrink-0"
        >
          <MessageSquareHeart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>AI Mentor</span>
        </button>

        <button
          type="button"
          onClick={() => setDiagnosticOpen(true)}
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#160f33] border border-white/15 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Edit Plan</span>
        </button>

        {/* Private Account Log In / Sign Up Button */}
        <button
          type="button"
          onClick={() => setAuthOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
            authUser
              ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 hover:bg-emerald-500/30'
              : 'rance-cta-gradient text-white shadow-md shadow-fuchsia-600/25'
          }`}
        >
          {authUser ? (
            <>
              <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="max-w-[110px] truncate">
                {authUser.displayName?.split(' ')[0] || 'Account'}
              </span>
            </>
          ) : (
            <>
              <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Log In / Sign Up</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
