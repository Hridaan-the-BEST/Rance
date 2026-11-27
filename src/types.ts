export type ClaimMode = 'Blocked' | 'Observable' | 'Likely' | 'Causal' | 'Proven';

export type ModuleId =
  | 'command-center'
  | 'daily-loop'
  | 'coding-lab'
  | 'proof-ledger'
  | 'claim-builder'
  | 'opportunity-simulator'
  | 'marketplace-network';

export type PresetId = 'college-cs-ai' | 'stem-semester' | 'ml-internship';

export type TrackType = 'admissions' | 'curriculum' | 'both' | 'career';

export type ArtifactType =
  | 'Timed Problem Set'
  | 'Socratic Teach-Back'
  | 'Error-Analysis Drill'
  | 'Lab / Code Build'
  | 'Arena Defense'
  | 'Weekly Checkpoint'
  | 'Essay / Portfolio Evidence';

export type ClaimFormat =
  | 'College Activity'
  | 'Essay Evidence'
  | 'Scholarship Statement'
  | 'ATS Resume Bullet';

export type OpportunityCategory =
  | 'College Program'
  | 'Honors Major'
  | 'Merit Scholarship'
  | 'Undergraduate Research'
  | 'Academic Competition'
  | 'Technical Internship';

export interface SyllabusModule {
  id: string;
  name: string;
  code: string;
  prerequisites: string[];
  targetMasteryPct: number;
  currentMasteryPct: number;
  weeklyHoursAllocated: number;
  status: ClaimMode;
}

export interface RoadmapPhase {
  id: string;
  phaseLabel: string;
  dayRange: string;
  focusTitle: string;
  modules: string[];
  gatingArtifactsRequired: ArtifactType[];
  baseProbabilityBand: [number, number];
  keyDeliverable: string;
  completedPct: number;
}

export interface ExportPlanRow {
  mode: Exclude<ClaimMode, 'Blocked'>;
  requiredArtifactTypes: ArtifactType[];
  minDistinctSources: number;
  minFreshnessWindowDays: number;
  minFreshnessScore: number;
  allowedForecastBand: string;
  starterCeilingNote: string;
}

export interface Day1OpportunityLink {
  opportunityId: string;
  title: string;
  category: OpportunityCategory;
  expectedArtifactTypes: ArtifactType[];
  freshnessWindowDays: number;
  targetClaimMode: Exclude<ClaimMode, 'Blocked'>;
}

export interface StudentProfile {
  presetId: PresetId | 'custom';
  studentName: string;
  currentDay: number;
  totalDays: number;
  track: TrackType;
  targetCollegesOrRoles: string[];
  intendedMajorOrRole: string;
  examOrProgramFocus: string;
  baselineMockScore: number;
  currentCompositeScore: number;
  weeklyStudyHours: number;
  learningStyle: string;
  personalityProfile: string;
  syllabusModules: SyllabusModule[];
  roadmapPhases: RoadmapPhase[];
  exportPlan: ExportPlanRow[];
  day1OpportunityLinks: Day1OpportunityLink[];
}

export interface LedgerArtifact {
  id: string;
  title: string;
  subjectModule: string;
  artifactType: ArtifactType;
  loggedDay: number;
  createdAtLabel: string;
  scorePct: number;
  durationMinutes: number;
  halfLifeDays: number;
  verifiedTokens: string[];
  summary: string;
  difficultyTier: 'Foundational' | 'Standard' | 'Adversarial';
  misconceptionsResolved: string[];
  resilienceScore?: number;
}

export interface MicroSession {
  id: string;
  title: string;
  subjectModule: string;
  artifactType: ArtifactType;
  durationMinutes: number;
  difficulty: 'Adaptive Core' | 'Prerequisite Repair' | 'High-Rigor Stretch';
  learningStyleHook: string;
  gapTargeted: string;
  promptQuestion: string;
  rubricFocus: string;
  completed: boolean;
  loggedArtifactId?: string;
}

export interface WeeklyCheckpointRecord {
  weekNumber: number;
  dayLogged: number;
  cumulativeScorePct: number;
  conceptualGapPct: number;
  prerequisiteGapPct: number;
  timePressureErrorPct: number;
  probabilityDelta: number;
  whySummary: string;
  nextWeekGatingTargets: string[];
}

export interface RecoveryBufferLock {
  active: boolean;
  remainingDays: number;
  triggeredByTopic: string;
  triggeredScore: number;
  freshnessPenaltyBoost: number; // increases min freshness required
  fusionThresholdBoost: number; // increases required distinct sources or blocks Proven
}

export interface ClaimRecord {
  id: string;
  title: string;
  format: ClaimFormat;
  targetMode: Exclude<ClaimMode, 'Blocked'>;
  subjectModule: string;
  text: string;
  linkedArtifactIds: string[];
  includeInExport: boolean;
}

export interface NumericTokenAudit {
  extractedTokens: string[];
  matchedTokens: { token: string; artifactId: string }[];
  violatedTokens: string[];
  passed: boolean;
}

export interface EvaluatedClaim {
  claimId: string;
  requestedMode: Exclude<ClaimMode, 'Blocked'>;
  resolvedMode: ClaimMode;
  isExportable: boolean;
  minimalBundleIds: string[];
  minimalEvidenceScore: number;
  distinctSourceCount: number;
  bundleAvgFreshness: number;
  numericAudit: NumericTokenAudit;
  blockReasons: string[];
  gapsToClose: string[];
  fastestAlternatives: string[];
  downshifted: boolean;
}

export interface CounterfactualDriftResult {
  observedGainPct: number;
  expectedBaselineDriftPct: number;
  netCausalLiftPct: number;
  memorizationRiskScore: number; // 0-100 lower is better
  status: 'Verified Mastery' | 'Watchlist' | 'Drift Alert';
  explanation: string;
}

export interface CohortVelocityPoint {
  week: string;
  studentVelocity: number;
  matchedPeerMedian: number;
  plausibilityUpperBound: number;
  plausibilityLowerBound: number;
}

export interface AttributionConfidenceResult {
  overallScore: number; // 0-100
  breakdown: {
    evidenceFusion: number;
    freshnessIntegrity: number;
    arenaResilience: number;
    counterfactualLift: number;
    numericIdentity: number;
  };
  bandLabel: 'High Confidence' | 'Calibrated' | 'Constrained' | 'Recovery Locked';
}

export interface OpportunityRequirement {
  id: string;
  label: string;
  subjectModule: string;
  expectedMode: Exclude<ClaimMode, 'Blocked'>;
  requiredArtifactTypes: ArtifactType[];
  freshnessWindowDays: number;
  sampleClaimText: string;
}

export interface OpportunityItem {
  id: string;
  name: string;
  organization: string;
  category: OpportunityCategory;
  deadlineLabel: string;
  weeklyRefreshLabel: string;
  competitiveness: 'Highly Selective' | 'Selective' | 'Targeted';
  description: string;
  requirements: OpportunityRequirement[];
}

export interface EvaluatedOpportunityRequirement {
  requirement: OpportunityRequirement;
  resolvedMode: ClaimMode;
  status: 'Ready' | 'Downshifted' | 'Withheld';
  minimalBundleIds: string[];
  missingArtifacts: ArtifactType[];
  gapClosureAlternatives: string[];
  calibratedCopy?: string;
}

export interface EvaluatedOpportunity {
  opportunity: OpportunityItem;
  fitScore: number;
  readyCount: number;
  downshiftedCount: number;
  withheldCount: number;
  overallPackMode: ClaimMode;
  evaluatedRequirements: EvaluatedOpportunityRequirement[];
}

export interface MarketplaceConsent {
  anonymizedTrajectory: boolean;
  opportunityClaimPacks: boolean;
  recruiterMentorIntros: boolean;
}

export interface MarketplaceListing {
  id: string;
  candidateAlias: string;
  trackLabel: string;
  majorOrRole: string;
  dayCount: number;
  claimMode: Exclude<ClaimMode, 'Blocked'>;
  evidenceFusionCount: number;
  avgFreshnessPct: number;
  attributionConfidence: number;
  arenaResilienceAvg: number;
  driftStatus: 'Verified Mastery' | 'Watchlist';
  verifiedHighlights: string[];
  targetOpportunities: string[];
}

export interface OutcomeCorrelationPoint {
  feature: string;
  correlationR: number; // 0 to 1
  studentPercentile: number;
  admittedCohortMedian: number;
  impactWeightPct: number;
}

export interface PredictiveMilestone {
  id: string;
  sequence: number;
  title: string;
  subjectModule: string;
  requiredArtifactType: ArtifactType;
  predictedLiftPct: number;
  targetOutcomeClass: string;
  completed: boolean;
}

export type WorkspaceMode = 'student-real' | 'demo-sandbox';

export interface MentorMessage {
  id: string;
  role: 'mentor' | 'student';
  text: string;
  timestampLabel: string;
  mentorId?: string;
}

export interface CurriculumTemplate {
  id: string;
  label: string;
  badge: string;
  track: TrackType;
  defaultMajorOrRole: string;
  defaultTargets: string;
  defaultExamFocus: string;
  courses: { name: string; code: string; weeklyHours: number; prerequisite: string }[];
}

export interface DailyXpBarPoint {
  dayLabel: string;
  xp: number;
  isToday: boolean;
}

export interface SkillTreeNode {
  moduleId: string;
  name: string;
  code: string;
  prerequisites: string[];
  mode: ClaimMode;
  masteryRingPct: number;
  moduleXp: number;
  artifactCount: number;
  distinctTypesCount: number;
  bossVivaCleared: boolean;
  avgFreshness: number;
}

export interface ProofBadge {
  id: string;
  title: string;
  tagline: string;
  requirement: string;
  unlocked: boolean;
  progressLabel: string;
  xpBonus: number;
}

export interface GamificationSummary {
  totalXp: number;
  level: number;
  rankTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPct: number;
  dailyStreakDays: number;
  freshnessShieldStatus: 'Intact' | 'At Risk' | 'Recovery Debuff';
  last7DaysXp: DailyXpBarPoint[];
  skillTreeNodes: SkillTreeNode[];
  badges: ProofBadge[];
}

export interface AppState {
  workspaceMode: WorkspaceMode;
  hasCompletedLaunchpad: boolean;
  profile: StudentProfile;
  ledger: LedgerArtifact[];
  dailySessions: MicroSession[];
  weeklyCheckpoints: WeeklyCheckpointRecord[];
  claims: ClaimRecord[];
  opportunities: OpportunityItem[];
  rewrittenOpportunityCopies: Record<string, string>;
  simulatedDecayDays: number;
  recoveryBufferLock: RecoveryBufferLock;
  marketplaceConsent: MarketplaceConsent;
  outcomeNetworkOptIn: boolean;
  selectedOutcomeClass: string;
  lastWeeklyReport: WeeklyCheckpointRecord | null;
  mentorMessages: MentorMessage[];
  selectedMentorId?: string;
}
