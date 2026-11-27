import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  OUTCOME_CORRELATION_DATA,
  VERIFIED_MARKETPLACE_LISTINGS,
} from '../data/seedData';
import {
  computeOutcomeAdjustedBand,
  evaluateMarketplaceListingGate,
} from '../lib/verificationEngine';
import { ModeBadge } from './ModeBadge';
import type { ClaimMode } from '../types';

export function MarketplaceNetworkView() {
  const {
    state,
    evaluatedClaims,
    attributionConfidence,
    counterfactualDrift,
    predictiveMilestones,
    updateMarketplaceConsent,
    setOutcomeNetworkOptIn,
    setSelectedOutcomeClass,
    showToast,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [desiredListingMode, setDesiredListingMode] =
    useState<Exclude<ClaimMode, 'Blocked'>>('Proven');
  const [publishedSelfListing, setPublishedSelfListing] = useState(false);

  const listingGate = useMemo(
    () =>
      evaluateMarketplaceListingGate(
        state.marketplaceConsent,
        desiredListingMode,
        state.claims,
        evaluatedClaims,
        attributionConfidence,
        counterfactualDrift,
        state.recoveryBufferLock
      ),
    [
      state.marketplaceConsent,
      desiredListingMode,
      state.claims,
      evaluatedClaims,
      attributionConfidence,
      counterfactualDrift,
      state.recoveryBufferLock,
    ]
  );

  const filteredMarketplace = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return VERIFIED_MARKETPLACE_LISTINGS.filter((item) => {
      if (!q) return true;
      const hay = `${item.candidateAlias} ${item.majorOrRole} ${item.trackLabel} ${item.verifiedHighlights.join(' ')} ${item.targetOpportunities.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [searchTerm]);

  const outcomeClasses = Object.keys(OUTCOME_CORRELATION_DATA);
  const activeCorrelationSeries =
    OUTCOME_CORRELATION_DATA[state.selectedOutcomeClass] ||
    OUTCOME_CORRELATION_DATA[outcomeClasses[0]];

  const basePhaseBand = state.profile.roadmapPhases[1]?.baseProbabilityBand || [72, 82];
  const closedLoopPreview = computeOutcomeAdjustedBand(
    basePhaseBand,
    state.outcomeNetworkOptIn,
    attributionConfidence,
    state.simulatedDecayDays
  );

  const handlePublishListing = () => {
    if (!listingGate.eligible) return;
    setPublishedSelfListing(true);
    showToast(`Published verified ${desiredListingMode} showcase pack.`);
  };

  return (
    <div className="space-y-8">
      {/* SECTION A: Verified Trajectory Showcase */}
      <section className="space-y-5">
        <div className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <p className="text-xs font-mono text-fuchsia-300">
                Consent-Gated Discovery · Strict Proof Vault Rules
              </p>
              <h2 className="font-display text-xl font-bold text-white">
                Community Showcase &amp; Verified Profiles
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Choose what anonymized proof signals colleges, scholarships, or mentors can see.
              </p>
            </div>
            <ModeBadge mode={listingGate.highestAllowedMode} size="md" prefix="Your Ceiling" />
          </div>

          {/* Consent Toggles */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/10">
            {[
              {
                key: 'anonymizedTrajectory' as const,
                title: 'Anonymized Study Trajectory',
                desc: 'Share freshness curves, XP velocity, and proof diversity without personal info.',
              },
              {
                key: 'opportunityClaimPacks' as const,
                title: 'Verified Claim Packs',
                desc: 'Allow verified token-matched packs to appear in partner college/scholarship search.',
              },
              {
                key: 'recruiterMentorIntros' as const,
                title: 'College / Scholarship / Mentor Intros',
                desc: 'Opt into double-blind outreach when your verified pack fits a program.',
              },
            ].map((toggle) => {
              const enabled = state.marketplaceConsent[toggle.key];
              return (
                <div
                  key={toggle.key}
                  className="p-4 rounded-xl border border-white/10 bg-[#1a1138]/80 flex flex-col justify-between gap-3"
                >
                  <div>
                    <h3 className="text-xs font-semibold text-white">{toggle.title}</h3>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{toggle.desc}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="font-mono text-[11px] text-slate-400">
                      {enabled ? 'Opted In' : 'Opted Out'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`Toggle ${toggle.title}`}
                      onClick={() => {
                        updateMarketplaceConsent(toggle.key, !enabled);
                        setPublishedSelfListing(false);
                      }}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        enabled ? 'bg-fuchsia-500' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          enabled ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Listing Gate Check */}
          <div className="p-4 rounded-xl bg-[#0b061c] border border-white/10 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold text-white">
                  Live Listing Gate Check
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Try requesting a tier higher than your ceiling (
                  <span className="font-mono font-medium text-fuchsia-300">
                    {listingGate.highestAllowedMode}
                  </span>
                  ) to test blocking.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label htmlFor="listing-tier-select" className="sr-only">
                  Requested Listing Tier
                </label>
                <select
                  id="listing-tier-select"
                  value={desiredListingMode}
                  onChange={(e) => {
                    setDesiredListingMode(e.target.value as Exclude<ClaimMode, 'Blocked'>);
                    setPublishedSelfListing(false);
                  }}
                  className="px-2.5 py-2 text-xs bg-[#130c2b] text-white border border-white/15 rounded-xl"
                >
                  <option value="Observable">Request Tier: Starter</option>
                  <option value="Likely">Request Tier: Good</option>
                  <option value="Causal">Request Tier: Strong</option>
                  <option value="Proven">Request Tier: Verified</option>
                </select>

                <button
                  type="button"
                  disabled={!listingGate.eligible}
                  onClick={handlePublishListing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {listingGate.eligible ? (
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{publishedSelfListing ? 'Listed in Showcase' : 'Publish Verified Pack'}</span>
                </button>
              </div>
            </div>

            {!listingGate.eligible ? (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Listing Blocked by Proof Vault Gate</span>
                </div>
                {listingGate.reasons.map((r, i) => (
                  <p key={i}>• {r}</p>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {publishedSelfListing
                    ? `Your anonymized ${desiredListingMode} showcase is live below.`
                    : `All gates satisfied (up to ${listingGate.highestAllowedMode}). Ready to publish.`}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Sample Profiles */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Sample Reference Profiles (Early MVP Preview)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Founding cohort is launching now — sample profiles show how verified packs appear.
              </p>
            </div>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <label htmlFor="marketplace-search" className="sr-only">
                Search showcase profiles
              </label>
              <input
                id="marketplace-search"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search major, opportunity..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#0b061c] text-white placeholder:text-slate-500 border border-white/15 rounded-xl w-64 max-w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {publishedSelfListing && listingGate.eligible && (
              <div className="bg-[#170f35] border border-emerald-400/45 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-emerald-300">
                      Your Live Anonymized Listing · Day {state.profile.currentDay}
                    </p>
                    <h4 className="font-display text-sm font-semibold text-white mt-0.5">
                      You ({state.profile.intendedMajorOrRole})
                    </h4>
                  </div>
                  <ModeBadge mode={desiredListingMode} />
                </div>
                <p className="font-mono text-[11px] text-slate-300">
                  Trust: {attributionConfidence.overallScore}/100 · Freshness:{' '}
                  {attributionConfidence.breakdown.freshnessIntegrity}% · Drift:{' '}
                  {counterfactualDrift.status}
                </p>
                <p className="text-xs text-slate-300">
                  Targets: {state.profile.targetCollegesOrRoles.join(' · ')}
                </p>
              </div>
            )}

            {filteredMarketplace.map((listing) => (
              <div
                key={listing.id}
                className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-400">
                      {listing.trackLabel} · Day {listing.dayCount}
                    </p>
                    <h4 className="font-display text-sm font-semibold text-white mt-0.5">
                      {listing.candidateAlias}
                    </h4>
                  </div>
                  <ModeBadge mode={listing.claimMode} />
                </div>

                <div className="grid grid-cols-4 gap-2 py-2.5 border-y border-white/10 font-mono text-[11px]">
                  <div>
                    <span className="block font-sans text-[10px] text-slate-400">Fusion</span>
                    <span className="font-semibold text-white">
                      {listing.evidenceFusionCount} types
                    </span>
                  </div>
                  <div>
                    <span className="block font-sans text-[10px] text-slate-400">Freshness</span>
                    <span className="font-semibold text-emerald-300">{listing.avgFreshnessPct}%</span>
                  </div>
                  <div>
                    <span className="block font-sans text-[10px] text-slate-400">Trust</span>
                    <span className="font-semibold text-white">
                      {listing.attributionConfidence}/100
                    </span>
                  </div>
                  <div>
                    <span className="block font-sans text-[10px] text-slate-400">Viva Avg</span>
                    <span className="font-semibold text-fuchsia-300">
                      {listing.arenaResilienceAvg}%
                    </span>
                  </div>
                </div>

                <ul className="space-y-1 text-xs text-slate-300">
                  {listing.verifiedHighlights.map((h, i) => (
                    <li key={i}>• {h}</li>
                  ))}
                </ul>

                <p className="text-[11px] text-slate-400 pt-1">
                  Aligned Targets: {listing.targetOpportunities.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION B: Outcome Correlation Network (Dark Recharts) */}
      <section className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-6 space-y-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-mono text-amber-300">
              Early MVP Simulated Priors · Calibrating as Founding Cohort Grows
            </p>
            <h2 className="font-display text-xl font-bold text-white">
              Outcome Correlation Benchmarks
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Shows how Proof Vault signals map to admissions, honors GPAs, and upcoming Job Prep
              tracks.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 p-3 rounded-xl bg-[#1a1138] border border-white/10">
            <div className="text-xs">
              <p className="font-semibold text-white">Anonymized Signals</p>
              <p className="text-[11px] text-slate-400">
                {state.outcomeNetworkOptIn ? 'Active — tuning bands' : 'Paused — base bands'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.outcomeNetworkOptIn}
              aria-label="Toggle Outcome Correlation Network opt-in"
              onClick={() => setOutcomeNetworkOptIn(!state.outcomeNetworkOptIn)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                state.outcomeNetworkOptIn ? 'bg-fuchsia-500' : 'bg-white/15'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  state.outcomeNetworkOptIn ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-start gap-2.5 text-xs text-slate-200">
          <ShieldCheck className="w-4 h-4 text-fuchsia-300 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong className="text-white">Integrity Guardrail:</strong> Benchmarks tune forecast
            ranges only — they never bypass Proof Vault verification or Token Identity rules.
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="outcome-class-select" className="text-xs font-semibold text-white">
                Target Outcome Benchmark
              </label>
              <select
                id="outcome-class-select"
                value={state.selectedOutcomeClass}
                onChange={(e) => setSelectedOutcomeClass(e.target.value)}
                className="px-3 py-1.5 text-xs bg-[#0b061c] text-white border border-white/15 rounded-xl"
              >
                {outcomeClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeCorrelationSeries}
                  margin={{ top: 10, right: 12, left: -16, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="feature" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '12px',
                      backgroundColor: '#130c2b',
                      borderColor: 'rgba(192,132,252,0.35)',
                      color: '#f8fafc',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                  <Bar
                    dataKey="studentPercentile"
                    name="Your Proof Percentile"
                    fill="#c084fc"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="admittedCohortMedian"
                    name="Successful Outcome Median"
                    fill="#34d399"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/10">
              {activeCorrelationSeries.map((pt) => (
                <div key={pt.feature} className="text-xs">
                  <p className="text-slate-400 truncate">{pt.feature}</p>
                  <p className="font-mono font-semibold text-white mt-0.5">
                    r = {pt.correlationR.toFixed(2)} · {pt.impactWeightPct}% wt
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-5 space-y-4 p-4 rounded-2xl border border-white/10 bg-[#1a1138]/80">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-white">
                Closed-Loop Forecast Calibration
              </p>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-2xl font-bold text-white tabular-nums">
                  {closedLoopPreview.band[0]}%–{closedLoopPreview.band[1]}%
                </span>
                <span className="font-mono text-xs text-fuchsia-300 font-medium">
                  {closedLoopPreview.deltaPct >= 0
                    ? `+${closedLoopPreview.deltaPct}%`
                    : `${closedLoopPreview.deltaPct}%`}{' '}
                  vs base ({basePhaseBand[0]}%–{basePhaseBand[1]}%)
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Adjustments sync immediately back to Dashboard forecast bands.
              </p>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <p className="text-xs font-semibold text-white">
                Highest-Impact Next Milestones
              </p>
              <ol className="space-y-2 text-xs">
                {predictiveMilestones.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-2">
                    <span
                      className={
                        m.completed ? 'text-slate-500 line-through' : 'text-slate-100 font-medium'
                      }
                    >
                      {m.sequence}. {m.title}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-300 shrink-0 tabular-nums">
                      +{m.predictedLiftPct}%
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
