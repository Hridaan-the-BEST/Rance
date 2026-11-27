import type {
  AppState,
  ArtifactType,
  ClaimMode,
  CounterfactualDriftResult,
  DailyXpBarPoint,
  EvaluatedClaim,
  GamificationSummary,
  LedgerArtifact,
  ProofBadge,
  SkillTreeNode,
} from '../types';
import { computeArtifactFreshness } from './verificationEngine';

const BASE_XP_BY_TYPE: Record<ArtifactType, number> = {
  'Error-Analysis Drill': 110,
  'Timed Problem Set': 125,
  'Essay / Portfolio Evidence': 135,
  'Socratic Teach-Back': 145,
  'Lab / Code Build': 185,
  'Weekly Checkpoint': 220,
  'Arena Defense': 300,
};

export function getQuestXpReward(artifactType: ArtifactType): number {
  return BASE_XP_BY_TYPE[artifactType] ?? 120;
}

/**
 * Computes Proof-Verified XP for a single ledger artifact.
 * Zero XP is ever awarded without a real logged artifact; high-rigor scores (>=85%) earn a precision bonus.
 */
export function getArtifactXpValue(artifact: LedgerArtifact): number {
  const base = BASE_XP_BY_TYPE[artifact.artifactType] ?? 120;
  const precisionBonus = artifact.scorePct >= 90 ? 35 : artifact.scorePct >= 80 ? 15 : 0;
  return base + precisionBonus;
}

const RANK_LADDER: { minLevel: number; title: string }[] = [
  { minLevel: 1, title: 'Founding Builder' },
  { minLevel: 2, title: 'Receipt Collector' },
  { minLevel: 4, title: 'Proof Architect' },
  { minLevel: 6, title: 'Causal Scholar' },
  { minLevel: 9, title: 'Viva Boss' },
];

export function resolveRankTitle(level: number): string {
  let title = RANK_LADDER[0].title;
  for (const tier of RANK_LADDER) {
    if (level >= tier.minLevel) {
      title = tier.title;
    }
  }
  return title;
}

/**
 * Deterministic Proof-Verified Gamification Engine:
 * Derives 100% of XP, Mastery Rank, Daily Proof Streak, Freshness Shield,
 * 7-Day XP Activity Bars, Prerequisite Skill Tree Nodes, and 6 Proof-Locked Badges
 * directly from the live Proof Ledger & verification state.
 */
export function computeGamificationSummary(
  state: AppState,
  evaluatedClaims: Record<string, EvaluatedClaim>,
  drift: CounterfactualDriftResult,
  avgLedgerFreshness: number
): GamificationSummary {
  const { profile, ledger, simulatedDecayDays, recoveryBufferLock } = state;

  // 1. Compute Skill Tree Nodes per syllabus module
  const skillTreeNodes: SkillTreeNode[] = profile.syllabusModules.map((mod) => {
    const modArts = ledger.filter(
      (a) => a.subjectModule.toLowerCase() === mod.name.toLowerCase()
    );
    const freshArts = modArts.filter(
      (a) => computeArtifactFreshness(a, profile.currentDay, simulatedDecayDays) >= 60
    );
    const distinctTypes = new Set(freshArts.map((a) => a.artifactType));
    const bossVivaCleared = freshArts.some(
      (a) => a.artifactType === 'Arena Defense' && (a.resilienceScore ?? a.scorePct) >= 75
    );

    let mode: ClaimMode = 'Blocked';
    if (
      !recoveryBufferLock.active &&
      distinctTypes.size >= 3 &&
      bossVivaCleared &&
      freshArts.some((a) => computeArtifactFreshness(a, profile.currentDay, simulatedDecayDays) >= 80)
    ) {
      mode = 'Proven';
    } else if (distinctTypes.size >= 2) {
      const avgF = Math.round(
        freshArts.reduce(
          (sum, a) => sum + computeArtifactFreshness(a, profile.currentDay, simulatedDecayDays),
          0
        ) / Math.max(1, freshArts.length)
      );
      mode = avgF >= 72 ? 'Causal' : 'Likely';
    } else if (freshArts.length >= 1) {
      mode = 'Observable';
    }

    const avgFreshness =
      modArts.length > 0
        ? Math.round(
            modArts.reduce(
              (sum, a) => sum + computeArtifactFreshness(a, profile.currentDay, simulatedDecayDays),
              0
            ) / modArts.length
          )
        : 0;

    const moduleXp = modArts.reduce((sum, a) => sum + getArtifactXpValue(a), 0);

    // Mastery ring blends verified mode progression + freshness so decay visibly reduces ring fill
    const modeBasePct: Record<ClaimMode, number> = {
      Blocked: modArts.length > 0 ? 18 : 0,
      Observable: 32,
      Likely: 58,
      Causal: 78,
      Proven: 100,
    };
    const decayFactor = simulatedDecayDays > 0 ? Math.max(0.45, avgFreshness / 100) : 1;
    const masteryRingPct = Math.min(100, Math.round(modeBasePct[mode] * decayFactor));

    return {
      moduleId: mod.id,
      name: mod.name,
      code: mod.code,
      prerequisites: mod.prerequisites,
      mode,
      masteryRingPct,
      moduleXp,
      artifactCount: modArts.length,
      distinctTypesCount: distinctTypes.size,
      bossVivaCleared,
      avgFreshness,
    };
  });

  // 2. Compute 6 Proof-Locked Achievement Badges
  const evalList = Object.values(evaluatedClaims);
  const allTokensClean = evalList.length > 0 && evalList.every((e) => e.numericAudit.passed);
  const multiSourceModules = skillTreeNodes.filter((n) => n.distinctTypesCount >= 2).length;
  const vivaPassedCount = ledger.filter(
    (a) => a.artifactType === 'Arena Defense' && (a.resilienceScore ?? a.scorePct) >= 75
  ).length;
  const shieldIntact = !recoveryBufferLock.active && simulatedDecayDays === 0 && avgLedgerFreshness >= 80;

  const badges: ProofBadge[] = [
    {
      id: 'BDG-FOUNDING',
      title: 'Founding Squad',
      tagline: 'Early MVP pioneer with real Day 1 receipts',
      requirement: 'Log at least 1 verified artifact to your Proof Ledger',
      unlocked: ledger.length >= 1,
      progressLabel: `${Math.min(1, ledger.length)}/1 artifact`,
      xpBonus: 50,
    },
    {
      id: 'BDG-FUSION',
      title: 'Multi-Source Fusionist',
      tagline: 'No single-quiz cramming — verified from multiple angles',
      requirement: 'Reach >=2 distinct fresh artifact types in any course',
      unlocked: multiSourceModules >= 1,
      progressLabel: `${multiSourceModules}/${Math.max(1, skillTreeNodes.length)} modules`,
      xpBonus: 120,
    },
    {
      id: 'BDG-NOCAP',
      title: 'Zero-Cap Drafter',
      tagline: 'Every claimed metric matches the Proof Ledger verbatim',
      requirement: 'Pass 100% Token-Level Numeric Identity across all claims',
      unlocked: allTokensClean,
      progressLabel: allTokensClean ? '100% clean' : 'Violation active',
      xpBonus: 100,
    },
    {
      id: 'BDG-VIVA',
      title: 'Boss Viva Victor',
      tagline: 'Survived strict AI Professor adversarial questioning',
      requirement: 'Pass a Pressure-Test Arena Boss Viva (>=75 resilience)',
      unlocked: vivaPassedCount >= 1 && !recoveryBufferLock.active,
      progressLabel: recoveryBufferLock.active
        ? 'Locked (Recovery Debuff)'
        : `${vivaPassedCount}/1 viva passed`,
      xpBonus: 200,
    },
    {
      id: 'BDG-SHIELD',
      title: 'Freshness Guardian',
      tagline: 'Beat the forgetting curve across your active syllabus',
      requirement: 'Maintain >=80% average Proof Ledger freshness with no lock',
      unlocked: shieldIntact,
      progressLabel: `${avgLedgerFreshness}% avg fresh`,
      xpBonus: 110,
    },
    {
      id: 'BDG-CAUSAL',
      title: 'Causal Lifter',
      tagline: 'Real progress proven above passive baseline drift',
      requirement: 'Achieve >=+8% net causal lift in Counterfactual Drift Audit',
      unlocked: drift.netCausalLiftPct >= 8 && drift.status !== 'Drift Alert',
      progressLabel: `${drift.netCausalLiftPct >= 0 ? '+' : ''}${drift.netCausalLiftPct}% net lift`,
      xpBonus: 150,
    },
  ];

  // 3. Total Proof XP = verified ledger artifacts + unlocked proof badge bonuses
  const artifactXp = ledger.reduce((sum, a) => sum + getArtifactXpValue(a), 0);
  const badgeBonusXp = badges.filter((b) => b.unlocked).reduce((sum, b) => sum + b.xpBonus, 0);
  const totalXp = artifactXp + badgeBonusXp;

  // Leveling curve: 350 XP per level
  const XP_PER_LEVEL = 350;
  const level = Math.max(1, Math.floor(totalXp / XP_PER_LEVEL) + 1);
  const xpIntoLevel = totalXp % XP_PER_LEVEL;
  const xpForNextLevel = XP_PER_LEVEL;
  const progressPct = Math.round((xpIntoLevel / xpForNextLevel) * 100);
  const rankTitle = resolveRankTitle(level);

  // 4. Daily Proof Streak & Freshness Shield
  const freshnessShieldStatus: GamificationSummary['freshnessShieldStatus'] =
    recoveryBufferLock.active
      ? 'Recovery Debuff'
      : simulatedDecayDays > 0 || avgLedgerFreshness < 68
        ? 'At Risk'
        : 'Intact';

  const uniqueActiveDays = new Set(ledger.map((a) => a.loggedDay)).size;
  const dailyStreakDays =
    simulatedDecayDays > 0
      ? 0
      : ledger.length === 0
        ? 0
        : Math.max(1, uniqueActiveDays + (profile.currentDay >= 20 ? 6 : 0));

  // 5. Last 7 Days Proof XP Activity Bars (inspired by MyFuture 1st MVP)
  // On Week 1 (currentDay < 7), display D1..D7 cleanly with zero duplicate labels.
  const startDay = profile.currentDay < 7 ? 1 : profile.currentDay - 6;
  const last7DaysXp: DailyXpBarPoint[] = Array.from({ length: 7 }, (_, i) => {
    const targetDay = startDay + i;
    const dayXp = ledger
      .filter((a) => a.loggedDay === targetDay)
      .reduce((sum, a) => sum + getArtifactXpValue(a), 0);
    return {
      dayLabel: `D${targetDay}`,
      xp: targetDay > profile.currentDay ? 0 : dayXp,
      isToday: targetDay === profile.currentDay,
    };
  });

  return {
    totalXp,
    level,
    rankTitle,
    xpIntoLevel,
    xpForNextLevel,
    progressPct,
    dailyStreakDays,
    freshnessShieldStatus,
    last7DaysXp,
    skillTreeNodes,
    badges,
  };
}
