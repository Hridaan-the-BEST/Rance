import type {
  ArtifactType,
  AttributionConfidenceResult,
  ClaimMode,
  ClaimRecord,
  CohortVelocityPoint,
  CounterfactualDriftResult,
  EvaluatedClaim,
  EvaluatedOpportunity,
  EvaluatedOpportunityRequirement,
  LedgerArtifact,
  MarketplaceConsent,
  NumericTokenAudit,
  OpportunityItem,
  RecoveryBufferLock,
  StudentProfile,
  WeeklyCheckpointRecord,
} from '../types';

export const CLAIM_MODE_RANK: Record<ClaimMode, number> = {
  Blocked: 0,
  Observable: 1,
  Likely: 2,
  Causal: 3,
  Proven: 4,
};

export interface ModeThresholdSpec {
  minDistinctSources: number;
  minFreshnessPct: number;
  maxAgeDays: number;
  requiredTypesAnyOf: ArtifactType[];
  requiresHighRigorSource: boolean;
}

const BASE_MODE_THRESHOLDS: Record<Exclude<ClaimMode, 'Blocked'>, ModeThresholdSpec> = {
  Observable: {
    minDistinctSources: 1,
    minFreshnessPct: 45,
    maxAgeDays: 35,
    requiredTypesAnyOf: [
      'Timed Problem Set',
      'Socratic Teach-Back',
      'Error-Analysis Drill',
      'Lab / Code Build',
      'Weekly Checkpoint',
      'Essay / Portfolio Evidence',
      'Arena Defense',
    ],
    requiresHighRigorSource: false,
  },
  Likely: {
    minDistinctSources: 2,
    minFreshnessPct: 60,
    maxAgeDays: 24,
    requiredTypesAnyOf: [
      'Timed Problem Set',
      'Socratic Teach-Back',
      'Error-Analysis Drill',
      'Lab / Code Build',
      'Weekly Checkpoint',
      'Essay / Portfolio Evidence',
    ],
    requiresHighRigorSource: false,
  },
  Causal: {
    minDistinctSources: 2,
    minFreshnessPct: 72,
    maxAgeDays: 18,
    requiredTypesAnyOf: [
      'Timed Problem Set',
      'Lab / Code Build',
      'Weekly Checkpoint',
      'Arena Defense',
      'Socratic Teach-Back',
    ],
    requiresHighRigorSource: true,
  },
  Proven: {
    minDistinctSources: 3,
    minFreshnessPct: 80,
    maxAgeDays: 14,
    requiredTypesAnyOf: ['Arena Defense', 'Weekly Checkpoint', 'Lab / Code Build'],
    requiresHighRigorSource: true,
  },
};

const HIGH_RIGOR_TYPES: ArtifactType[] = [
  'Arena Defense',
  'Weekly Checkpoint',
  'Timed Problem Set',
  'Lab / Code Build',
];

/**
 * Exponential forgetting-curve decay model:
 * F(t) = 100 * 2^(-age / halfLifeDays)
 * where effectiveAge = max(0, (currentDay + simulatedDecayDays) - artifact.loggedDay)
 */
export function computeArtifactAgeDays(
  artifact: LedgerArtifact,
  currentDay: number,
  simulatedDecayDays: number
): number {
  return Math.max(0, currentDay + simulatedDecayDays - artifact.loggedDay);
}

export function computeArtifactFreshness(
  artifact: LedgerArtifact,
  currentDay: number,
  simulatedDecayDays: number
): number {
  const effectiveAge = computeArtifactAgeDays(artifact, currentDay, simulatedDecayDays);
  const halfLife = Math.max(4, artifact.halfLifeDays);
  const raw = 100 * Math.pow(0.5, effectiveAge / halfLife);
  return Math.max(5, Math.min(100, Math.round(raw)));
}

export function getEffectiveModeThreshold(
  mode: Exclude<ClaimMode, 'Blocked'>,
  recoveryLock: RecoveryBufferLock
): ModeThresholdSpec {
  const base = BASE_MODE_THRESHOLDS[mode];
  if (!recoveryLock.active) {
    return { ...base };
  }
  const freshnessBoost = recoveryLock.freshnessPenaltyBoost || 10;
  const fusionBoost = recoveryLock.fusionThresholdBoost || 1;
  return {
    ...base,
    minDistinctSources:
      mode === 'Observable' ? base.minDistinctSources : base.minDistinctSources + fusionBoost,
    minFreshnessPct: Math.min(96, base.minFreshnessPct + freshnessBoost),
    maxAgeDays: Math.max(5, base.maxAgeDays - 4),
    requiresHighRigorSource: mode !== 'Observable' ? true : base.requiresHighRigorSource,
  };
}

/**
 * Normalizes a numeric token so formatting differences like "94%" vs "94 %" match deterministically
 * while strictly catching changed digits like "94%" vs "95%".
 */
export function normalizeNumericToken(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

/**
 * Extracts all numeric expressions from claim text:
 * percentages (94%, 8.5%), multipliers (3.4x), latencies/durations (14ms, 18m, 22min),
 * ratios (4/4, 3/3), counts with units, or standalone numbers (excluding citation IDs like ART-104).
 */
export function extractNumericTokens(text: string): string[] {
  // Strip citation brackets like [ART-101] or ART-101 so artifact IDs are not treated as numeric metrics
  const cleaned = text.replace(/\[?ART-\d+\]?/gi, ' ');
  const regex =
    /\b\d+(?:\.\d+)?(?:%|x|ms|s|m|min|hr|hrs|h|k|m\b|\/[1-9]\d*)?/gi;
  const matches = cleaned.match(regex) || [];
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const m of matches) {
    const trimmed = m.trim();
    // Ignore year-like 4-digit numbers if not present as metrics? Keep everything explicit unless empty
    if (!trimmed) continue;
    const norm = normalizeNumericToken(trimmed);
    if (!seen.has(norm)) {
      seen.add(norm);
      unique.push(trimmed);
    }
  }
  return unique;
}

/**
 * Token-Level Numeric Identity Enforcer:
 * Every extracted numeric token in the claim MUST exist verbatim (normalized) inside the
 * verifiedTokens array of at least one linked Proof Ledger artifact.
 */
export function auditClaimNumericTokens(
  claimText: string,
  linkedArtifacts: LedgerArtifact[]
): NumericTokenAudit {
  const extractedTokens = extractNumericTokens(claimText);
  const matchedTokens: { token: string; artifactId: string }[] = [];
  const violatedTokens: string[] = [];

  for (const token of extractedTokens) {
    const normToken = normalizeNumericToken(token);
    let foundArtifactId: string | null = null;

    for (const art of linkedArtifacts) {
      const ledgerMatches = art.verifiedTokens.some((vt) => {
        const normVt = normalizeNumericToken(vt);
        if (normVt === normToken) return true;
        // Allow exact match on numeric substring inside a compound verified token like "top 8%" -> "8%"
        const subTokens = extractNumericTokens(vt).map(normalizeNumericToken);
        return subTokens.includes(normToken);
      });
      if (ledgerMatches) {
        foundArtifactId = art.id;
        break;
      }
    }

    if (foundArtifactId) {
      matchedTokens.push({ token, artifactId: foundArtifactId });
    } else {
      violatedTokens.push(token);
    }
  }

  return {
    extractedTokens,
    matchedTokens,
    violatedTokens,
    passed: violatedTokens.length === 0,
  };
}

/**
 * Computes the highest Claim Mode justified by a set of artifacts under current freshness and recovery lock,
 * AND solves for the smallest sufficient freshest artifact bundle.
 */
export function solveMinimalBundleForMode(
  candidates: LedgerArtifact[],
  targetMode: Exclude<ClaimMode, 'Blocked'>,
  currentDay: number,
  simulatedDecayDays: number,
  recoveryLock: RecoveryBufferLock,
  requiredNumericTokens: string[] = []
): {
  satisfied: boolean;
  bundle: LedgerArtifact[];
  avgFreshness: number;
  distinctTypes: ArtifactType[];
  missingReasons: string[];
  missingArtifactTypes: ArtifactType[];
  fastestAlternatives: string[];
} {
  const spec = getEffectiveModeThreshold(targetMode, recoveryLock);

  // If 7-Day Recovery Buffer is active, Proven mode is strictly locked out until recovery clears
  const recoveryBlocksProven = recoveryLock.active && targetMode === 'Proven';

  const scored = candidates
    .map((art) => ({
      art,
      freshness: computeArtifactFreshness(art, currentDay, simulatedDecayDays),
      age: computeArtifactAgeDays(art, currentDay, simulatedDecayDays),
    }))
    .sort((a, b) => b.freshness - a.freshness || b.art.scorePct - a.art.scorePct);

  const freshEnough = scored.filter(
    (s) => s.freshness >= spec.minFreshnessPct && s.age <= spec.maxAgeDays
  );

  // Greedy smallest sufficient bundle covering:
  // 1) required numeric tokens (if any)
  // 2) high-rigor source requirement
  // 3) distinct artifact types >= spec.minDistinctSources
  const chosen: typeof scored = [];
  const chosenIds = new Set<string>();
  const coveredTypes = new Set<ArtifactType>();

  const addItem = (item: (typeof scored)[number]) => {
    if (!chosenIds.has(item.art.id)) {
      chosenIds.add(item.art.id);
      chosen.push(item);
      coveredTypes.add(item.art.artifactType);
    }
  };

  // Step 1: Cover numeric tokens using freshest matching artifacts first
  for (const token of requiredNumericTokens) {
    const norm = normalizeNumericToken(token);
    const alreadyCovered = chosen.some((c) =>
      c.art.verifiedTokens.some(
        (vt) =>
          normalizeNumericToken(vt) === norm ||
          extractNumericTokens(vt).map(normalizeNumericToken).includes(norm)
      )
    );
    if (!alreadyCovered) {
      const match = freshEnough.find((s) =>
        s.art.verifiedTokens.some(
          (vt) =>
            normalizeNumericToken(vt) === norm ||
            extractNumericTokens(vt).map(normalizeNumericToken).includes(norm)
        )
      );
      if (match) addItem(match);
    }
  }

  // Step 2: Ensure at least one Arena Defense for Proven, or high-rigor source if required
  if (targetMode === 'Proven') {
    const arena = freshEnough.find((s) => s.art.artifactType === 'Arena Defense');
    if (arena) addItem(arena);
  }
  if (spec.requiresHighRigorSource) {
    const hasHighRigor = chosen.some((c) => HIGH_RIGOR_TYPES.includes(c.art.artifactType));
    if (!hasHighRigor) {
      const hr = freshEnough.find((s) => HIGH_RIGOR_TYPES.includes(s.art.artifactType));
      if (hr) addItem(hr);
    }
  }

  // Step 3: Add distinct artifact types until minDistinctSources satisfied
  for (const item of freshEnough) {
    if (coveredTypes.size >= spec.minDistinctSources) break;
    if (!coveredTypes.has(item.art.artifactType)) {
      addItem(item);
    }
  }

  const distinctTypes = Array.from(coveredTypes);
  const avgFreshness =
    chosen.length > 0
      ? Math.round(chosen.reduce((acc, item) => acc + item.freshness, 0) / chosen.length)
      : 0;

  const missingReasons: string[] = [];
  const missingArtifactTypes: ArtifactType[] = [];
  const fastestAlternatives: string[] = [];

  if (recoveryBlocksProven) {
    missingReasons.push(
      `7-Day Recovery Buffer active (${recoveryLock.remainingDays}d remaining): Proven tier locked until foundation rebuilt.`
    );
    fastestAlternatives.push('Pass a fresh Pressure-Test Arena viva (score >= 75%) to clear Recovery Lock.');
  }

  if (targetMode === 'Proven' && !coveredTypes.has('Arena Defense')) {
    missingReasons.push('Proven mode requires a fresh Arena Defense artifact.');
    missingArtifactTypes.push('Arena Defense');
    fastestAlternatives.push('Complete a 10-min Professor Viva in Pressure-Test Arena.');
  }

  if (distinctTypes.length < spec.minDistinctSources) {
    const deficit = spec.minDistinctSources - distinctTypes.length;
    missingReasons.push(
      `Multi-Source Evidence Fusion needs ${spec.minDistinctSources} distinct fresh artifact types (currently ${distinctTypes.length}).`
    );
    const preferredOrder: ArtifactType[] = [
      'Timed Problem Set',
      'Socratic Teach-Back',
      'Lab / Code Build',
      'Arena Defense',
      'Error-Analysis Drill',
      'Weekly Checkpoint',
    ];
    for (const t of preferredOrder) {
      if (!coveredTypes.has(t) && missingArtifactTypes.length < deficit + 1) {
        if (!missingArtifactTypes.includes(t)) {
          missingArtifactTypes.push(t);
        }
      }
    }
    if (missingArtifactTypes.length > 0) {
      fastestAlternatives.push(
        `Fastest bundle closure: log a 15-min ${missingArtifactTypes[0]}${
          missingArtifactTypes[1] ? ` or ${missingArtifactTypes[1]}` : ''
        }.`
      );
    }
  }

  if (spec.requiresHighRigorSource && !chosen.some((c) => HIGH_RIGOR_TYPES.includes(c.art.artifactType))) {
    missingReasons.push(
      `${targetMode} mode requires at least one high-rigor verification artifact (Timed Problem Set, Lab Build, Weekly Checkpoint, or Arena Defense).`
    );
    if (!missingArtifactTypes.includes('Timed Problem Set')) {
      missingArtifactTypes.push('Timed Problem Set');
    }
    fastestAlternatives.push('Run a 15-min Timed Exam-Style Problem Set from Daily Loop.');
  }

  if (freshEnough.length === 0 && candidates.length > 0) {
    missingReasons.push(
      `All linked artifacts decayed below ${spec.minFreshnessPct}% freshness or exceeded ${spec.maxAgeDays}d window.`
    );
    fastestAlternatives.push(
      'Run a 12-min Error-Analysis or Timed Refresh session to restore forgetting-curve freshness.'
    );
  } else if (candidates.length === 0) {
    missingReasons.push('No Proof Ledger artifacts linked to this claim.');
    fastestAlternatives.push('Link >= 2 verified Proof Ledger artifacts or complete a Daily Micro-Session.');
  }

  const satisfied =
    !recoveryBlocksProven &&
    missingReasons.length === 0 &&
    distinctTypes.length >= spec.minDistinctSources &&
    chosen.length > 0 &&
    (targetMode !== 'Proven' || coveredTypes.has('Arena Defense'));

  return {
    satisfied,
    bundle: chosen.map((c) => c.art),
    avgFreshness,
    distinctTypes,
    missingReasons,
    missingArtifactTypes,
    fastestAlternatives,
  };
}

/**
 * Evaluates a single claim deterministically against the Proof Ledger:
 * - Enforces Multi-Source Evidence Fusion (>=2 types for Likely/Causal, >=3 + Arena for Proven)
 * - Enforces Forgetting-Curve Freshness windows
 * - Enforces Token-Level Numeric Identity
 * - Computes Minimal Evidence-Set Score (0-100) and Evidence Gaps-to-Close
 */
export function evaluateClaim(
  claim: ClaimRecord,
  ledger: LedgerArtifact[],
  currentDay: number,
  simulatedDecayDays: number,
  recoveryLock: RecoveryBufferLock
): EvaluatedClaim {
  const linkedArtifacts = ledger.filter((a) => claim.linkedArtifactIds.includes(a.id));
  const numericAudit = auditClaimNumericTokens(claim.text, linkedArtifacts);

  // Evaluate requested target mode first
  const targetSolve = solveMinimalBundleForMode(
    linkedArtifacts,
    claim.targetMode,
    currentDay,
    simulatedDecayDays,
    recoveryLock,
    numericAudit.extractedTokens
  );

  // Determine highest achievable mode from linked artifacts (descending Proven -> Causal -> Likely -> Observable)
  const modesDescending: Exclude<ClaimMode, 'Blocked'>[] = [
    'Proven',
    'Causal',
    'Likely',
    'Observable',
  ];
  let highestSupportedMode: ClaimMode = 'Blocked';
  let activeSolve = targetSolve;

  for (const candidateMode of modesDescending) {
    if (CLAIM_MODE_RANK[candidateMode] > CLAIM_MODE_RANK[claim.targetMode]) continue;
    const attempt = solveMinimalBundleForMode(
      linkedArtifacts,
      candidateMode,
      currentDay,
      simulatedDecayDays,
      recoveryLock,
      numericAudit.extractedTokens
    );
    if (attempt.satisfied) {
      highestSupportedMode = candidateMode;
      activeSolve = attempt;
      break;
    }
  }

  const blockReasons: string[] = [];
  if (!numericAudit.passed) {
    blockReasons.push(
      `Token Identity Violation: unverified numeric token(s) ${numericAudit.violatedTokens
        .map((t) => `"${t}"`)
        .join(', ')} not found in linked Proof Ledger artifacts.`
    );
  }

  if (!targetSolve.satisfied) {
    blockReasons.push(...targetSolve.missingReasons);
  }

  // If numeric identity fails, hard-block the claim regardless of freshness/fusion!
  const resolvedMode: ClaimMode = !numericAudit.passed ? 'Blocked' : highestSupportedMode;

  const downshifted =
    resolvedMode !== 'Blocked' &&
    CLAIM_MODE_RANK[resolvedMode] < CLAIM_MODE_RANK[claim.targetMode];

  // Export gate strictly requires:
  // 1) numericAudit.passed
  // 2) targetMode satisfied (no unresolved downshift or block for the requested mode)
  const isExportable = numericAudit.passed && targetSolve.satisfied;

  // Minimal Evidence-Set Score (0-100):
  // Rewards compact, fresh, multi-source, token-clean bundles
  const spec = getEffectiveModeThreshold(claim.targetMode, recoveryLock);
  const fusionRatio = Math.min(1, activeSolve.distinctTypes.length / Math.max(1, spec.minDistinctSources));
  const freshnessFactor = activeSolve.avgFreshness / 100;
  const compactnessBonus =
    activeSolve.bundle.length > 0 && activeSolve.bundle.length <= spec.minDistinctSources + 1
      ? 1
      : 0.85;
  const tokenFactor = numericAudit.passed ? 1 : 0.25;
  const rawScore = (fusionRatio * 40 + freshnessFactor * 40 + compactnessBonus * 20) * tokenFactor;
  const minimalEvidenceScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  const gapsToClose = [...targetSolve.missingReasons];
  if (!numericAudit.passed) {
    gapsToClose.unshift(
      `Correct or substantiate numeric token(s): ${numericAudit.violatedTokens.join(', ')}.`
    );
  }

  const fastestAlternatives = [...targetSolve.fastestAlternatives];
  if (!numericAudit.passed) {
    fastestAlternatives.unshift(
      `Match exact ledger numbers (${linkedArtifacts
        .flatMap((a) => a.verifiedTokens)
        .slice(0, 4)
        .join(', ')}) or log a fresh assessment achieving the edited figure.`
    );
  }

  return {
    claimId: claim.id,
    requestedMode: claim.targetMode,
    resolvedMode,
    isExportable,
    minimalBundleIds: activeSolve.bundle.map((a) => a.id),
    minimalEvidenceScore,
    distinctSourceCount: activeSolve.distinctTypes.length,
    bundleAvgFreshness: activeSolve.avgFreshness,
    numericAudit,
    blockReasons,
    gapsToClose,
    fastestAlternatives,
    downshifted,
  };
}

/**
 * Evaluates Hard Export Gate across all claims marked includeInExport=true.
 */
export function evaluateExportPackGate(
  claims: ClaimRecord[],
  evaluatedClaims: Record<string, EvaluatedClaim>,
  recoveryLock: RecoveryBufferLock
): {
  canExport: boolean;
  includedCount: number;
  passingCount: number;
  blockingSummary: string[];
} {
  const included = claims.filter((c) => c.includeInExport);
  if (included.length === 0) {
    return {
      canExport: false,
      includedCount: 0,
      passingCount: 0,
      blockingSummary: ['Select at least one verified claim to include in the export pack.'],
    };
  }

  const blockingSummary: string[] = [];
  let passingCount = 0;

  for (const claim of included) {
    const ev = evaluatedClaims[claim.id];
    if (!ev) continue;
    if (ev.isExportable) {
      passingCount += 1;
    } else {
      const topReason = ev.blockReasons[0] || 'Evidence bundle insufficient for requested mode.';
      blockingSummary.push(`${claim.title}: ${topReason}`);
    }
  }

  if (recoveryLock.active && included.some((c) => c.targetMode === 'Proven')) {
    blockingSummary.push(
      `7-Day Recovery Buffer (${recoveryLock.remainingDays}d left) blocks Proven claims from export.`
    );
  }

  return {
    canExport: blockingSummary.length === 0 && passingCount === included.length,
    includedCount: included.length,
    passingCount,
    blockingSummary,
  };
}

/**
 * Counterfactual Drift Audit:
 * Compares observed score progression from baseline against expected baseline drift
 * and checks ratio of high-rigor / adversarial artifacts to guard against memorization drift.
 */
export function computeCounterfactualDrift(
  profile: StudentProfile,
  ledger: LedgerArtifact[],
  currentDay: number,
  simulatedDecayDays: number
): CounterfactualDriftResult {
  const observedGainPct = Math.max(
    0,
    Math.round(profile.currentCompositeScore - profile.baselineMockScore)
  );
  // Expected passive baseline drift ~ 0.14% per day of standard study
  const expectedBaselineDriftPct = Math.max(2, Math.round(currentDay * 0.14));
  const netCausalLiftPct = observedGainPct - expectedBaselineDriftPct;

  const freshArtifacts = ledger.filter(
    (a) => computeArtifactFreshness(a, currentDay, simulatedDecayDays) >= 55
  );
  const adversarialOrTimedCount = freshArtifacts.filter(
    (a) =>
      a.artifactType === 'Arena Defense' ||
      a.artifactType === 'Timed Problem Set' ||
      a.artifactType === 'Weekly Checkpoint'
  ).length;

  const rigorRatio =
    freshArtifacts.length > 0 ? adversarialOrTimedCount / freshArtifacts.length : 0;

  // Higher memorization risk when score jumps sharply with low adversarial/timed backing or high decay
  const memorizationRiskScore = Math.max(
    8,
    Math.min(
      92,
      Math.round(58 - rigorRatio * 42 + simulatedDecayDays * 1.4 - Math.min(18, netCausalLiftPct * 0.7))
    )
  );

  let status: CounterfactualDriftResult['status'] = 'Verified Mastery';
  let explanation =
    'Observed score gains exceed passive baseline drift and are backed by fresh timed problem sets and adversarial viva defenses.';

  if (memorizationRiskScore >= 55 || simulatedDecayDays >= 14) {
    status = 'Drift Alert';
    explanation =
      'Freshness decay or insufficient adversarial verification elevates memorization-drift risk. Refresh core modules with timed or viva evidence.';
  } else if (memorizationRiskScore >= 36 || netCausalLiftPct < 4) {
    status = 'Watchlist';
    explanation =
      'Progress is positive but close to passive baseline drift; add a timed checkpoint or Socratic teach-back to confirm causal lift.';
  }

  return {
    observedGainPct,
    expectedBaselineDriftPct,
    netCausalLiftPct,
    memorizationRiskScore,
    status,
    explanation,
  };
}

/**
 * Cohort-Velocity Plausibility Benchmark (Recharts series):
 * Compares student mastery velocity against matched anonymized peers (baseline + study hours + learning style).
 */
export function computeCohortVelocity(
  profile: StudentProfile,
  weeklyCheckpoints: WeeklyCheckpointRecord[],
  simulatedDecayDays: number
): CohortVelocityPoint[] {
  const decayDrag = simulatedDecayDays > 0 ? Math.round(simulatedDecayDays * 0.45) : 0;
  const baseVelocity = Math.round(profile.baselineMockScore * 0.65);

  if (weeklyCheckpoints.length === 0) {
    return [
      {
        week: 'Wk 1',
        studentVelocity: Math.max(30, baseVelocity - decayDrag),
        matchedPeerMedian: baseVelocity,
        plausibilityUpperBound: Math.min(98, baseVelocity + 12),
        plausibilityLowerBound: Math.max(25, baseVelocity - 10),
      },
    ];
  }

  return weeklyCheckpoints.map((wk, idx) => {
    const peerMedian = Math.min(92, Math.round(profile.baselineMockScore + (idx + 1) * 3.1));
    const studentScore = Math.max(35, Math.min(99, wk.cumulativeScorePct - (idx === weeklyCheckpoints.length - 1 ? decayDrag : 0)));
    return {
      week: `Wk ${wk.weekNumber}`,
      studentVelocity: studentScore,
      matchedPeerMedian: peerMedian,
      plausibilityUpperBound: Math.min(99, peerMedian + 11),
      plausibilityLowerBound: Math.max(30, peerMedian - 9),
    };
  });
}

/**
 * Attribution Confidence Meter (0-100) with transparent 5-factor breakdown.
 */
export function computeAttributionConfidence(
  profile: StudentProfile,
  ledger: LedgerArtifact[],
  evaluatedClaims: Record<string, EvaluatedClaim>,
  drift: CounterfactualDriftResult,
  currentDay: number,
  simulatedDecayDays: number,
  recoveryLock: RecoveryBufferLock
): AttributionConfidenceResult {
  const distinctTypes = new Set(ledger.map((a) => a.artifactType)).size;
  const evidenceFusion = Math.min(100, Math.round((distinctTypes / 5) * 100));

  const freshnessIntegrity =
    ledger.length > 0
      ? Math.round(
          ledger.reduce(
            (sum, a) => sum + computeArtifactFreshness(a, currentDay, simulatedDecayDays),
            0
          ) / ledger.length
        )
      : 0;

  const arenaArtifacts = ledger.filter((a) => a.artifactType === 'Arena Defense');
  const arenaResilience =
    arenaArtifacts.length > 0
      ? Math.round(
          arenaArtifacts.reduce((sum, a) => sum + (a.resilienceScore ?? a.scorePct), 0) /
            arenaArtifacts.length
        )
      : 40;

  const counterfactualLift = Math.max(15, Math.min(100, 100 - drift.memorizationRiskScore));

  const evalList = Object.values(evaluatedClaims);
  const numericIdentity =
    evalList.length > 0
      ? Math.round(
          (evalList.filter((e) => e.numericAudit.passed).length / evalList.length) * 100
        )
      : 100;

  const lockPenalty = recoveryLock.active ? 14 : 0;
  const weighted =
    evidenceFusion * 0.22 +
    freshnessIntegrity * 0.24 +
    arenaResilience * 0.2 +
    counterfactualLift * 0.16 +
    numericIdentity * 0.18 -
    lockPenalty;

  const overallScore = Math.max(10, Math.min(99, Math.round(weighted)));

  let bandLabel: AttributionConfidenceResult['bandLabel'] = 'High Confidence';
  if (recoveryLock.active) {
    bandLabel = 'Recovery Locked';
  } else if (overallScore < 60) {
    bandLabel = 'Constrained';
  } else if (overallScore < 80) {
    bandLabel = 'Calibrated';
  }

  return {
    overallScore,
    breakdown: {
      evidenceFusion,
      freshnessIntegrity,
      arenaResilience,
      counterfactualLift,
      numericIdentity,
    },
    bandLabel,
  };
}

/**
 * Evaluates Opportunity Alignment with automatic Claim-Mode Downshifting & Withholding.
 */
export function evaluateOpportunityAlignment(
  opportunities: OpportunityItem[],
  ledger: LedgerArtifact[],
  currentDay: number,
  simulatedDecayDays: number,
  recoveryLock: RecoveryBufferLock,
  rewrittenCopies: Record<string, string>
): EvaluatedOpportunity[] {
  const modesDescending: Exclude<ClaimMode, 'Blocked'>[] = [
    'Proven',
    'Causal',
    'Likely',
    'Observable',
  ];

  return opportunities.map((opp) => {
    const evaluatedRequirements: EvaluatedOpportunityRequirement[] = opp.requirements.map((req) => {
      // Match ledger artifacts relevant to this requirement's subject module or matching required artifact type
      const subjectCandidates = ledger.filter(
        (a) =>
          a.subjectModule.toLowerCase() === req.subjectModule.toLowerCase() ||
          req.subjectModule === 'Cross-Curriculum'
      );
      const candidates = subjectCandidates.length > 0 ? subjectCandidates : ledger;

      // Filter candidates within the opportunity's specific freshness window
      const withinWindow = candidates.filter(
        (a) => computeArtifactAgeDays(a, currentDay, simulatedDecayDays) <= req.freshnessWindowDays
      );

      // Check expected mode
      const targetSolve = solveMinimalBundleForMode(
        withinWindow,
        req.expectedMode,
        currentDay,
        simulatedDecayDays,
        recoveryLock
      );

      // Check required artifact types explicitly expected by this opportunity
      const presentTypes = new Set(withinWindow.map((a) => a.artifactType));
      const missingSpecificTypes = req.requiredArtifactTypes.filter((t) => !presentTypes.has(t));

      let resolvedMode: ClaimMode = 'Blocked';
      let minimalBundleIds: string[] = [];

      if (targetSolve.satisfied && missingSpecificTypes.length === 0) {
        resolvedMode = req.expectedMode;
        minimalBundleIds = targetSolve.bundle.map((a) => a.id);
      } else {
        // Auto-downshift to highest supported mode strictly below expectedMode
        for (const m of modesDescending) {
          if (CLAIM_MODE_RANK[m] >= CLAIM_MODE_RANK[req.expectedMode]) continue;
          const attempt = solveMinimalBundleForMode(
            withinWindow,
            m,
            currentDay,
            simulatedDecayDays,
            recoveryLock
          );
          if (attempt.satisfied) {
            resolvedMode = m;
            minimalBundleIds = attempt.bundle.map((a) => a.id);
            break;
          }
        }
      }

      const status: EvaluatedOpportunityRequirement['status'] =
        resolvedMode === req.expectedMode
          ? 'Ready'
          : resolvedMode === 'Blocked'
            ? 'Withheld'
            : 'Downshifted';

      const missingArtifacts = Array.from(
        new Set([...missingSpecificTypes, ...targetSolve.missingArtifactTypes])
      );

      const gapClosureAlternatives =
        status === 'Ready'
          ? []
          : [
              ...targetSolve.fastestAlternatives,
              ...(missingSpecificTypes.length > 0
                ? [
                    `Log a fresh ${missingSpecificTypes[0]} in ${req.subjectModule} within ${req.freshnessWindowDays}d window.`,
                  ]
                : []),
            ].slice(0, 2);

      return {
        requirement: req,
        resolvedMode,
        status,
        minimalBundleIds,
        missingArtifacts,
        gapClosureAlternatives,
        calibratedCopy: rewrittenCopies[`${opp.id}:${req.id}`],
      };
    });

    const readyCount = evaluatedRequirements.filter((r) => r.status === 'Ready').length;
    const downshiftedCount = evaluatedRequirements.filter((r) => r.status === 'Downshifted').length;
    const withheldCount = evaluatedRequirements.filter((r) => r.status === 'Withheld').length;

    const total = Math.max(1, evaluatedRequirements.length);
    const fitScore = Math.round(((readyCount * 1 + downshiftedCount * 0.58) / total) * 100);

    // Overall pack mode is the minimum resolved mode across requirements
    let minRank = 4;
    for (const r of evaluatedRequirements) {
      minRank = Math.min(minRank, CLAIM_MODE_RANK[r.resolvedMode]);
    }
    const rankToMode: ClaimMode[] = ['Blocked', 'Observable', 'Likely', 'Causal', 'Proven'];
    const overallPackMode = rankToMode[minRank] ?? 'Blocked';

    return {
      opportunity: opp,
      fitScore,
      readyCount,
      downshiftedCount,
      withheldCount,
      overallPackMode,
      evaluatedRequirements,
    };
  });
}

/**
 * Marketplace Listing Gate:
 * Enforces the EXACT same Evidence Fusion, Freshness, Attribution Confidence, Counterfactual Drift,
 * and Minimal Bundle cap as the Claim Builder Export Gate.
 */
export function evaluateMarketplaceListingGate(
  consent: MarketplaceConsent,
  desiredListingMode: Exclude<ClaimMode, 'Blocked'>,
  claims: ClaimRecord[],
  evaluatedClaims: Record<string, EvaluatedClaim>,
  attribution: AttributionConfidenceResult,
  drift: CounterfactualDriftResult,
  recoveryLock: RecoveryBufferLock
): {
  eligible: boolean;
  highestAllowedMode: ClaimMode;
  reasons: string[];
} {
  const reasons: string[] = [];

  if (!consent.anonymizedTrajectory && !consent.opportunityClaimPacks) {
    reasons.push('Enable at least one Marketplace opt-in consent toggle before listing.');
  }

  const exportGate = evaluateExportPackGate(claims, evaluatedClaims, recoveryLock);
  if (!exportGate.canExport) {
    reasons.push('Hard Export Gate is currently blocked — resolve claim bundle or token violations first.');
  }

  if (drift.status === 'Drift Alert') {
    reasons.push('Counterfactual Drift Audit is in Drift Alert; listing paused until mastery is refreshed.');
  }

  if (attribution.overallScore < 65) {
    reasons.push(`Attribution Confidence (${attribution.overallScore}/100) is below marketplace floor (65).`);
  }

  // Highest mode supported by ALL included claims
  const includedEvals = claims
    .filter((c) => c.includeInExport)
    .map((c) => evaluatedClaims[c.id])
    .filter(Boolean);

  let minRank = includedEvals.length > 0 ? 4 : 0;
  for (const ev of includedEvals) {
    minRank = Math.min(minRank, CLAIM_MODE_RANK[ev.resolvedMode]);
  }
  const rankToMode: ClaimMode[] = ['Blocked', 'Observable', 'Likely', 'Causal', 'Proven'];
  const highestAllowedMode = rankToMode[minRank] ?? 'Blocked';

  if (CLAIM_MODE_RANK[desiredListingMode] > CLAIM_MODE_RANK[highestAllowedMode]) {
    reasons.push(
      `Requested listing tier (${desiredListingMode}) exceeds your smallest sufficient freshest ledger bundle ceiling (${highestAllowedMode}).`
    );
  }

  return {
    eligible: reasons.length === 0,
    highestAllowedMode,
    reasons,
  };
}

/**
 * Closed-Loop Outcome Correlation Probability Band Adjustment:
 * Adjusts forecast probability bands ONLY (e.g. +3% to +6% lift when opted into Outcome Network
 * with strong Arena resilience & freshness). Explicitly NEVER modifies or loosens export gates.
 */
export function computeOutcomeAdjustedBand(
  baseBand: [number, number],
  outcomeNetworkOptIn: boolean,
  attribution: AttributionConfidenceResult,
  simulatedDecayDays: number
): {
  band: [number, number];
  deltaPct: number;
  guardrailNote: string;
} {
  const decayPenalty = simulatedDecayDays > 0 ? Math.round(simulatedDecayDays * 0.6) : 0;
  const correlationDelta = outcomeNetworkOptIn
    ? Math.round((attribution.overallScore - 65) * 0.18)
    : 0;
  const netDelta = correlationDelta - decayPenalty;

  const low = Math.max(15, Math.min(94, baseBand[0] + netDelta));
  const high = Math.max(low + 4, Math.min(98, baseBand[1] + netDelta));

  return {
    band: [low, high],
    deltaPct: netDelta,
    guardrailNote:
      'Outcome correlations adjust forecast likelihoods only and never bypass Proof Ledger export-blocking.',
  };
}
