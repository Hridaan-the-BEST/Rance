import {
  Code2,
  Compass,
  FileCheck2,
  Flame,
  Home,
  Layers,
  Lock,
  LogIn,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PRESET_METADATA } from '../data/seedData';
import { RanceLogo } from './RanceLogo';
import type { ModuleId, PresetId } from '../types';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: ModuleId;
  label: string;
  shortDesc: string;
  Icon: typeof Compass;
}[] = [
  {
    id: 'command-center',
    label: 'Home Dashboard',
    shortDesc: 'XP, Skill Tree & 90-Day Plan',
    Icon: Compass,
  },
  {
    id: 'daily-loop',
    label: 'Daily Quests',
    shortDesc: '15-Min Practice & Weekly Check',
    Icon: Layers,
  },
  {
    id: 'coding-lab',
    label: 'Coding Lab',
    shortDesc: 'Python, C++, C, Lua, Java, JS, CSS',
    Icon: Code2,
  },
  {
    id: 'proof-ledger',
    label: 'Proof Vault',
    shortDesc: 'Verified Work & Boss Quizzes',
    Icon: ShieldCheck,
  },
  {
    id: 'claim-builder',
    label: 'Resume & College Pack',
    shortDesc: 'Verified Bullets & Export Check',
    Icon: FileCheck2,
  },
  {
    id: 'opportunity-simulator',
    label: 'Goals & Job Prep',
    shortDesc: 'Colleges, Exams & Fit Score',
    Icon: Target,
  },
  {
    id: 'marketplace-network',
    label: 'Community Showcase',
    shortDesc: 'Early MVP Benchmarks & Sharing',
    Icon: Users,
  },
];

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const {
    state,
    activeModule,
    setActiveModule,
    exportGate,
    avgLedgerFreshness,
    gamification,
    switchPreset,
    resetCurrentPreset,
    returnToLaunchpad,
    authUser,
    setAuthOpen,
  } = useApp();

  const handleSelect = (id: ModuleId) => {
    setActiveModule(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0c071e] text-slate-100 border-r border-white/10">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('command-center')}
          className="text-left focus:outline-none"
          aria-label="Go to Rance Home Dashboard"
        >
          <RanceLogo variant="compact" dark />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Student Profile & XP Progress */}
      <div className="px-5 py-4 border-b border-white/10 space-y-3">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-semibold text-sm text-white truncate">
              {authUser?.displayName || state.profile.studentName}
            </p>
            <span className="font-mono text-xs text-violet-300 tabular-nums shrink-0">
              Day {state.profile.currentDay}/{state.profile.totalDays}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 truncate">
            {state.profile.intendedMajorOrRole}
          </p>
        </div>

        {/* XP & Level Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-fuchsia-300 truncate">
              Lv.{gamification.level} · {gamification.rankTitle}
            </span>
            <span className="font-mono text-emerald-300 font-semibold tabular-nums shrink-0">
              {gamification.totalXp.toLocaleString()} XP
            </span>
          </div>
          <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500 rounded-full transition-all"
              style={{ width: `${Math.max(8, gamification.progressPct)}%` }}
            />
          </div>
        </div>

        {/* Streak + Memory Shield */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-[#150e31] rounded-lg px-2.5 py-2 border border-white/10">
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <Flame className="w-3 h-3 text-amber-400" aria-hidden="true" />
              Streak
            </span>
            <span className="font-mono text-sm font-semibold text-white tabular-nums">
              {gamification.dailyStreakDays}d
            </span>
          </div>
          <div className="bg-[#150e31] rounded-lg px-2.5 py-2 border border-white/10">
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              {gamification.freshnessShieldStatus === 'Intact' ? (
                <ShieldCheck className="w-3 h-3 text-emerald-400" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-3 h-3 text-rose-400" aria-hidden="true" />
              )}
              Memory
            </span>
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                gamification.freshnessShieldStatus === 'Intact'
                  ? 'text-emerald-300'
                  : 'text-rose-300'
              }`}
            >
              {avgLedgerFreshness}%
            </span>
          </div>
        </div>
      </div>

      {/* Recovery Lock Alert */}
      {state.recoveryBufferLock.active && (
        <div className="mx-4 mt-4 p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-100">
          <div className="flex items-center gap-1.5 font-semibold text-rose-300">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Retry Needed ({state.recoveryBufferLock.remainingDays}d)</span>
          </div>
          <p className="mt-1 text-[11px] text-rose-200/90 leading-relaxed">
            Pass a fresh Boss Quiz on {state.recoveryBufferLock.triggeredByTopic} to unlock
            Verified status again.
          </p>
        </div>
      )}

      {/* Primary Module Navigation */}
      <nav aria-label="Rance Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive = activeModule === item.id;
          const Icon = item.Icon;
          const showGateIndicator = item.id === 'claim-builder' && !exportGate.canExport;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-violet-600/25 via-fuchsia-600/20 to-transparent text-white border border-violet-400/35 shadow-sm'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  isActive
                    ? item.id === 'coding-lab'
                      ? 'text-emerald-400'
                      : 'text-fuchsia-300'
                    : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium whitespace-nowrap truncate">
                    {item.label}
                  </span>
                  {showGateIndicator && (
                    <span className="font-mono text-[10px] text-rose-300 shrink-0">Locked</span>
                  )}
                </div>
                <span className="block text-[11px] text-slate-400 truncate mt-0.5">
                  {item.shortDesc}
                </span>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Footer Actions */}
      <div className="p-4 border-t border-white/10 shrink-0 space-y-2">
        <div className="md:hidden">
          <label htmlFor="mobile-preset-switcher" className="block text-[11px] text-slate-400 mb-1">
            Switch Sample Profile
          </label>
          <select
            id="mobile-preset-switcher"
            value={state.profile.presetId === 'custom' ? 'custom' : state.profile.presetId}
            onChange={(e) => {
              if (e.target.value !== 'custom') {
                switchPreset(e.target.value as PresetId);
                onCloseMobile();
              }
            }}
            className="w-full text-xs font-medium text-slate-100 bg-[#150e31] border border-white/15 rounded-lg px-2.5 py-2"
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
        </div>

        <button
          type="button"
          onClick={() => {
            setAuthOpen(true);
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-white rance-cta-gradient shadow-md shadow-fuchsia-600/20 transition-all whitespace-nowrap"
        >
          <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{authUser ? 'Private Account' : 'Log In / Sign Up'}</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              returnToLaunchpad();
              onCloseMobile();
            }}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium text-slate-200 bg-[#150e31] hover:bg-white/10 border border-white/10 transition-colors"
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={resetCurrentPreset}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium text-slate-300 bg-[#150e31] hover:bg-white/10 border border-white/10 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Demo</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
