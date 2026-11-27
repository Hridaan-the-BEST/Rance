import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Search,
  ShieldAlert,
  Swords,
  Unlock,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  computeArtifactAgeDays,
  computeArtifactFreshness,
} from '../lib/verificationEngine';
import { getArtifactXpValue } from '../lib/gamificationEngine';
import { ModeBadge } from './ModeBadge';
import type { ArtifactType } from '../types';

export function ProofLedgerView() {
  const {
    state,
    evaluatedClaims,
    counterfactualDrift,
    cohortVelocity,
    attributionConfidence,
    toggleSimulatedDecay,
    openArenaForArtifact,
    clearRecoveryLockManualDemo,
  } = useApp();

  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGraphArtifactId, setSelectedGraphArtifactId] = useState<string | null>(null);

  const subjects = useMemo(
    () => Array.from(new Set(state.ledger.map((a) => a.subjectModule))),
    [state.ledger]
  );

  const types: ArtifactType[] = [
    'Timed Problem Set',
    'Socratic Teach-Back',
    'Error-Analysis Drill',
    'Lab / Code Build',
    'Arena Defense',
    'Weekly Checkpoint',
    'Essay / Portfolio Evidence',
  ];

  const filteredLedger = useMemo(() => {
    return state.ledger.filter((art) => {
      if (subjectFilter !== 'ALL' && art.subjectModule !== subjectFilter) return false;
      if (typeFilter !== 'ALL' && art.artifactType !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${art.id} ${art.title} ${art.subjectModule} ${art.verifiedTokens.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.ledger, subjectFilter, typeFilter, searchQuery]);

  const fusionChecklist = useMemo(() => {
    return state.profile.syllabusModules.map((mod) => {
      const modArts = state.ledger.filter(
        (a) => a.subjectModule.toLowerCase() === mod.name.toLowerCase()
      );
      const freshArts = modArts.filter(
        (a) =>
          computeArtifactFreshness(a, state.profile.currentDay, state.simulatedDecayDays) >= 60
      );
      const distinctTypes = Array.from(new Set(freshArts.map((a) => a.artifactType)));
      const hasArena = distinctTypes.includes('Arena Defense');
      const fusionPassed = distinctTypes.length >= 2;
      return {
        moduleName: mod.name,
        distinctTypes,
        hasArena,
        fusionPassed,
      };
    });
  }, [state.profile.syllabusModules, state.ledger, state.profile.currentDay, state.simulatedDecayDays]);

  const graphArtifacts = state.ledger.slice(0, 6);
  const graphClaims = state.claims.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Top Action Bar */}
      <section className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 shadow-xl">
        <div className="space-y-1">
          <p className="text-xs font-mono text-fuchsia-300">
            Anti-Cramming Verification Engine · {state.ledger.length} Saved Proofs
          </p>
          <h2 className="font-display text-xl font-bold text-white">
            Proof Vault &amp; Trust Meter
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Every skill claim needs multi-source proof (&ge;2 proof types) and fresh practice to stay
            exportable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleSimulatedDecay}
            aria-pressed={state.simulatedDecayDays > 0}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
              state.simulatedDecayDays > 0
                ? 'bg-rose-500/20 text-rose-200 border-rose-400/40 hover:bg-rose-500/30'
                : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/15'
            }`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {state.simulatedDecayDays > 0
                ? 'Reset Clock (Undo +14d Skip)'
                : 'Test +14 Days Freshness Decay'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openArenaForArtifact(state.ledger[0]?.id)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl shadow-md shadow-fuchsia-600/25 transition-all whitespace-nowrap"
          >
            <Swords className="w-3.5 h-3.5 text-amber-200" aria-hidden="true" />
            <span>Launch Boss Viva (+300 XP)</span>
          </button>
        </div>
      </section>

      {/* Active 7-Day Recovery Buffer Banner */}
      {state.recoveryBufferLock.active && (
        <section className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-rose-200">
                7-Day Recovery Lock Active ({state.recoveryBufferLock.remainingDays} days remaining)
              </h3>
              <p className="text-xs text-rose-200/90 mt-0.5">
                Triggered by {state.recoveryBufferLock.triggeredByTopic} viva score (
                <span className="font-mono">{state.recoveryBufferLock.triggeredScore}/100</span>{' '}
                &lt; 75). Freshness floors tightened by +
                {state.recoveryBufferLock.freshnessPenaltyBoost}% until rebuilt.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openArenaForArtifact(state.ledger[0]?.id)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-xl hover:bg-rose-500 whitespace-nowrap"
            >
              Retake Viva Defense
            </button>
            <button
              type="button"
              onClick={clearRecoveryLockManualDemo}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-100 bg-white/10 border border-rose-300/35 rounded-xl hover:bg-white/20 whitespace-nowrap"
            >
              <Unlock className="w-3 h-3" aria-hidden="true" />
              <span>Demo Reset Lock</span>
            </button>
          </div>
        </section>
      )}

      {/* Multi-Layered Verification Dashboard */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Attribution Confidence Meter */}
        <section className="xl:col-span-4 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-xl">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-white">
                Trust Confidence Meter
              </h3>
              <span className="font-mono text-xs font-medium text-fuchsia-300">
                {attributionConfidence.bandLabel}
              </span>
            </div>
            <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
              {attributionConfidence.overallScore}
              <span className="text-sm font-normal text-slate-400"> / 100</span>
            </p>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-white/10">
            {[
              { label: 'Multi-Source Evidence Fusion', val: attributionConfidence.breakdown.evidenceFusion },
              { label: 'Memory Freshness Integrity', val: attributionConfidence.breakdown.freshnessIntegrity },
              { label: 'Boss Viva Resilience', val: attributionConfidence.breakdown.arenaResilience },
              { label: 'Net Learning Lift', val: attributionConfidence.breakdown.counterfactualLift },
              { label: 'Numeric Token Identity', val: attributionConfidence.breakdown.numericIdentity },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{row.label}</span>
                  <span className="font-mono text-white tabular-nums">{row.val}%</span>
                </div>
                <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      row.val >= 75
                        ? 'bg-emerald-400'
                        : row.val >= 55
                          ? 'bg-violet-400'
                          : 'bg-rose-400'
                    }`}
                    style={{ width: `${row.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Counterfactual Drift Audit + Evidence Completeness Checklist */}
        <section className="xl:col-span-4 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-5 shadow-xl">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-white">
                Counterfactual Lift Audit
              </h3>
              <span
                className={`text-xs font-semibold ${
                  counterfactualDrift.status === 'Verified Mastery'
                    ? 'text-emerald-300'
                    : counterfactualDrift.status === 'Watchlist'
                      ? 'text-amber-300'
                      : 'text-rose-300'
                }`}
              >
                {counterfactualDrift.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="p-2.5 rounded-xl bg-[#1a1138] border border-white/10">
                <p className="text-[10px] text-slate-400">Observed Gain</p>
                <p className="font-mono text-lg font-bold text-white tabular-nums">
                  +{counterfactualDrift.observedGainPct}%
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#1a1138] border border-white/10">
                <p className="text-[10px] text-slate-400">Baseline Drift</p>
                <p className="font-mono text-lg font-bold text-slate-300 tabular-nums">
                  +{counterfactualDrift.expectedBaselineDriftPct}%
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#1a1138] border border-white/10">
                <p className="text-[10px] text-slate-400">Net Lift</p>
                <p className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                  +{counterfactualDrift.netCausalLiftPct}%
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {counterfactualDrift.explanation} (Memorization risk:{' '}
              <span className="font-mono font-semibold text-white">
                {counterfactualDrift.memorizationRiskScore}/100
              </span>
              )
            </p>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2">
            <h4 className="text-xs font-semibold text-white">
              Multi-Source Proof Checklist (&ge;2 Types)
            </h4>
            <ul className="space-y-1.5">
              {fusionChecklist.map((item) => (
                <li
                  key={item.moduleName}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-slate-300 truncate">{item.moduleName}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] shrink-0">
                    {item.fusionPassed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    )}
                    <span className={item.fusionPassed ? 'text-emerald-300' : 'text-amber-300'}>
                      {item.distinctTypes.length}{' '}
                      {item.distinctTypes.length === 1 ? 'type' : 'types'}
                      {item.hasArena ? ' + Viva' : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Cohort-Velocity Plausibility Benchmark (Dark Recharts) */}
        <section className="xl:col-span-4 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-3 shadow-xl">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-white">
                Pace vs Peer Benchmark
              </h3>
              <span className="font-mono text-[10px] text-amber-300 shrink-0">
                Simulated MVP Model
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Illustrative curve calibrated to {state.profile.baselineMockScore}% baseline &amp;{' '}
              {state.profile.weeklyStudyHours}h/wk.
            </p>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={cohortVelocity} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis domain={[40, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '12px',
                    backgroundColor: '#130c2b',
                    borderColor: 'rgba(192,132,252,0.35)',
                    color: '#f8fafc',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="plausibilityUpperBound"
                  name="Plausibility Upper Band"
                  stroke="none"
                  fill="#7c3aed"
                  fillOpacity={0.22}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="matchedPeerMedian"
                  name="Matched Peer Median"
                  stroke="#38bdf8"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="studentVelocity"
                  name="Your Verified Velocity"
                  stroke="#e879f9"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#e879f9' }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <p className="text-[11px] text-slate-400">
            Fuchsia: Your velocity · Cyan dashed: Peer median · Violet band: Plausibility range
          </p>
        </section>
      </div>

      {/* Interactive SVG Visual Provenance Graph */}
      <section className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Visual Provenance Graph (Proofs &rarr; Bundles &rarr; Claims)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any proof item to highlight every claim that depends on it.
            </p>
          </div>
          {selectedGraphArtifactId && (
            <button
              type="button"
              onClick={() => setSelectedGraphArtifactId(null)}
              className="text-xs text-fuchsia-300 hover:underline self-start sm:self-auto"
            >
              Clear highlight ({selectedGraphArtifactId})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-4 space-y-2">
            <p className="text-[11px] font-medium text-slate-400">1. Proof Vault Items</p>
            {graphArtifacts.map((art) => {
              const fresh = computeArtifactFreshness(
                art,
                state.profile.currentDay,
                state.simulatedDecayDays
              );
              const isSelected = selectedGraphArtifactId === art.id;
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => setSelectedGraphArtifactId(isSelected ? null : art.id)}
                  className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all ${
                    isSelected
                      ? 'rance-cta-gradient text-white border-fuchsia-400/60'
                      : 'bg-[#1a1138]/85 text-slate-200 border-white/10 hover:border-violet-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold">{art.id}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        isSelected
                          ? 'text-white'
                          : fresh < 65
                            ? 'text-rose-300 font-semibold'
                            : 'text-emerald-300'
                      }`}
                    >
                      {fresh}% fresh
                    </span>
                  </div>
                  <p className={`truncate mt-0.5 ${isSelected ? 'text-white/90' : 'text-slate-400'}`}>
                    {art.artifactType} · {art.subjectModule}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="hidden lg:flex lg:col-span-3 items-center justify-center self-stretch">
            <svg
              viewBox="0 0 220 320"
              preserveAspectRatio="none"
              className="w-full h-full min-h-[260px]"
              aria-label="Provenance link topology between artifacts and minimal claim bundles"
            >
              {graphClaims.map((claim, cIdx) => {
                const ev = evaluatedClaims[claim.id];
                const claimCount = Math.max(1, graphClaims.length);
                const targetY = ((cIdx + 0.5) / claimCount) * 290 + 15;
                return graphArtifacts.map((art, aIdx) => {
                  const isLinked = claim.linkedArtifactIds.includes(art.id);
                  if (!isLinked) return null;
                  const artCount = Math.max(1, graphArtifacts.length);
                  const sourceY = ((aIdx + 0.5) / artCount) * 290 + 15;
                  const inMinimal = ev?.minimalBundleIds.includes(art.id);
                  const highlighted =
                    !selectedGraphArtifactId || selectedGraphArtifactId === art.id;
                  const strokeColor = !ev?.isExportable
                    ? '#fb7185'
                    : inMinimal
                      ? '#34d399'
                      : '#94a3b8';

                  return (
                    <path
                      key={`${art.id}-${claim.id}`}
                      d={`M 4 ${sourceY} C 95 ${sourceY}, 125 ${targetY}, 216 ${targetY}`}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={highlighted && inMinimal ? 2.4 : 1.3}
                      strokeOpacity={highlighted ? 0.92 : 0.18}
                      strokeDasharray={inMinimal ? undefined : '4 3'}
                    />
                  );
                });
              })}
            </svg>
          </div>

          <div className="lg:col-span-5 space-y-2.5">
            <p className="text-[11px] font-medium text-slate-400">
              2. Minimal Bundles &rarr; Exportable Claims
            </p>
            {graphClaims.map((claim) => {
              const ev = evaluatedClaims[claim.id];
              const dependsOnSelected =
                selectedGraphArtifactId !== null &&
                claim.linkedArtifactIds.includes(selectedGraphArtifactId);

              return (
                <div
                  key={claim.id}
                  className={`p-3 rounded-xl border text-xs transition-colors ${
                    dependsOnSelected
                      ? 'bg-fuchsia-500/15 border-fuchsia-400/50'
                      : 'bg-[#1a1138]/85 border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-white truncate">{claim.title}</p>
                    {ev && <ModeBadge mode={ev.resolvedMode} />}
                  </div>
                  <p className="font-mono text-[11px] text-slate-400 mt-1">
                    Bundle: {ev?.minimalBundleIds.join(', ') || 'None'} · Score:{' '}
                    {ev?.minimalEvidenceScore ?? 0}/100
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filterable Proof Vault Table */}
      <section className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Verified Proof Vault Records
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Timestamped evidence with verified numbers and live freshness scores.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <label htmlFor="ledger-search" className="sr-only">
                Search ledger artifacts
              </label>
              <input
                id="ledger-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, token, topic..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#0b061c] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:border-fuchsia-400"
              />
            </div>

            <label htmlFor="ledger-subject-filter" className="sr-only">
              Filter by syllabus subject
            </label>
            <select
              id="ledger-subject-filter"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#0b061c] text-white border border-white/15 rounded-xl"
            >
              <option value="ALL">All Modules</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <label htmlFor="ledger-type-filter" className="sr-only">
              Filter by artifact type
            </label>
            <select
              id="ledger-type-filter"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#0b061c] text-white border border-white/15 rounded-xl"
            >
              <option value="ALL">All Proof Types</option>
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-[#130c2b]/95 border border-white/10 rounded-2xl overflow-hidden shadow-xl">
          {filteredLedger.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-white">
                No Proof Vault records match the current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubjectFilter('ALL');
                  setTypeFilter('ALL');
                  setSearchQuery('');
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-white/10 rounded-xl hover:bg-white/20"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-[#1a1138]/85 text-[11px] font-medium text-slate-400">
                    <th className="py-3 px-4">ID &amp; Title</th>
                    <th className="py-3 px-4">Subject &amp; Type</th>
                    <th className="py-3 px-4">Verified Tokens</th>
                    <th className="py-3 px-4 text-right">XP</th>
                    <th className="py-3 px-4 text-right">Age</th>
                    <th className="py-3 px-4 text-right">Freshness</th>
                    <th className="py-3 px-4 text-right">Defense</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-xs">
                  {filteredLedger.map((art) => {
                    const age = computeArtifactAgeDays(
                      art,
                      state.profile.currentDay,
                      state.simulatedDecayDays
                    );
                    const fresh = computeArtifactFreshness(
                      art,
                      state.profile.currentDay,
                      state.simulatedDecayDays
                    );
                    const xpEarned = getArtifactXpValue(art);
                    return (
                      <tr key={art.id} className="hover:bg-white/[0.04]">
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono font-semibold text-fuchsia-300">{art.id}</span>
                            <span className="font-medium text-white truncate">{art.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {art.summary}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-slate-100 font-medium">{art.subjectModule}</p>
                          <p className="text-[11px] text-slate-400">{art.artifactType}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-violet-200">
                          {art.verifiedTokens.join(' · ')}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-fuchsia-300 tabular-nums">
                          +{xpEarned} XP
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                          {age}d
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-mono font-semibold tabular-nums ${
                            fresh >= 80
                              ? 'text-emerald-300'
                              : fresh >= 60
                                ? 'text-sky-300'
                                : 'text-rose-300'
                          }`}
                        >
                          {fresh}%
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openArenaForArtifact(art.id)}
                            className="px-2.5 py-1 text-[11px] font-medium text-amber-200 bg-amber-500/15 border border-amber-400/30 rounded-lg hover:bg-amber-500/25 whitespace-nowrap"
                          >
                            Boss Viva
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
