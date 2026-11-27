import { useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  Briefcase,
  CheckCircle2,
  Loader2,
  MessageSquareHeart,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { generateCalibratedRewrite } from '../services/geminiService';
import { ModeBadge } from './ModeBadge';
import type { EvaluatedOpportunityRequirement, OpportunityCategory } from '../types';

export function OpportunitySimulatorView() {
  const { state, evaluatedOpportunities, saveOpportunityRewrite, showToast, openMentorWithPrompt } =
    useApp();
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | OpportunityCategory>('ALL');
  const [rewritingKey, setRewritingKey] = useState<string | null>(null);
  const [rewriteError, setRewriteError] = useState<{ key: string; message: string } | null>(null);

  const categories = Array.from(
    new Set(evaluatedOpportunities.map((o) => o.opportunity.category))
  );

  const filtered = evaluatedOpportunities.filter(
    (item) => categoryFilter === 'ALL' || item.opportunity.category === categoryFilter
  );

  const handleRewrite = async (
    opportunityId: string,
    opportunityName: string,
    evalReq: EvaluatedOpportunityRequirement,
    forceLocal = false
  ) => {
    const key = `${opportunityId}:${evalReq.requirement.id}`;
    setRewriteError(null);
    setRewritingKey(key);

    const bundleArtifacts = state.ledger.filter((a) =>
      evalReq.minimalBundleIds.includes(a.id)
    );

    const res = await generateCalibratedRewrite({
      opportunityName,
      requirementLabel: evalReq.requirement.label,
      originalText: evalReq.requirement.sampleClaimText,
      resolvedMode: evalReq.resolvedMode,
      bundleArtifacts,
      forceLocal,
    });

    setRewritingKey(null);

    if (res.errorMessage && !forceLocal) {
      setRewriteError({ key, message: res.errorMessage });
      return;
    }

    saveOpportunityRewrite(opportunityId, evalReq.requirement.id, res.calibratedRewrite);
    showToast(`Saved calibrated rewrite (${evalReq.resolvedMode}) for ${evalReq.requirement.label}.`);
  };

  return (
    <div className="space-y-8">
      {/* Header & Category Filter */}
      <section className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-xl">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-mono text-fuchsia-300">
            Live Opportunity Graph · Auto-Calibrated Claim Strength
          </p>
          <h2 className="font-display text-xl font-bold text-white">
            Goals, College Fit &amp; Job Prep Simulator
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Compare your Proof Vault against target colleges, scholarships, research labs, and
            internships.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0b061c] border border-white/10 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              categoryFilter === 'ALL'
                ? 'rance-cta-gradient text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            All ({evaluatedOpportunities.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'rance-cta-gradient text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Honest Roadmap Banner */}
      <section className="bg-gradient-to-r from-violet-600/20 via-fuchsia-600/15 to-[#130c2b] border border-fuchsia-400/30 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl rance-cta-gradient flex items-center justify-center shrink-0 mt-0.5">
            <Briefcase className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <div className="text-xs leading-relaxed text-slate-200">
            <p className="font-semibold text-white">
              Job Prep Rolling Out Next · 100% Free Early MVP Today
            </p>
            <p className="mt-0.5 text-slate-300">
              Stack verified proof for college &amp; exams today — every Proof Vault item carries
              straight into our upcoming technical interview &amp; Job Prep tracks.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            openMentorWithPrompt(
              'How do the proofs I build for college today carry over when Job Prep rolls out?'
            )
          }
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/35 rounded-xl hover:bg-fuchsia-500/25 whitespace-nowrap shrink-0"
        >
          <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ask AI Mentor</span>
        </button>
      </section>

      {/* Opportunity Cards */}
      <div className="space-y-5">
        {filtered.map((item) => {
          const { opportunity, fitScore, readyCount, downshiftedCount, withheldCount, overallPackMode } =
            item;

          return (
            <article
              key={opportunity.id}
              className="bg-[#130c2b]/95 border border-white/10 rounded-2xl overflow-hidden shadow-xl"
            >
              <div className="p-5 border-b border-white/10 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold text-violet-200">{opportunity.organization}</span>
                    <span aria-hidden="true">·</span>
                    <span>{opportunity.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{opportunity.deadlineLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{opportunity.weeklyRefreshLabel}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {opportunity.name}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{opportunity.description}</p>
                </div>

                <div className="flex items-center gap-5 shrink-0">
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">Verified Fit Score</p>
                    <p className="font-mono text-2xl font-bold text-white tabular-nums">
                      {fitScore}%
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {readyCount} ready · {downshiftedCount} downshifted · {withheldCount} locked
                    </p>
                  </div>
                  <ModeBadge mode={overallPackMode} size="md" prefix="Pack" />
                </div>
              </div>

              <div className="divide-y divide-white/10">
                {item.evaluatedRequirements.map((evReq) => {
                  const key = `${opportunity.id}:${evReq.requirement.id}`;
                  const isRewriting = rewritingKey === key;
                  const errForKey = rewriteError?.key === key ? rewriteError.message : null;

                  return (
                    <div key={evReq.requirement.id} className="p-5 space-y-3">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-semibold text-white">
                              {evReq.requirement.label}
                            </h4>
                            <span className="text-xs text-slate-500">·</span>
                            <span className="text-xs text-violet-200">
                              {evReq.requirement.subjectModule}
                            </span>
                            <span className="text-xs text-slate-500">·</span>
                            <span className="font-mono text-[11px] text-slate-400">
                              Window &le;{evReq.requirement.freshnessWindowDays}d
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Expected proofs: {evReq.requirement.requiredArtifactTypes.join(' · ')}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <ModeBadge mode={evReq.requirement.expectedMode} prefix="Target" />
                          {evReq.status !== 'Ready' && (
                            <ArrowDownRight className="w-4 h-4 text-amber-400" aria-hidden="true" />
                          )}
                          <ModeBadge mode={evReq.resolvedMode} prefix="Allowed" />
                        </div>
                      </div>

                      {evReq.status === 'Ready' ? (
                        <div className="flex items-center gap-2 text-xs text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Supported at full {evReq.requirement.expectedMode} strength by bundle:{' '}
                            <span className="font-mono">{evReq.minimalBundleIds.join(', ')}</span>
                          </span>
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 space-y-1.5">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            <span>
                              {evReq.status === 'Withheld'
                                ? 'Claim Automatically Withheld (Locked)'
                                : `Auto-Calibrated (${evReq.requirement.expectedMode} → ${evReq.resolvedMode})`}
                            </span>
                          </div>
                          {evReq.missingArtifacts.length > 0 && (
                            <p>
                              Missing fresh proofs:{' '}
                              <span className="font-medium text-white">
                                {evReq.missingArtifacts.join(', ')}
                              </span>
                            </p>
                          )}
                          {evReq.gapClosureAlternatives.map((alt, idx) => (
                            <p key={idx} className="text-slate-200">
                              &rarr; Next step: {alt}
                            </p>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-1">
                        <div className="flex-1 p-3 rounded-xl bg-[#0b061c] border border-white/10 text-xs text-slate-200 leading-relaxed">
                          <span className="block text-[11px] font-medium text-slate-400 mb-1">
                            {evReq.calibratedCopy
                              ? `Calibrated AI Rewrite (${evReq.resolvedMode})`
                              : 'Baseline Opportunity Claim Copy'}
                          </span>
                          {evReq.calibratedCopy || evReq.requirement.sampleClaimText}
                        </div>

                        <button
                          type="button"
                          disabled={isRewriting}
                          onClick={() =>
                            handleRewrite(opportunity.id, opportunity.name, evReq, false)
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-white/10 border border-white/15 rounded-xl hover:bg-white/15 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {isRewriting ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Calibrating...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
                              <span>AI Rewrite ({evReq.resolvedMode})</span>
                            </>
                          )}
                        </button>
                      </div>

                      {errForKey && (
                        <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{errForKey}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleRewrite(opportunity.id, opportunity.name, evReq, true)
                            }
                            className="px-2.5 py-1 rounded-lg rance-cta-gradient text-white font-medium"
                          >
                            Apply Local Calibration
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
