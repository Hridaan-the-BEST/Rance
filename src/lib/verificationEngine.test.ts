import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditClaimNumericTokens,
  computeArtifactFreshness,
  computeOutcomeAdjustedBand,
  evaluateClaim,
  evaluateExportPackGate,
  evaluateMarketplaceListingGate,
  evaluateOpportunityAlignment,
  extractNumericTokens,
} from './verificationEngine';
import type {
  ClaimRecord,
  LedgerArtifact,
  OpportunityItem,
  RecoveryBufferLock,
} from '../types';

const NO_LOCK: RecoveryBufferLock = {
  active: false,
  remainingDays: 0,
  triggeredByTopic: '',
  triggeredScore: 0,
  freshnessPenaltyBoost: 0,
  fusionThresholdBoost: 0,
};

const ACTIVE_LOCK: RecoveryBufferLock = {
  active: true,
  remainingDays: 7,
  triggeredByTopic: 'Multivariable Calculus',
  triggeredScore: 54,
  freshnessPenaltyBoost: 10,
  fusionThresholdBoost: 1,
};

const SAMPLE_LEDGER: LedgerArtifact[] = [
  {
    id: 'ART-101',
    title: 'Timed DSA Graph & DP Set',
    subjectModule: 'Data Structures & Algorithms',
    artifactType: 'Timed Problem Set',
    loggedDay: 32,
    createdAtLabel: 'Day 32',
    scorePct: 94,
    durationMinutes: 20,
    halfLifeDays: 18,
    verifiedTokens: ['94%', '20m', '4/4'],
    summary: 'Solved 4/4 graph optimization problems under timed exam constraints.',
    difficultyTier: 'Standard',
    misconceptionsResolved: ['Dijkstra edge relaxation invariant'],
  },
  {
    id: 'ART-102',
    title: 'DSA Amortized Analysis Viva',
    subjectModule: 'Data Structures & Algorithms',
    artifactType: 'Arena Defense',
    loggedDay: 33,
    createdAtLabel: 'Day 33',
    scorePct: 91,
    durationMinutes: 14,
    halfLifeDays: 22,
    verifiedTokens: ['91%', '14m', '3/3'],
    summary: 'Defended amortized potential function proofs under adversarial follow-ups.',
    difficultyTier: 'Adversarial',
    misconceptionsResolved: [],
    resilienceScore: 91,
  },
  {
    id: 'ART-103',
    title: 'A* Pathfinding Lab Build',
    subjectModule: 'Data Structures & Algorithms',
    artifactType: 'Lab / Code Build',
    loggedDay: 31,
    createdAtLabel: 'Day 31',
    scorePct: 96,
    durationMinutes: 25,
    halfLifeDays: 24,
    verifiedTokens: ['3.4x', '14ms', '96%'],
    summary: 'Implemented admissible heuristic benchmark achieving 3.4x speedup and 14ms latency.',
    difficultyTier: 'Standard',
    misconceptionsResolved: ['Consistent vs admissible heuristic'],
  },
];

test('forgetting-curve freshness decays strictly under +14 day simulation', () => {
  const freshNow = computeArtifactFreshness(SAMPLE_LEDGER[0], 34, 0);
  const freshLater = computeArtifactFreshness(SAMPLE_LEDGER[0], 34, 14);
  assert.ok(freshNow >= 90, `Expected high current freshness, got ${freshNow}`);
  assert.ok(freshLater < freshNow - 25, `Expected significant decay, got ${freshLater}`);
});

test('numeric token extractor ignores artifact citation IDs and captures metrics', () => {
  const tokens = extractNumericTokens(
    'Achieved 94% on timed DSA sets [ART-101] with 3.4x speedup and 14ms latency [ART-103].'
  );
  assert.deepEqual(tokens.sort(), ['14ms', '3.4x', '94%'].sort());
});

test('Token-Level Numeric Identity Enforcer blocks edited unverified numbers immediately', () => {
  const validAudit = auditClaimNumericTokens(
    'Achieved 94% accuracy and 3.4x speedup across verified DSA builds [ART-101] [ART-103].',
    SAMPLE_LEDGER
  );
  assert.equal(validAudit.passed, true);
  assert.equal(validAudit.violatedTokens.length, 0);

  const tamperedAudit = auditClaimNumericTokens(
    'Achieved 99% accuracy and 3.4x speedup across verified DSA builds [ART-101] [ART-103].',
    SAMPLE_LEDGER
  );
  assert.equal(tamperedAudit.passed, false);
  assert.deepEqual(tamperedAudit.violatedTokens, ['99%']);
});

test('Proven claim passes with 3 distinct fresh sources + Arena, then reverts/blocks on +14d decay or Recovery Lock', () => {
  const claim: ClaimRecord = {
    id: 'CLM-1',
    title: 'DSA Mastery Proof',
    format: 'College Activity',
    targetMode: 'Proven',
    subjectModule: 'Data Structures & Algorithms',
    text: 'Maintained 94% timed DSA accuracy and 3.4x A* lab speedup, validated at 91% viva resilience [ART-101] [ART-102] [ART-103].',
    linkedArtifactIds: ['ART-101', 'ART-102', 'ART-103'],
    includeInExport: true,
  };

  const healthyEval = evaluateClaim(claim, SAMPLE_LEDGER, 34, 0, NO_LOCK);
  assert.equal(healthyEval.resolvedMode, 'Proven');
  assert.equal(healthyEval.isExportable, true);
  assert.equal(healthyEval.distinctSourceCount, 3);

  // Under +14 day forgetting-curve decay, freshness drops below Proven 80% / 14d window
  const decayedEval = evaluateClaim(claim, SAMPLE_LEDGER, 34, 14, NO_LOCK);
  assert.notEqual(decayedEval.resolvedMode, 'Proven');
  assert.equal(decayedEval.isExportable, false);

  // Under 7-Day Recovery Buffer lock, Proven is strictly locked out
  const lockedEval = evaluateClaim(claim, SAMPLE_LEDGER, 34, 0, ACTIVE_LOCK);
  assert.notEqual(lockedEval.resolvedMode, 'Proven');
  assert.equal(lockedEval.isExportable, false);
});

test('Hard Export Gate blocks export whenever any included claim fails numeric identity', () => {
  const tamperedClaim: ClaimRecord = {
    id: 'CLM-2',
    title: 'Tampered Metric Claim',
    format: 'ATS Resume Bullet',
    targetMode: 'Proven',
    subjectModule: 'Data Structures & Algorithms',
    text: 'Achieved 98% timed DSA accuracy and 3.4x speedup [ART-101] [ART-102] [ART-103].',
    linkedArtifactIds: ['ART-101', 'ART-102', 'ART-103'],
    includeInExport: true,
  };

  const ev = evaluateClaim(tamperedClaim, SAMPLE_LEDGER, 34, 0, NO_LOCK);
  assert.equal(ev.resolvedMode, 'Blocked');
  assert.equal(ev.isExportable, false);

  const gate = evaluateExportPackGate([tamperedClaim], { [tamperedClaim.id]: ev }, NO_LOCK);
  assert.equal(gate.canExport, false);
  assert.ok(gate.blockingSummary[0].includes('Token Identity Violation'));
});

test('Opportunity Alignment automatically downshifts unsupported Proven requirements', () => {
  const opp: OpportunityItem = {
    id: 'OPP-1',
    name: 'MIT EECS Honors Research',
    organization: 'MIT',
    category: 'College Program',
    deadlineLabel: 'Nov 1',
    weeklyRefreshLabel: 'Updated this week',
    competitiveness: 'Highly Selective',
    description: 'Undergraduate CS/AI research track.',
    requirements: [
      {
        id: 'REQ-1',
        label: 'Linear Algebra Proof Rigor',
        subjectModule: 'Linear Algebra',
        expectedMode: 'Proven',
        requiredArtifactTypes: ['Timed Problem Set', 'Arena Defense'],
        freshnessWindowDays: 14,
        sampleClaimText: 'Proven mastery of spectral theorem and SVD.',
      },
    ],
  };

  // Ledger only has DSA artifacts, no Linear Algebra Arena Defense, so wait—fallback uses candidates;
  // let's pass a single-source Linear Algebra artifact to force downshift Proven -> Observable
  const singleLaLedger: LedgerArtifact[] = [
    {
      id: 'ART-LA-1',
      title: 'Eigenvalue Timed Drill',
      subjectModule: 'Linear Algebra',
      artifactType: 'Timed Problem Set',
      loggedDay: 32,
      createdAtLabel: 'Day 32',
      scorePct: 86,
      durationMinutes: 15,
      halfLifeDays: 18,
      verifiedTokens: ['86%', '15m'],
      summary: 'Single timed problem set on eigenvalues.',
      difficultyTier: 'Standard',
      misconceptionsResolved: [],
    },
  ];

  const [evaluated] = evaluateOpportunityAlignment([opp], singleLaLedger, 34, 0, NO_LOCK, {});
  assert.equal(evaluated.evaluatedRequirements[0].status, 'Downshifted');
  assert.equal(evaluated.evaluatedRequirements[0].resolvedMode, 'Observable');
  assert.ok(evaluated.evaluatedRequirements[0].missingArtifacts.includes('Arena Defense'));
});

test('Marketplace Listing Gate blocks listing exceeding minimal bundle ceiling and Outcome Network never bypasses export gate', () => {
  const claim: ClaimRecord = {
    id: 'CLM-LIKELY',
    title: 'Multi-Source Likely Claim',
    format: 'College Activity',
    targetMode: 'Likely',
    subjectModule: 'Data Structures & Algorithms',
    text: 'Achieved 94% on timed DSA sets and 3.4x speedup [ART-101] [ART-103].',
    linkedArtifactIds: ['ART-101', 'ART-103'],
    includeInExport: true,
  };
  const ev = evaluateClaim(claim, SAMPLE_LEDGER, 34, 0, NO_LOCK);
  assert.equal(ev.resolvedMode, 'Likely');

  const listingCheck = evaluateMarketplaceListingGate(
    {
      anonymizedTrajectory: true,
      opportunityClaimPacks: true,
      recruiterMentorIntros: false,
    },
    'Proven', // Exceeds Likely ceiling
    [claim],
    { [claim.id]: ev },
    {
      overallScore: 86,
      breakdown: {
        evidenceFusion: 85,
        freshnessIntegrity: 90,
        arenaResilience: 91,
        counterfactualLift: 80,
        numericIdentity: 100,
      },
      bandLabel: 'High Confidence',
    },
    {
      observedGainPct: 18,
      expectedBaselineDriftPct: 5,
      netCausalLiftPct: 13,
      memorizationRiskScore: 22,
      status: 'Verified Mastery',
      explanation: 'Verified',
    },
    NO_LOCK
  );

  assert.equal(listingCheck.eligible, false);
  assert.equal(listingCheck.highestAllowedMode, 'Likely');

  const adjusted = computeOutcomeAdjustedBand(
    [68, 78],
    true,
    {
      overallScore: 88,
      breakdown: {
        evidenceFusion: 88,
        freshnessIntegrity: 90,
        arenaResilience: 91,
        counterfactualLift: 85,
        numericIdentity: 100,
      },
      bandLabel: 'High Confidence',
    },
    0
  );
  assert.ok(adjusted.band[0] > 68);
  assert.ok(adjusted.guardrailNote.includes('never bypass'));
});
