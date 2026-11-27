import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGamificationSummary, getArtifactXpValue } from './gamificationEngine';
import { createPresetState } from '../data/seedData';
import {
  computeArtifactFreshness,
  computeCounterfactualDrift,
  evaluateClaim,
} from './verificationEngine';
import type { EvaluatedClaim } from '../types';

function evaluateHelper(state: ReturnType<typeof createPresetState>) {
  const evaluatedClaims: Record<string, EvaluatedClaim> = {};
  for (const c of state.claims) {
    evaluatedClaims[c.id] = evaluateClaim(
      c,
      state.ledger,
      state.profile.currentDay,
      state.simulatedDecayDays,
      state.recoveryBufferLock
    );
  }
  const drift = computeCounterfactualDrift(
    state.profile,
    state.ledger,
    state.profile.currentDay,
    state.simulatedDecayDays
  );
  const avgFresh =
    state.ledger.length > 0
      ? Math.round(
          state.ledger.reduce(
            (s, a) =>
              s + computeArtifactFreshness(a, state.profile.currentDay, state.simulatedDecayDays),
            0
          ) / state.ledger.length
        )
      : 0;
  return computeGamificationSummary(state, evaluatedClaims, drift, avgFresh);
}

test('Proof XP scales deterministically with verified artifact rigor and unlocks badges', () => {
  const state = createPresetState('college-cs-ai');
  const summary = evaluateHelper(state);

  assert.ok(summary.totalXp >= 1400, `Expected high Day 34 Proof XP, got ${summary.totalXp}`);
  assert.ok(summary.level >= 4, `Expected level >= 4, got ${summary.level}`);
  assert.equal(summary.freshnessShieldStatus, 'Intact');
  assert.ok(summary.dailyStreakDays > 0);
  assert.equal(summary.last7DaysXp.length, 7);

  const arenaArt = state.ledger.find((a) => a.artifactType === 'Arena Defense');
  assert.ok(arenaArt);
  assert.ok(getArtifactXpValue(arenaArt!) >= 300);

  const vivaBadge = summary.badges.find((b) => b.id === 'BDG-VIVA');
  assert.equal(vivaBadge?.unlocked, true);
});

test('+14d Decay immediately flips Freshness Shield to At Risk, zeroes streak, and revokes Freshness Guardian', () => {
  const state = createPresetState('college-cs-ai');
  state.simulatedDecayDays = 14;
  const summary = evaluateHelper(state);

  assert.equal(summary.freshnessShieldStatus, 'At Risk');
  assert.equal(summary.dailyStreakDays, 0);
  const shieldBadge = summary.badges.find((b) => b.id === 'BDG-SHIELD');
  assert.equal(shieldBadge?.unlocked, false);
});

test('Active 7-Day Recovery Buffer Lock flips Freshness Shield to Recovery Debuff and locks Boss Viva Victor', () => {
  const state = createPresetState('college-cs-ai');
  state.recoveryBufferLock = {
    active: true,
    remainingDays: 7,
    triggeredByTopic: 'Linear Algebra',
    triggeredScore: 52,
    freshnessPenaltyBoost: 10,
    fusionThresholdBoost: 1,
  };
  const summary = evaluateHelper(state);

  assert.equal(summary.freshnessShieldStatus, 'Recovery Debuff');
  const vivaBadge = summary.badges.find((b) => b.id === 'BDG-VIVA');
  assert.equal(vivaBadge?.unlocked, false);
});

test('Tampering with a claim number revokes Zero-Cap Drafter badge immediately', () => {
  const state = createPresetState('college-cs-ai');
  state.claims[0].text = state.claims[0].text.replace('94%', '99%');
  const summary = evaluateHelper(state);

  const noCapBadge = summary.badges.find((b) => b.id === 'BDG-NOCAP');
  assert.equal(noCapBadge?.unlocked, false);
});

test('Day 1 produces 7 unique day labels (D1..D7) with zero duplicate React keys', () => {
  const state = createPresetState('college-cs-ai');
  state.profile.currentDay = 1;
  state.ledger = [
    {
      ...state.ledger[0],
      id: 'ART-001',
      loggedDay: 1,
    },
  ];
  const summary = evaluateHelper(state);
  const labels = summary.last7DaysXp.map((d) => d.dayLabel);
  assert.deepEqual(labels, ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7']);
  assert.equal(new Set(labels).size, 7);
});
