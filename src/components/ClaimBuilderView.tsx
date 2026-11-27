import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Loader2,
  Lock,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { generateCitedClaim } from '../services/geminiService';
import { ModeBadge } from './ModeBadge';
import type { ClaimFormat, ClaimMode } from '../types';

export function ClaimBuilderView() {
  const {
    state,
    evaluatedClaims,
    exportGate,
    attributionConfidence,
    counterfactualDrift,
    addClaim,
    updateClaimText,
    updateClaimTargetMode,
    toggleClaimIncludeInExport,
    toggleClaimArtifactLink,
    deleteClaim,
    showToast,
  } = useApp();

  const [draftFormat, setDraftFormat] = useState<ClaimFormat>('College Activity');
  const [draftMode, setDraftMode] = useState<Exclude<ClaimMode, 'Blocked'>>('Causal');
  const [draftSubject, setDraftSubject] = useState<string>(
    state.profile.syllabusModules[0]?.name || ''
  );
  const [selectedArtIds, setSelectedArtIds] = useState<string[]>(
    state.ledger.slice(0, 2).map((a) => a.id)
  );
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [copiedPack, setCopiedPack] = useState(false);

  const toggleDraftArt = (id: string) => {
    setSelectedArtIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerateClaim = async (forceLocal = false) => {
    const chosenArtifacts = state.ledger.filter((a) => selectedArtIds.includes(a.id));
    if (chosenArtifacts.length === 0) {
      setDraftError('Select at least one Proof Vault record to ground the new claim.');
      return;
    }

    setDraftError(null);
    setDraftLoading(true);
    const res = await generateCitedClaim({
      format: draftFormat,
      targetMode: draftMode,
      subjectModule: draftSubject || chosenArtifacts[0].subjectModule,
      artifacts: chosenArtifacts,
      forceLocal,
    });
    setDraftLoading(false);

    if (res.errorMessage && !forceLocal) {
      setDraftError(res.errorMessage);
      return;
    }

    addClaim({
      title: res.title,
      format: draftFormat,
      targetMode: draftMode,
      subjectModule: draftSubject || chosenArtifacts[0].subjectModule,
      text: res.claimText,
      linkedArtifactIds: chosenArtifacts.map((a) => a.id),
      includeInExport: true,
    });
  };

  const includedClaims = state.claims.filter((c) => c.includeInExport);

  const buildPlainExportText = () => {
    const lines: string[] = [
      `RANCE — VERIFIED COLLEGE & RESUME CLAIM PACK`,
      `Student: ${state.profile.studentName} | Track: ${state.profile.intendedMajorOrRole} | Day ${state.profile.currentDay}/${state.profile.totalDays}`,
      `Trust Confidence: ${attributionConfidence.overallScore}/100 (${attributionConfidence.bandLabel}) | Net Learning Lift: +${counterfactualDrift.netCausalLiftPct}%`,
      ``,
      `VERIFIED CLAIMS:`,
    ];
    for (const c of includedClaims) {
      const ev = evaluatedClaims[c.id];
      lines.push(
        `- [${ev?.resolvedMode}] (${c.format}) ${c.title}: ${c.text}`,
        `  Minimal Evidence Bundle: ${ev?.minimalBundleIds.join(', ')} | Minimal Score: ${ev?.minimalEvidenceScore}/100 | Tokens Verified: ${ev?.numericAudit.matchedTokens.map((m) => `${m.token}@${m.artifactId}`).join(', ') || 'None'}`
      );
    }
    lines.push(
      ``,
      `TRANSPARENCY BLOCK:`,
      `- Multi-Source Fusion: ${attributionConfidence.breakdown.evidenceFusion}%`,
      `- Memory Freshness: ${attributionConfidence.breakdown.freshnessIntegrity}%`,
      `- Boss Viva Resilience: ${attributionConfidence.breakdown.arenaResilience}%`,
      `- Token-Level Numeric Identity: ${attributionConfidence.breakdown.numericIdentity}%`
    );
    return lines.join('\n');
  };

  const handleCopyExport = () => {
    navigator.clipboard?.writeText(buildPlainExportText());
    setCopiedPack(true);
    showToast('Copied verified Rance claim pack to clipboard.');
    setTimeout(() => setCopiedPack(false), 2000);
  };

  const handleDownloadExport = () => {
    const blob = new Blob([buildPlainExportText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.profile.studentName.toLowerCase().replace(/\s+/g, '-')}-rance-claim-pack.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded verified Rance claim pack.');
  };

  return (
    <div className="space-y-8">
      {/* Hard Export Gate Banner */}
      <section className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 shadow-xl">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-mono text-fuchsia-300">
            Token-Level Numeric Identity Enforcer · Hard Export Gate
          </p>
          <h2 className="font-display text-xl font-bold text-white">
            Resume &amp; College Claim Pack
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Every number in your college activities, essays, or resume bullets must match your
            Proof Vault verbatim to unlock export.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <div className="px-3.5 py-2 rounded-xl border border-white/10 bg-[#1a1138] text-xs">
            <span className="text-slate-400">Export Pack: </span>
            <span
              className={`font-mono font-semibold ${
                exportGate.canExport ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {exportGate.canExport
                ? `UNLOCKED (${exportGate.passingCount}/${exportGate.includedCount})`
                : `BLOCKED (${exportGate.passingCount}/${exportGate.includedCount})`}
            </span>
          </div>

          <button
            type="button"
            disabled={!exportGate.canExport}
            onClick={() => setExportModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rance-cta-gradient rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-all whitespace-nowrap"
          >
            {exportGate.canExport ? (
              <FileCheck2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Export Verified Pack</span>
          </button>
        </div>
      </section>

      {/* Active Blocking Reasons */}
      {!exportGate.canExport && exportGate.blockingSummary.length > 0 && (
        <section
          aria-live="polite"
          className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/35 space-y-2"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-200">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Hard Export Gate Blocked — Resolve Before Publishing</span>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-rose-200/90">
            {exportGate.blockingSummary.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Evidence-to-Claim Draft Generator */}
      <section className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Evidence-to-Claim Draft Generator
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Select verified Proof Vault items to draft a token-locked college activity, essay block,
            or resume bullet.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="claim-format-select" className="block text-xs font-medium text-slate-200 mb-1">
              Claim Format
            </label>
            <select
              id="claim-format-select"
              value={draftFormat}
              onChange={(e) => setDraftFormat(e.target.value as ClaimFormat)}
              className="w-full px-3 py-2 text-xs bg-[#0b061c] text-white border border-white/15 rounded-xl"
            >
              <option value="College Activity">College Activity Description</option>
              <option value="Essay Evidence">Admissions Essay Evidence Block</option>
              <option value="Scholarship Statement">Scholarship Statement</option>
              <option value="ATS Resume Bullet">ATS Academic / Technical Resume Bullet</option>
            </select>
          </div>

          <div>
            <label htmlFor="claim-mode-select" className="block text-xs font-medium text-slate-200 mb-1">
              Target Strength
            </label>
            <select
              id="claim-mode-select"
              value={draftMode}
              onChange={(e) => setDraftMode(e.target.value as Exclude<ClaimMode, 'Blocked'>)}
              className="w-full px-3 py-2 text-xs bg-[#0b061c] text-white border border-white/15 rounded-xl"
            >
              <option value="Observable">Starter (Observable)</option>
              <option value="Likely">Good (Likely)</option>
              <option value="Causal">Strong (Causal)</option>
              <option value="Proven">Verified (Proven)</option>
            </select>
          </div>

          <div>
            <label htmlFor="claim-subject-select" className="block text-xs font-medium text-slate-200 mb-1">
              Subject
            </label>
            <select
              id="claim-subject-select"
              value={draftSubject}
              onChange={(e) => setDraftSubject(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#0b061c] text-white border border-white/15 rounded-xl"
            >
              {state.profile.syllabusModules.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-200">
            Select Grounding Proofs ({selectedArtIds.length} selected)
          </p>
          <div className="flex flex-wrap gap-2">
            {state.ledger.map((art) => {
              const selected = selectedArtIds.includes(art.id);
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => toggleDraftArt(art.id)}
                  className={`px-2.5 py-1.5 text-xs rounded-xl border transition-all ${
                    selected
                      ? 'rance-cta-gradient text-white border-fuchsia-400/60'
                      : 'bg-[#1a1138] text-slate-300 border-white/10 hover:border-violet-400/40'
                  }`}
                >
                  <span className="font-mono font-semibold">{art.id}</span> · {art.artifactType} (
                  {art.verifiedTokens[0] || `${art.scorePct}%`})
                </button>
              );
            })}
          </div>
        </div>

        {draftError && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{draftError}</span>
            </div>
            <button
              type="button"
              onClick={() => handleGenerateClaim(true)}
              className="px-3 py-1 rounded-lg rance-cta-gradient text-white font-medium"
            >
              Draft Locally
            </button>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={draftLoading}
            onClick={() => handleGenerateClaim(false)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl disabled:opacity-60"
          >
            {draftLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Drafting Cited Claim...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Draft Cited Claim with AI</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Active Claims Workbench */}
      <section className="space-y-4">
        <h3 className="font-display text-base font-semibold text-white">
          Claim Verification Workbench ({state.claims.length} Claims)
        </h3>

        {state.claims.map((claim) => {
          const ev = evaluatedClaims[claim.id];
          if (!ev) return null;

          return (
            <article
              key={claim.id}
              className={`bg-[#130c2b]/95 border rounded-2xl p-5 space-y-4 shadow-xl ${
                !ev.numericAudit.passed
                  ? 'border-rose-400/55'
                  : !ev.isExportable
                    ? 'border-amber-400/45'
                    : 'border-white/10'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono font-semibold text-fuchsia-300">{claim.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{claim.format}</span>
                    <span aria-hidden="true">·</span>
                    <span>{claim.subjectModule}</span>
                  </div>
                  <h4 className="font-display text-base font-semibold text-white">
                    {claim.title}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <span className="font-mono text-xs text-slate-200 bg-[#1a1138] border border-white/10 px-2.5 py-1 rounded-lg tabular-nums">
                    Score: {ev.minimalEvidenceScore}/100
                  </span>

                  <ModeBadge mode={ev.resolvedMode} size="md" prefix="Status" />

                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer select-none px-2.5 py-1 rounded-lg border border-white/10 bg-[#1a1138] hover:border-violet-400/40">
                    <input
                      type="checkbox"
                      checked={claim.includeInExport}
                      onChange={() => toggleClaimIncludeInExport(claim.id)}
                      className="accent-fuchsia-500"
                    />
                    <span>Include</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => deleteClaim(claim.id)}
                    aria-label={`Delete claim ${claim.title}`}
                    className="p-1.5 text-slate-400 hover:text-rose-300 rounded-lg hover:bg-rose-500/15"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor={`claim-text-${claim.id}`} className="text-xs font-medium text-slate-300">
                    Claim Copy (change any number to test live Token Identity checking)
                  </label>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400">Target:</span>
                    <select
                      aria-label={`Target Claim Mode for ${claim.title}`}
                      value={claim.targetMode}
                      onChange={(e) =>
                        updateClaimTargetMode(
                          claim.id,
                          e.target.value as Exclude<ClaimMode, 'Blocked'>
                        )
                      }
                      className="px-2 py-1 text-xs border border-white/15 rounded-lg bg-[#0b061c] text-white"
                    >
                      <option value="Observable">Observable</option>
                      <option value="Likely">Likely</option>
                      <option value="Causal">Causal</option>
                      <option value="Proven">Proven</option>
                    </select>
                  </div>
                </div>

                <textarea
                  id={`claim-text-${claim.id}`}
                  rows={2}
                  value={claim.text}
                  onChange={(e) => updateClaimText(claim.id, e.target.value)}
                  className={`w-full px-3 py-2 text-sm rounded-xl border text-white focus:outline-none focus:ring-2 ${
                    !ev.numericAudit.passed
                      ? 'border-rose-400/60 bg-rose-950/30 focus:ring-rose-500/25'
                      : 'border-white/15 bg-[#0b061c] focus:ring-fuchsia-500/25 focus:border-fuchsia-400'
                  }`}
                />
              </div>

              {/* Token Audit Strip */}
              <div className="p-3 rounded-xl bg-[#1a1138]/90 border border-white/10 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-white">Numeric Token Audit</span>
                  {ev.numericAudit.passed ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>All {ev.numericAudit.extractedTokens.length} tokens verified</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Unverified numbers: {ev.numericAudit.violatedTokens.join(', ')}
                      </span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
                  {ev.numericAudit.matchedTokens.map((m) => (
                    <span key={`${m.token}-${m.artifactId}`} className="text-emerald-300">
                      ✓ {m.token} &larr; {m.artifactId}
                    </span>
                  ))}
                  {ev.numericAudit.violatedTokens.map((v) => (
                    <span key={v} className="text-rose-300 font-semibold">
                      ✕ {v} (not in linked proofs)
                    </span>
                  ))}
                </div>
              </div>

              {/* Minimal Bundle & Gaps */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-white">
                    Linked Proofs ({ev.minimalBundleIds.length} in bundle · {ev.distinctSourceCount}{' '}
                    types · {ev.bundleAvgFreshness}% fresh)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {state.ledger.map((art) => {
                      const linked = claim.linkedArtifactIds.includes(art.id);
                      const inMinimal = ev.minimalBundleIds.includes(art.id);
                      return (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => toggleClaimArtifactLink(claim.id, art.id)}
                          className={`px-2 py-1 font-mono text-[11px] rounded-lg border transition-colors ${
                            inMinimal
                              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40 font-semibold'
                              : linked
                                ? 'bg-violet-500/20 text-violet-200 border-violet-400/35'
                                : 'bg-[#0b061c] text-slate-400 border-white/10 hover:text-white'
                          }`}
                        >
                          {linked ? '✓ ' : '+ '}
                          {art.id}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-white">Gaps to Close</p>
                  {ev.gapsToClose.length === 0 ? (
                    <p className="text-emerald-300">
                      Bundle satisfies {claim.targetMode} strength and numeric identity checks.
                      Ready to export.
                    </p>
                  ) : (
                    <div className="space-y-1 text-rose-300">
                      {ev.gapsToClose.map((gap, i) => (
                        <p key={i}>• {gap}</p>
                      ))}
                      {ev.fastestAlternatives.map((alt, i) => (
                        <p key={`alt-${i}`} className="text-slate-300 font-medium">
                          &rarr; {alt}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Export Preview Modal */}
      {exportModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <div className="bg-[#130c2b] border border-violet-400/25 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-slate-100">
            <div className="px-6 py-4 bg-[#0b061c] border-b border-white/10 flex items-center justify-between">
              <div>
                <p className="text-xs text-emerald-300 font-medium">
                  Hard Export Gate Passed · 100% Token-Identity Verified
                </p>
                <h3
                  id="export-preview-title"
                  className="font-display text-lg font-bold text-white"
                >
                  Verified Rance Claim Pack
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                aria-label="Close export preview"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-white">
                  Exported Claims ({includedClaims.length})
                </p>
                {includedClaims.map((c) => {
                  const ev = evaluatedClaims[c.id];
                  return (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-xl border border-white/10 bg-[#1a1138]/85 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{c.title}</span>
                        {ev && <ModeBadge mode={ev.resolvedMode} />}
                      </div>
                      <p className="text-sm text-slate-200">{c.text}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        Provenance: {ev?.minimalBundleIds.join(' + ')} · Score:{' '}
                        {ev?.minimalEvidenceScore}/100
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-[#0b061c] border border-white/10 space-y-2">
                <p className="text-xs font-semibold text-white">Transparency Block</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
                  <div>
                    <span className="block text-[11px] font-sans text-slate-400">Overall</span>
                    <span className="font-semibold text-white">
                      {attributionConfidence.overallScore}/100
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-400">Fusion</span>
                    <span className="font-semibold text-white">
                      {attributionConfidence.breakdown.evidenceFusion}%
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-400">Freshness</span>
                    <span className="font-semibold text-white">
                      {attributionConfidence.breakdown.freshnessIntegrity}%
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-sans text-slate-400">Net Lift</span>
                    <span className="font-semibold text-emerald-300">
                      +{counterfactualDrift.netCausalLiftPct}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-white/10 bg-[#0b061c] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleCopyExport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-white/10 border border-white/15 rounded-xl hover:bg-white/15"
              >
                {copiedPack ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPack ? 'Copied' : 'Copy Text'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadExport}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Pack (.txt)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
