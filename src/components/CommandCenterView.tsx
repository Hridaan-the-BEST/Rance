import {
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Code2,
  Compass,
  Flame,
  GraduationCap,
  Layers,
  Lock,
  MessageSquareHeart,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Target,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { CODING_LANGUAGES } from '../data/codingChallenges';
import { computeArtifactFreshness, computeOutcomeAdjustedBand } from '../lib/verificationEngine';
import { ModeBadge } from './ModeBadge';
import type { ClaimMode } from '../types';

export function CommandCenterView() {
  const {
    state,
    setActiveModule,
    openCodingLabWithLanguage,
    setDiagnosticOpen,
    openArenaForArtifact,
    openMentorWithPrompt,
    openMentorWithPersona,
    mentorRoster,
    returnToLaunchpad,
    attributionConfidence,
    avgLedgerFreshness,
    exportGate,
    predictiveMilestones,
    gamification,
  } = useApp();

  const { profile, ledger, simulatedDecayDays, recoveryBufferLock, outcomeNetworkOptIn } = state;

  const moduleLiveStates = profile.syllabusModules.map((mod) => {
    const modArts = ledger.filter(
      (a) => a.subjectModule.toLowerCase() === mod.name.toLowerCase()
    );
    const freshArts = modArts.filter(
      (a) => computeArtifactFreshness(a, profile.currentDay, simulatedDecayDays) >= 60
    );
    const distinctTypes = new Set(freshArts.map((a) => a.artifactType));
    const hasArena = distinctTypes.has('Arena Defense');

    let computedMode: ClaimMode = 'Blocked';
    if (
      !recoveryBufferLock.active &&
      distinctTypes.size >= 3 &&
      hasArena &&
      freshArts.some((a) => computeArtifactFreshness(a, profile.currentDay, simulatedDecayDays) >= 80)
    ) {
      computedMode = 'Proven';
    } else if (distinctTypes.size >= 2) {
      const avgF = Math.round(
        freshArts.reduce(
          (sum, a) => sum + computeArtifactFreshness(a, profile.currentDay, simulatedDecayDays),
          0
        ) / Math.max(1, freshArts.length)
      );
      computedMode = avgF >= 72 ? 'Causal' : 'Likely';
    } else if (freshArts.length >= 1) {
      computedMode = 'Observable';
    }

    const avgFresh =
      modArts.length > 0
        ? Math.round(
            modArts.reduce(
              (s, a) => s + computeArtifactFreshness(a, profile.currentDay, simulatedDecayDays),
              0
            ) / modArts.length
          )
        : 0;

    return {
      ...mod,
      computedMode,
      artifactCount: modArts.length,
      distinctTypesCount: distinctTypes.size,
      avgFresh,
    };
  });

  const activePhaseIdx = profile.currentDay <= 30 ? 0 : profile.currentDay <= 60 ? 1 : 2;
  const activePhase = profile.roadmapPhases[activePhaseIdx] || profile.roadmapPhases[0];
  const liveReadiness = computeOutcomeAdjustedBand(
    activePhase ? activePhase.baseProbabilityBand : [65, 78],
    outcomeNetworkOptIn,
    attributionConfidence,
    simulatedDecayDays
  );

  const maxBarXp = Math.max(150, ...gamification.last7DaysXp.map((d) => d.xp));
  const unlockedBadgeCount = gamification.badges.filter((b) => b.unlocked).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-7"
    >
      {/* Rance Polyglot Coding Lab Spotlight Card */}
      <section className="relative overflow-hidden bg-gradient-to-r from-[#160b36] via-[#1b0e42] to-[#230e48] text-white rounded-2xl border border-violet-400/30 p-5 shadow-xl shadow-violet-950/40">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-mono text-amber-300">
              <Code2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>RANCE CODING LAB · RANDOMIZED UNSOLVED CHALLENGES</span>
            </div>
            <p className="text-sm font-semibold text-white">
              Jump straight into a fresh random challenge in any language (+185 to +230 XP per build):
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {CODING_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => openCodingLabWithLanguage(lang.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d0720]/90 hover:bg-fuchsia-500/25 border border-white/10 hover:border-fuchsia-400/45 text-[11px] font-medium text-slate-100 transition-all"
                >
                  <span className={`font-mono text-[10px] font-bold ${lang.accentClass}`}>
                    {lang.shortTag}
                  </span>
                  <span>{lang.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCodingLabWithLanguage('python')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white rance-cta-gradient rounded-xl shadow-md shadow-fuchsia-600/25 transition-all whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Coding Lab</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {state.workspaceMode === 'demo-sandbox' && (
              <button
                type="button"
                onClick={returnToLaunchpad}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl transition-colors whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Create My Own Plan</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Top Student Summary & Global Insights */}
      <section className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-violet-300">
              Day {profile.currentDay} of {profile.totalDays} · {profile.examOrProgramFocus} ·{' '}
              {profile.weeklyStudyHours} hrs/week
              {state.workspaceMode === 'student-real' ? ' · Your Free Rance Plan' : ' · Sample Demo Profile'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              {profile.studentName} — {profile.intendedMajorOrRole}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Targets: <span className="text-slate-100">{profile.targetCollegesOrRoles.join(' · ')}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModule('daily-loop')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rance-cta-gradient rounded-xl shadow-md shadow-fuchsia-600/25 transition-all whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start Daily Quests</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openMentorWithPrompt(
                  `Hey Rance Mentor! Give me a quick 15-min study & coding gameplan for Day ${profile.currentDay}.`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 rounded-xl hover:bg-fuchsia-500/25 transition-colors whitespace-nowrap"
            >
              <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ask AI Mentor</span>
            </button>
            <button
              type="button"
              onClick={() => setDiagnosticOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-200 bg-white/10 border border-white/15 rounded-xl hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <span>Edit Classes</span>
            </button>
          </div>
        </div>

        {/* 4-Column Cosmic Metric Tiles (Featuring vivid Cobalt AI Forecast card) */}
        <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl p-4 bg-gradient-to-br from-blue-600/90 via-indigo-600/90 to-violet-700/90 border border-blue-300/30 shadow-lg shadow-blue-950/40">
            <p className="text-[11px] font-mono uppercase tracking-wider text-blue-100/90 flex items-center gap-1">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              AI Goal Forecast
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {liveReadiness.band[0]}%–{liveReadiness.band[1]}%
            </p>
            <p className="mt-1 text-[11px] text-blue-100/85">Updated from your verified work</p>
          </div>

          <div className="rounded-xl p-4 bg-[#1a1138]/90 border border-white/10">
            <p className="text-xs text-slate-400">Average Skill Score</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {profile.currentCompositeScore}%
              <span className="ml-2 text-xs font-semibold text-emerald-300">
                +{Math.max(0, profile.currentCompositeScore - profile.baselineMockScore)}%
              </span>
            </p>
            <p className="mt-1 text-[11px] text-slate-400">Started at {profile.baselineMockScore}%</p>
          </div>

          <div className="rounded-xl p-4 bg-[#1a1138]/90 border border-white/10">
            <p className="text-xs text-slate-400">Memory Freshness</p>
            <p
              className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
                avgLedgerFreshness < 65 ? 'text-rose-300' : 'text-white'
              }`}
            >
              {avgLedgerFreshness}%
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {ledger.length} saved proofs ·{' '}
              {simulatedDecayDays > 0 ? `+${simulatedDecayDays}d skip test` : 'Up to date'}
            </p>
          </div>

          <div className="rounded-xl p-4 bg-[#1a1138]/90 border border-white/10">
            <p className="text-xs text-slate-400">Resume / College Pack</p>
            <div className="mt-2 flex items-center gap-2">
              <ModeBadge mode={exportGate.canExport ? 'Proven' : 'Blocked'} size="md" />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              {exportGate.passingCount}/{exportGate.includedCount} bullets ready to share
            </p>
          </div>
        </div>

        {simulatedDecayDays > 0 && (
          <div className="mt-5 p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/35 flex items-start gap-2.5 text-xs text-rose-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" aria-hidden="true" />
            <p>
              <strong>14-Day Skip Test Active (+{simulatedDecayDays} days):</strong> Topics you
              haven&apos;t practiced recently drop in memory freshness until you finish a quick
              refresher quest or coding build.
            </p>
          </div>
        )}
      </section>

      {/* XP Progress & 7-Day Activity */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-fuchsia-300">
                Real Progress · Earned Only From Completed Work
              </p>
              <h3 className="font-display text-lg font-bold text-white mt-0.5">
                Level {gamification.level} · {gamification.rankTitle}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Every XP point comes from real quizzes, coding builds, and Boss Quizzes you pass.
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-2xl font-bold text-white tabular-nums">
                {gamification.totalXp.toLocaleString()} XP
              </p>
              <p className="font-mono text-[11px] text-violet-300 tabular-nums">
                {gamification.xpIntoLevel}/{gamification.xpForNextLevel} to Lv.{gamification.level + 1}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="h-2.5 w-full bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500 rounded-full transition-all"
                style={{ width: `${Math.max(5, gamification.progressPct)}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-[#1a1138] border border-white/10">
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  Daily Streak
                </span>
                <p className="font-mono text-base font-semibold text-white tabular-nums mt-0.5">
                  {gamification.dailyStreakDays} {gamification.dailyStreakDays === 1 ? 'day' : 'days'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#1a1138] border border-white/10">
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  {gamification.freshnessShieldStatus === 'Intact' ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                  )}
                  Memory Shield
                </span>
                <p
                  className={`font-mono text-sm font-semibold mt-1 ${
                    gamification.freshnessShieldStatus === 'Intact'
                      ? 'text-emerald-300'
                      : 'text-rose-300'
                  }`}
                >
                  {gamification.freshnessShieldStatus}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#1a1138] border border-white/10">
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Award className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                  Proof Badges
                </span>
                <p className="font-mono text-base font-semibold text-white tabular-nums mt-0.5">
                  {unlockedBadgeCount}/{gamification.badges.length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 7-Day Proof XP Activity Mini-Bars */}
        <div className="xl:col-span-5 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                7-Day Proof XP Earned
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Daily verified points logged across your active streak window
              </p>
            </div>
            <span className="font-mono text-xs text-fuchsia-300 font-semibold tabular-nums">
              +{gamification.last7DaysXp.reduce((s, d) => s + d.xp, 0)} XP
            </span>
          </div>

          <div className="mt-4 h-32 flex items-end justify-between gap-2 pt-3 border-t border-white/10">
            {gamification.last7DaysXp.map((bar) => {
              const heightPct = bar.xp > 0 ? Math.max(16, Math.round((bar.xp / maxBarXp) * 100)) : 6;
              return (
                <div key={bar.dayLabel} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {bar.xp > 0 ? `+${bar.xp}` : '0'}
                  </span>
                  <div className="w-full max-w-[34px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        bar.xp === 0
                          ? 'bg-white/10'
                          : bar.isToday
                            ? 'bg-gradient-to-t from-violet-500 to-pink-500'
                            : 'bg-violet-500/50'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      bar.isToday ? 'font-semibold text-fuchsia-300' : 'text-slate-400'
                    }`}
                  >
                    {bar.dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Curriculum Mastery Skill Tree */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Curriculum Mastery Skill Tree
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Each subject ring fills from verified quests &amp; coding builds and turns emerald after
              passing a Boss Viva (+300 XP).
            </p>
          </div>
          <button
            type="button"
            onClick={() => openArenaForArtifact(ledger[0]?.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-400/35 rounded-xl hover:bg-amber-500/25 whitespace-nowrap"
          >
            <Swords className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Challenge Boss Viva (+300 XP)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {gamification.skillTreeNodes.map((node) => {
            const radius = 22;
            const circumference = 2 * Math.PI * radius;
            const strokeDashoffset = circumference * (1 - node.masteryRingPct / 100);
            const ringColor =
              node.mode === 'Proven'
                ? '#34d399'
                : node.mode === 'Causal'
                  ? '#c084fc'
                  : node.mode === 'Likely'
                    ? '#38bdf8'
                    : node.mode === 'Observable'
                      ? '#fbbf24'
                      : '#fb7185';
            const modArtifact = ledger.find(
              (a) => a.subjectModule.toLowerCase() === node.name.toLowerCase()
            );

            return (
              <div
                key={node.moduleId}
                className="bg-[#130c2b]/95 border border-white/10 hover:border-violet-400/35 rounded-2xl p-4 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="flex items-start gap-3">
                  {/* Circular SVG Mastery Ring */}
                  <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                    <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                      <circle
                        cx="28"
                        cy="28"
                        r={radius}
                        fill="none"
                        stroke="rgba(255,255,255,0.1)"
                        strokeWidth="5"
                      />
                      <circle
                        cx="28"
                        cy="28"
                        r={radius}
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                      />
                    </svg>
                    <span className="absolute font-mono text-[11px] font-semibold text-white tabular-nums">
                      {node.masteryRingPct}%
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] text-slate-400">{node.code}</span>
                      <ModeBadge mode={node.mode} />
                    </div>
                    <h4 className="font-medium text-sm text-white leading-snug line-clamp-2">
                      {node.name}
                    </h4>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px] text-slate-300">
                  <p className="truncate">
                    <span className="text-slate-400">Prereq:</span>{' '}
                    {node.prerequisites.join(' · ')}
                  </p>
                  <div className="flex items-center justify-between font-mono text-[11px] pt-1.5 border-t border-white/10">
                    <span className="text-fuchsia-300 font-semibold tabular-nums">
                      {node.moduleXp} XP
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      {node.distinctTypesCount} {node.distinctTypesCount === 1 ? 'src' : 'srcs'} ·{' '}
                      {node.avgFreshness}% fresh
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModule('daily-loop')}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-white bg-white/10 border border-white/10 rounded-lg hover:bg-white/15 transition-colors"
                  >
                    Start Quest
                  </button>
                  <button
                    type="button"
                    onClick={() => openArenaForArtifact(modArtifact?.id || ledger[0]?.id)}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors ${
                      node.bossVivaCleared
                        ? 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30 hover:bg-emerald-500/25'
                        : 'text-amber-200 bg-amber-500/10 border-amber-400/30 hover:bg-amber-500/20'
                    }`}
                  >
                    {node.bossVivaCleared ? 'Viva Cleared' : 'Boss Viva'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Proof-Locked Titles & Achievement Badges */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Proof-Locked Badges &amp; Honesty Titles
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Badges unlock strictly when verified Proof Vault conditions pass.
            </p>
          </div>
          <span className="font-mono text-xs text-violet-300 tabular-nums">
            {unlockedBadgeCount}/{gamification.badges.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {gamification.badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-2.5 ${
                badge.unlocked
                  ? 'bg-[#170f35] border-emerald-400/35'
                  : 'bg-[#120b29]/75 border-white/10 opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {badge.unlocked ? (
                    <Award className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <Lock className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                  <h4 className="font-display text-sm font-semibold text-white">
                    {badge.title}
                  </h4>
                </div>
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                    badge.unlocked ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  +{badge.xpBonus} XP
                </span>
              </div>
              <p className="text-xs text-slate-300">{badge.tagline}</p>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400 truncate">{badge.requirement}</span>
                <span
                  className={`font-mono font-medium shrink-0 ${
                    badge.unlocked ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {badge.progressLabel}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Unlockable School-Stereotype AI Mentor Squad */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Unlockable AI Mentor Squad (School, Music, Sports, Finance &amp; Career)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Hit big milestones to unlock each school-stereotype mentor and chat anytime.
            </p>
          </div>
          <span className="font-mono text-xs text-fuchsia-300 tabular-nums">
            {mentorRoster.filter((m) => m.unlocked).length}/{mentorRoster.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {mentorRoster.map((mentor) => (
            <button
              key={mentor.id}
              type="button"
              onClick={() => openMentorWithPersona(mentor.id)}
              className={`text-left rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                mentor.unlocked
                  ? 'bg-[#170f35] border-violet-400/35 hover:border-fuchsia-400/60'
                  : 'bg-[#120b29]/75 border-white/10 hover:border-white/25 opacity-85'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-9 h-9 rounded-xl bg-gradient-to-br ${mentor.accentGradient} flex items-center justify-center font-mono text-[11px] font-extrabold text-white ${
                      mentor.unlocked ? '' : 'grayscale opacity-60'
                    }`}
                  >
                    {mentor.unlocked ? mentor.shortTag : <Lock className="w-4 h-4" aria-hidden="true" />}
                  </div>
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      mentor.unlocked ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {mentor.unlocked ? 'Chat Now' : `${mentor.progressPct}%`}
                  </span>
                </div>
                <div>
                  <h4 className="font-display text-sm font-semibold text-white">
                    {mentor.name} · {mentor.archetype}
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">{mentor.tagline}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-1">
                <p className={`text-[10px] font-mono truncate ${mentor.accentText}`}>
                  {mentor.domains.slice(0, 3).join(' · ')}
                </p>
                {!mentor.unlocked && (
                  <p className="text-[10px] text-slate-400 truncate">
                    Unlock: {mentor.progressLabel}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Syllabus-Mapped Modules & Prerequisite Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Syllabus Mastery &amp; Prerequisite Dependencies
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Live mastery status computed directly from your Proof Vault records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('proof-ledger')}
            className="text-xs font-medium text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Inspect Proof Vault</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-[#130c2b]/95 border border-white/10 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[#1a1138]/80 text-[11px] font-medium text-slate-400">
                  <th className="py-3 px-4">Course / Module</th>
                  <th className="py-3 px-4">Prerequisites</th>
                  <th className="py-3 px-4 text-right">Hours / Wk</th>
                  <th className="py-3 px-4 text-right">Mastery</th>
                  <th className="py-3 px-4 text-right">Freshness</th>
                  <th className="py-3 px-4 text-right">Sources</th>
                  <th className="py-3 px-4 text-right">Live Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm">
                {moduleLiveStates.map((mod) => (
                  <tr key={mod.id} className="hover:bg-white/[0.04] transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-white">{mod.name}</p>
                      <p className="font-mono text-[11px] text-slate-400">{mod.code}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300">
                      {mod.prerequisites.join(' · ')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-200 tabular-nums">
                      {mod.weeklyHoursAllocated}h
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-white tabular-nums">
                      {mod.currentMasteryPct}% / {mod.targetMasteryPct}%
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono text-xs tabular-nums ${
                        mod.avgFresh < 65 ? 'text-rose-300 font-semibold' : 'text-emerald-300'
                      }`}
                    >
                      {mod.avgFresh}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-300 tabular-nums">
                      {mod.distinctTypesCount} {mod.distinctTypesCount === 1 ? 'type' : 'types'} ({mod.artifactCount})
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <ModeBadge mode={mod.computedMode} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 90-Day College & Exam Journey + Predictive Success Pathway */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* 90-Day Roadmap */}
        <section className="xl:col-span-7 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-fuchsia-400" aria-hidden="true" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                90-Day College &amp; Exam Preparation Journey
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Each 30-day phase unlocks higher readiness forecasts as verified proofs enter your vault.
              </p>
            </div>
          </div>

          <div className="divide-y divide-white/10">
            {profile.roadmapPhases.map((phase, idx) => {
              const adj = computeOutcomeAdjustedBand(
                phase.baseProbabilityBand,
                outcomeNetworkOptIn,
                attributionConfidence,
                simulatedDecayDays
              );
              const isCurrent = idx === activePhaseIdx;
              return (
                <div
                  key={phase.id}
                  className={`py-4 first:pt-1 last:pb-1 space-y-2 ${
                    isCurrent ? 'pl-3 border-l-2 border-fuchsia-400' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs font-semibold text-fuchsia-300">
                        {phase.phaseLabel}
                      </span>
                      <span className="text-xs text-slate-500">·</span>
                      <span className="font-mono text-xs text-slate-400">{phase.dayRange}</span>
                      <h4 className="font-medium text-sm text-white ml-1">{phase.focusTitle}</h4>
                    </div>
                    <span className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
                      Band: {adj.band[0]}%–{adj.band[1]}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{phase.keyDeliverable}</p>
                  <p className="text-[11px] text-slate-400">
                    Required Proofs: {phase.gatingArtifactsRequired.join(' · ')}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Predictive Success Pathway */}
        <section className="xl:col-span-5 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Predictive Success Pathway
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Highest-impact milestones for {state.selectedOutcomeClass}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('marketplace-network')}
              className="text-xs font-medium text-fuchsia-300 hover:text-fuchsia-200 whitespace-nowrap"
            >
              Showcase
            </button>
          </div>

          <ol className="space-y-3">
            {predictiveMilestones.map((m) => (
              <li
                key={m.id}
                className="flex items-start gap-3 pb-3 border-b border-white/10 last:border-b-0 last:pb-0"
              >
                {m.completed ? (
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p
                      className={`text-xs font-medium ${
                        m.completed ? 'text-slate-400 line-through' : 'text-white'
                      }`}
                    >
                      {m.sequence}. {m.title}
                    </p>
                    <span className="font-mono text-[11px] text-emerald-300 shrink-0 tabular-nums">
                      +{m.predictedLiftPct}% lift
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {m.subjectModule} · Required: {m.requiredArtifactType}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <p className="text-[11px] text-slate-400 pt-2 border-t border-white/10">
            Guardrail: Early simulated correlations tune forecast likelihoods only and never bypass
            Proof Vault verification rules.
          </p>
        </section>
      </div>

      {/* Day-1 Opportunity Linkage */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Target Colleges, Exams &amp; Opportunity Links
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Expected evidence bundles and freshness windows mapped from Day 1 to your goals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('opportunity-simulator')}
            className="text-xs font-medium text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Open Goals &amp; Job Prep</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {profile.day1OpportunityLinks.map((link) => (
            <div
              key={link.opportunityId}
              className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] text-slate-400">{link.category}</p>
                  <h4 className="font-medium text-sm text-white mt-0.5">{link.title}</h4>
                </div>
                <ModeBadge mode={link.targetClaimMode} />
              </div>
              <p className="text-xs text-slate-300">
                Expected: {link.expectedArtifactTypes.join(' · ')}
              </p>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono tabular-nums">
                  Window: &le;{link.freshnessWindowDays}d fresh
                </span>
                <button
                  type="button"
                  onClick={() => setActiveModule('opportunity-simulator')}
                  className="text-fuchsia-300 hover:underline inline-flex items-center gap-1"
                >
                  <Target className="w-3 h-3" aria-hidden="true" />
                  <span>Simulate</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </motion.div>
  );
}
