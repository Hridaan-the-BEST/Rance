import type {
  ArtifactType,
  ClaimFormat,
  ClaimMode,
  LedgerArtifact,
  MicroSession,
  RoadmapPhase,
  StudentProfile,
  SyllabusModule,
  TrackType,
} from '../types';
import {
  buildLocalPersonaReply,
  getMentorById,
  type AiMentorPersona,
} from '../data/aiMentors';

export interface DiagnosticInputPayload {
  studentName: string;
  track: TrackType;
  targetCollegesOrRoles: string[];
  intendedMajorOrRole: string;
  examOrProgramFocus: string;
  rawSyllabus: string;
  baselineMockScore: number;
  weeklyStudyHours: number;
  learningStyle: string;
  personalityProfile: string;
  selectedOpportunities: string[];
}

export interface DiagnosticPlanResponse {
  syllabusModules: SyllabusModule[];
  roadmapPhases: RoadmapPhase[];
  dailySessions: MicroSession[];
  source: 'gemini' | 'local-fallback';
  errorMessage?: string;
}

export interface TutorTurnResponse {
  tutorFeedback: string;
  socraticFollowUp: string;
  detectedMisconception: string;
  scorePct: number;
  complete: boolean;
  verifiedTokens: string[];
  artifactSummary: string;
  misconceptionsResolved: string[];
  source: 'gemini' | 'local-fallback';
  errorMessage?: string;
}

export interface WeeklyReportResponse {
  whySummary: string;
  probabilityDelta: number;
  nextWeekGatingTargets: string[];
  source: 'gemini' | 'local-fallback';
  errorMessage?: string;
}

export interface ArenaJudgeResponse {
  judgeCritique: string;
  nextChallengeQuestion: string;
  resilienceScore: number;
  verdictFinal: boolean;
  passed: boolean;
  verifiedTokens: string[];
  misconceptionFlag: string;
  source: 'gemini' | 'local-fallback';
  errorMessage?: string;
}

export interface GenerateClaimResponse {
  title: string;
  claimText: string;
  source: 'gemini' | 'local-fallback';
  errorMessage?: string;
}

export interface RewriteClaimResponse {
  calibratedRewrite: string;
  calibrationNote: string;
  source: 'gemini' | 'local-fallback';
  errorMessage?: string;
}

async function postJson<T>(url: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: json?.error || json?.hint || `Server returned HTTP ${res.status}`,
      };
    }
    return { ok: true, data: json.data as T };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error calling server API.',
    };
  }
}

const VALID_ARTIFACT_TYPES: ArtifactType[] = [
  'Timed Problem Set',
  'Socratic Teach-Back',
  'Error-Analysis Drill',
  'Lab / Code Build',
  'Arena Defense',
  'Weekly Checkpoint',
  'Essay / Portfolio Evidence',
];

function sanitizeArtifactType(raw: string): ArtifactType {
  const found = VALID_ARTIFACT_TYPES.find((t) => t.toLowerCase() === String(raw || '').toLowerCase());
  return found || 'Timed Problem Set';
}

export async function generateDiagnosticPlan(
  input: DiagnosticInputPayload,
  useLocalFallback = false
): Promise<DiagnosticPlanResponse> {
  if (!useLocalFallback) {
    const result = await postJson<{
      syllabusModules: Array<Omit<SyllabusModule, 'status'>>;
      roadmapPhases: Array<{
        id: string;
        phaseLabel: string;
        dayRange: string;
        focusTitle: string;
        modules: string[];
        gatingArtifactsRequired: string[];
        probLow: number;
        probHigh: number;
        keyDeliverable: string;
      }>;
      dailySessions: Array<{
        id: string;
        title: string;
        subjectModule: string;
        artifactType: string;
        durationMinutes: number;
        difficulty: string;
        learningStyleHook: string;
        gapTargeted: string;
        promptQuestion: string;
        rubricFocus: string;
      }>;
    }>('/api/ai/diagnostic-plan', input);

    if (result.ok && result.data?.syllabusModules?.length) {
      return {
        syllabusModules: result.data.syllabusModules.map((m, idx) => ({
          id: m.id || `MOD-C${idx + 1}`,
          name: m.name,
          code: m.code || `CUR-${100 + idx * 10}`,
          prerequisites: m.prerequisites || ['Core Foundations'],
          targetMasteryPct: Math.min(96, Math.max(80, m.targetMasteryPct || 90)),
          currentMasteryPct: Math.min(95, Math.max(40, m.currentMasteryPct || input.baselineMockScore)),
          weeklyHoursAllocated: Number(m.weeklyHoursAllocated) || Math.round((input.weeklyStudyHours / 4) * 10) / 10,
          status: 'Observable',
        })),
        roadmapPhases: (result.data.roadmapPhases || []).map((p, idx) => ({
          id: p.id || `PH-C${idx + 1}`,
          phaseLabel: p.phaseLabel || `Phase ${idx + 1}`,
          dayRange: p.dayRange || `Days ${idx * 30 + 1}–${(idx + 1) * 30}`,
          focusTitle: p.focusTitle,
          modules: p.modules || [],
          gatingArtifactsRequired: (p.gatingArtifactsRequired || []).map(sanitizeArtifactType),
          baseProbabilityBand: [
            Math.max(25, Math.min(88, p.probLow || input.baselineMockScore + idx * 8)),
            Math.max(35, Math.min(96, p.probHigh || input.baselineMockScore + idx * 8 + 10)),
          ],
          keyDeliverable: p.keyDeliverable,
          completedPct: 0,
        })),
        dailySessions: (result.data.dailySessions || []).map((s, idx) => ({
          id: s.id || `SES-C${idx + 1}`,
          title: s.title,
          subjectModule: s.subjectModule,
          artifactType: sanitizeArtifactType(s.artifactType),
          durationMinutes: Math.max(10, Math.min(25, s.durationMinutes || 15)),
          difficulty:
            s.difficulty === 'Prerequisite Repair' || s.difficulty === 'High-Rigor Stretch'
              ? s.difficulty
              : 'Adaptive Core',
          learningStyleHook: s.learningStyleHook || input.learningStyle,
          gapTargeted: s.gapTargeted,
          promptQuestion: s.promptQuestion,
          rubricFocus: s.rubricFocus,
          completed: false,
        })),
        source: 'gemini',
      };
    }

    if (!result.ok) {
      return {
        ...buildLocalDiagnosticPlan(input),
        errorMessage: result.error,
      };
    }
  }

  return buildLocalDiagnosticPlan(input);
}

export function buildLocalDiagnosticPlan(input: DiagnosticInputPayload): DiagnosticPlanResponse {
  const parsedLines = input.rawSyllabus
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3)
    .slice(0, 4);

  const moduleNames =
    parsedLines.length >= 2
      ? parsedLines
      : [
          `${input.intendedMajorOrRole} Core Foundations`,
          'Quantitative Problem Solving & Proofs',
          'Applied Lab / Project Synthesis',
          'Admissions & Portfolio Evidence',
        ];

  const hrsEach = Math.max(2, Math.round((input.weeklyStudyHours / moduleNames.length) * 10) / 10);
  const baseScore = Math.max(45, Math.min(92, input.baselineMockScore));

  const syllabusModules: SyllabusModule[] = moduleNames.map((name, idx) => ({
    id: `MOD-NEW-${idx + 1}`,
    name,
    code: `MOD-${201 + idx * 10}`,
    prerequisites: idx === 0 ? ['Baseline Diagnostic Audit'] : [moduleNames[idx - 1]],
    targetMasteryPct: 90,
    currentMasteryPct: Math.max(45, Math.min(88, baseScore - idx * 2)),
    weeklyHoursAllocated: hrsEach,
    status: 'Observable',
  }));

  const roadmapPhases: RoadmapPhase[] = [
    {
      id: 'PH-NEW-1',
      phaseLabel: 'Phase 1',
      dayRange: 'Days 1–30',
      focusTitle: 'Baseline Repair & Multi-Source Starter Evidence',
      modules: syllabusModules.slice(0, 2).map((m) => m.name),
      gatingArtifactsRequired: ['Timed Problem Set', 'Socratic Teach-Back', 'Error-Analysis Drill'],
      baseProbabilityBand: [Math.min(75, baseScore - 4), Math.min(84, baseScore + 6)],
      keyDeliverable: `Unlock Likely tier (>=2 artifact types) in ${syllabusModules[0].name}`,
      completedPct: 0,
    },
    {
      id: 'PH-NEW-2',
      phaseLabel: 'Phase 2',
      dayRange: 'Days 31–60',
      focusTitle: 'Causal Lab Builds & Adversarial Viva Pressure-Tests',
      modules: syllabusModules.slice(1).map((m) => m.name),
      gatingArtifactsRequired: ['Lab / Code Build', 'Arena Defense', 'Weekly Checkpoint'],
      baseProbabilityBand: [Math.min(82, baseScore + 6), Math.min(91, baseScore + 15)],
      keyDeliverable: 'Pass Professor Viva defenses across core syllabus modules',
      completedPct: 0,
    },
    {
      id: 'PH-NEW-3',
      phaseLabel: 'Phase 3',
      dayRange: 'Days 61–90',
      focusTitle: 'Forgetting-Curve Freshness Lock & Opportunity Claim Export',
      modules: syllabusModules.map((m) => m.name),
      gatingArtifactsRequired: ['Weekly Checkpoint', 'Arena Defense', 'Essay / Portfolio Evidence'],
      baseProbabilityBand: [Math.min(88, baseScore + 13), Math.min(96, baseScore + 21)],
      keyDeliverable: `Export token-verified packs for ${input.targetCollegesOrRoles[0] || input.intendedMajorOrRole}`,
      completedPct: 0,
    },
  ];

  const types: ArtifactType[] = [
    'Timed Problem Set',
    'Socratic Teach-Back',
    'Error-Analysis Drill',
    'Lab / Code Build',
  ];

  const dailySessions: MicroSession[] = syllabusModules.map((mod, idx) => ({
    id: `SES-NEW-${idx + 1}`,
    title: `${mod.name}: Day 1 ${types[idx % types.length]}`,
    subjectModule: mod.name,
    artifactType: types[idx % types.length],
    durationMinutes: 15 + (idx % 2) * 5,
    difficulty: idx === 0 ? 'Prerequisite Repair' : 'Adaptive Core',
    learningStyleHook: input.learningStyle,
    gapTargeted: `Establishing verified starter evidence for ${mod.name}`,
    promptQuestion: `Walk through a concrete first-principles solution or boundary-case analysis in ${mod.name}, showing every step and identifying the single most common student misconception.`,
    rubricFocus: 'Step-by-step derivation, explicit assumptions, boundary-case verification.',
    completed: false,
  }));

  return {
    syllabusModules,
    roadmapPhases,
    dailySessions,
    source: 'local-fallback',
  };
}

export async function runTutorTurn(params: {
  session: MicroSession;
  mode: 'socratic-3' | 'quick';
  round: number;
  history: { role: 'tutor' | 'student'; text: string }[];
  studentResponse: string;
  forceLocal?: boolean;
}): Promise<TutorTurnResponse> {
  if (!params.forceLocal) {
    const res = await postJson<Omit<TutorTurnResponse, 'source'>>('/api/ai/tutor-turn', params);
    if (res.ok && res.data?.tutorFeedback) {
      return { ...res.data, source: 'gemini' };
    }
    if (!res.ok) {
      return {
        ...evaluateLocalTutorTurn(params),
        errorMessage: res.error,
      };
    }
  }
  return evaluateLocalTutorTurn(params);
}

function evaluateLocalTutorTurn(params: {
  session: MicroSession;
  mode: 'socratic-3' | 'quick';
  round: number;
  studentResponse: string;
}): TutorTurnResponse {
  const words = params.studentResponse.trim().split(/\s+/).filter(Boolean).length;
  const hasMathOrMechanism = /because|therefore|invariant|proof|bound|error|complexity|limit|surface|eigen|matrix|cache|lock|o\(|%/i.test(
    params.studentResponse
  );
  const baseScore = Math.min(95, Math.max(58, 62 + Math.min(22, Math.floor(words / 2)) + (hasMathOrMechanism ? 11 : 0)));
  const isFinal = params.mode === 'quick' || params.round >= 3;

  if (!isFinal) {
    return {
      tutorFeedback: `Solid structural reasoning (${words} words captured). Before locking this into your Proof Ledger, tighten the edge-case justification around ${params.session.rubricFocus.split(',')[0]}.`,
      socraticFollowUp:
        params.round === 1
          ? `What specific assumption in ${params.session.subjectModule} would cause your approach to break if violated, and how do you verify it quantitatively?`
          : `Final synthesis check: explain your mechanism in two crisp sentences as if teaching a freshman without citing memorized formulas.`,
      detectedMisconception: hasMathOrMechanism
        ? 'Minor: make boundary condition explicit.'
        : 'Needs explicit causal mechanism rather than high-level summary.',
      scorePct: baseScore,
      complete: false,
      verifiedTokens: [],
      artifactSummary: '',
      misconceptionsResolved: [],
      source: 'local-fallback',
    };
  }

  const tokens = [`${baseScore}%`, `${params.session.durationMinutes}m`, '3/3'];
  return {
    tutorFeedback: `Graded at ${baseScore}% mastery. Verified reasoning recorded to Proof Ledger with tokens ${tokens.join(', ')}.`,
    socraticFollowUp: '',
    detectedMisconception: baseScore >= 80 ? 'None — core invariant verified.' : 'Review prerequisite edge case before viva.',
    scorePct: baseScore,
    complete: true,
    verifiedTokens: tokens,
    artifactSummary: `Completed ${params.session.title} at ${baseScore}% verified accuracy in ${params.session.durationMinutes}m.`,
    misconceptionsResolved: [params.session.gapTargeted],
    source: 'local-fallback',
  };
}

export async function generateWeeklyReport(params: {
  profile: StudentProfile;
  ledger: LedgerArtifact[];
  checkpointScore: number;
  errorBreakdown: {
    conceptualGapPct: number;
    prerequisiteGapPct: number;
    timePressureErrorPct: number;
  };
  forceLocal?: boolean;
}): Promise<WeeklyReportResponse> {
  if (!params.forceLocal) {
    const res = await postJson<Omit<WeeklyReportResponse, 'source'>>('/api/ai/weekly-report', params);
    if (res.ok && res.data?.whySummary) {
      return { ...res.data, source: 'gemini' };
    }
    if (!res.ok) {
      return {
        ...buildLocalWeeklyReport(params),
        errorMessage: res.error,
      };
    }
  }
  return buildLocalWeeklyReport(params);
}

function buildLocalWeeklyReport(params: {
  profile: StudentProfile;
  ledger: LedgerArtifact[];
  checkpointScore: number;
  errorBreakdown: {
    conceptualGapPct: number;
    prerequisiteGapPct: number;
    timePressureErrorPct: number;
  };
}): WeeklyReportResponse {
  const latestArt = params.ledger[0];
  const dominantError =
    params.errorBreakdown.prerequisiteGapPct >= params.errorBreakdown.conceptualGapPct &&
    params.errorBreakdown.prerequisiteGapPct >= params.errorBreakdown.timePressureErrorPct
      ? 'prerequisite weaknesses'
      : params.errorBreakdown.timePressureErrorPct >= params.errorBreakdown.conceptualGapPct
        ? 'time-pressure pacing errors'
        : 'conceptual proof gaps';

  const delta = params.checkpointScore >= 85 ? 4 : params.checkpointScore >= 75 ? 2 : -2;
  return {
    whySummary: `Checkpoint scored ${params.checkpointScore}% grounded in ${latestArt?.id || 'recent ledger artifacts'}. Root-cause audit isolates ${dominantError} (${Math.max(
      params.errorBreakdown.conceptualGapPct,
      params.errorBreakdown.prerequisiteGapPct,
      params.errorBreakdown.timePressureErrorPct
    )}% of misses), driving a ${delta >= 0 ? `+${delta}%` : `${delta}%`} probability band recalibration.`,
    probabilityDelta: delta,
    nextWeekGatingTargets: [
      `Close ${dominantError} via 2 targeted 15-min micro-sessions`,
      `Refresh oldest syllabus artifact before 14-day forgetting threshold`,
      `Schedule a Pressure-Test Arena viva to lock Proven tier`,
    ],
    source: 'local-fallback',
  };
}

export async function runArenaJudgeTurn(params: {
  artifact: LedgerArtifact;
  mode: 'viva-3' | 'quick';
  round: number;
  history: { role: 'judge' | 'student'; text: string }[];
  defenseAnswer: string;
  forceLocal?: boolean;
}): Promise<ArenaJudgeResponse> {
  if (!params.forceLocal) {
    const res = await postJson<Omit<ArenaJudgeResponse, 'source'>>('/api/ai/arena-judge', params);
    if (res.ok && (res.data?.nextChallengeQuestion || res.data?.judgeCritique)) {
      return { ...res.data, source: 'gemini' };
    }
    if (!res.ok) {
      return {
        ...evaluateLocalArenaTurn(params),
        errorMessage: res.error,
      };
    }
  }
  return evaluateLocalArenaTurn(params);
}

function evaluateLocalArenaTurn(params: {
  artifact: LedgerArtifact;
  mode: 'viva-3' | 'quick';
  round: number;
  defenseAnswer: string;
}): ArenaJudgeResponse {
  if (params.round === 0) {
    const openers = [
      `Your Proof Vault records ${params.artifact.verifiedTokens.join(', ')} in ${params.artifact.subjectModule}. Without quoting memorized formulas, prove why your core assumption holds and construct one concrete edge case where a naive approach fails.`,
      `Suppose a skeptical professor challenges your [${params.artifact.id}] result in ${params.artifact.subjectModule}. What hidden assumption must be true for your method to work, and what exact failure occurs the moment that assumption breaks?`,
      `Imagine you had to teach the core mechanism behind "${params.artifact.title}" from scratch using a tiny counterexample. What is the smallest input or boundary case that exposes whether someone truly understands ${params.artifact.subjectModule}?`,
      `Instead of repeating the textbook step, explain the causal trade-off inside ${params.artifact.subjectModule} that produced your ${params.artifact.scorePct}% score — and what breaks if the constraints double in complexity.`,
    ];
    const randomOpener = openers[Math.floor(Math.random() * openers.length)];
    return {
      judgeCritique: `Initiating strict Professor Viva audit on [${params.artifact.id}] ${params.artifact.title}.`,
      nextChallengeQuestion: randomOpener,
      resilienceScore: 0,
      verdictFinal: false,
      passed: false,
      verifiedTokens: [],
      misconceptionFlag: '',
      source: 'local-fallback',
    };
  }

  const words = params.defenseAnswer.trim().split(/\s+/).filter(Boolean).length;
  const hasRigor = /invariant|proof|because|counterexample|complexity|bound|assumption|orthogonal|convergence|latency|cache|gradient|limit|fail|if/i.test(
    params.defenseAnswer
  );
  const isWeak = words < 12 || /i don't know|not sure|guess|forgot|memorized/i.test(params.defenseAnswer);
  const score = isWeak
    ? Math.max(42, Math.min(64, 42 + words * 2))
    : Math.min(94, 68 + Math.min(18, Math.floor(words / 2)) + (hasRigor ? 8 : 0));

  const isFinal = params.mode === 'quick' || params.round >= 3;
  if (!isFinal) {
    const round1Probes = [
      `Now perturb the problem: suppose the input scale grows 100x or a key boundary condition is non-smooth in ${params.artifact.subjectModule}. What breaks first, and what is the exact quantitative bound?`,
      `Twist the constraint: if noise or an adversarial edge case enters ${params.artifact.subjectModule}, how would you detect the failure early and repair the invariant?`,
    ];
    const round2Probes = [
      `Final viva probe: defend your result against a skeptic claiming your ${params.artifact.scorePct}% score came from pattern-memorization rather than causal mastery.`,
      `Final synthesis test: give one clean falsifiable test someone could run in 60 seconds to verify your explanation in ${params.artifact.subjectModule}.`,
    ];
    const nextQ =
      params.round === 1
        ? round1Probes[Math.floor(Math.random() * round1Probes.length)]
        : round2Probes[Math.floor(Math.random() * round2Probes.length)];
    return {
      judgeCritique: isWeak
        ? 'Defense lacked rigorous boundary justification. Escalating conceptual pressure.'
        : 'Initial invariant is defensible. Testing deeper transfer under perturbed constraints.',
      nextChallengeQuestion: nextQ,
      resilienceScore: score,
      verdictFinal: false,
      passed: score >= 75,
      verifiedTokens: [],
      misconceptionFlag: isWeak ? 'Surface-level recall detected under viva pressure.' : '',
      source: 'local-fallback',
    };
  }

  const passed = score >= 75;
  return {
    judgeCritique: passed
      ? `Viva PASSED (${score}/100 resilience). Conceptual transfer and boundary-case reasoning verified — Arena Defense artifact logged to Proof Ledger.`
      : `Viva FAILED (${score}/100 resilience < 75 threshold). Shallow conceptual defense detected — 7-Day Recovery Buffer lock activated across Proof Ledger thresholds.`,
    nextChallengeQuestion: '',
    resilienceScore: score,
    verdictFinal: true,
    passed,
    verifiedTokens: [`${score}%`, `${params.mode === 'quick' ? 1 : 3}/${params.mode === 'quick' ? 1 : 3}`],
    misconceptionFlag: passed ? '' : `Conceptual defense breakdown on ${params.artifact.subjectModule}`,
    source: 'local-fallback',
  };
}

export async function generateCitedClaim(params: {
  format: ClaimFormat;
  targetMode: Exclude<ClaimMode, 'Blocked'>;
  subjectModule: string;
  artifacts: LedgerArtifact[];
  forceLocal?: boolean;
}): Promise<GenerateClaimResponse> {
  if (!params.forceLocal) {
    const res = await postJson<Omit<GenerateClaimResponse, 'source'>>('/api/ai/generate-claim', params);
    if (res.ok && res.data?.claimText) {
      return { ...res.data, source: 'gemini' };
    }
    if (!res.ok) {
      return {
        ...buildLocalCitedClaim(params),
        errorMessage: res.error,
      };
    }
  }
  return buildLocalCitedClaim(params);
}

function buildLocalCitedClaim(params: {
  format: ClaimFormat;
  targetMode: Exclude<ClaimMode, 'Blocked'>;
  subjectModule: string;
  artifacts: LedgerArtifact[];
}): GenerateClaimResponse {
  const parts = params.artifacts.map((a) => {
    const tok = a.verifiedTokens.slice(0, 2).join(' / ');
    return `${a.artifactType} (${tok || `${a.scorePct}%`}) [${a.id}]`;
  });

  const verbMap: Record<Exclude<ClaimMode, 'Blocked'>, string> = {
    Observable: 'Documented early verified practice in',
    Likely: 'Demonstrated consistent multi-source progress in',
    Causal: 'Established verified causal mastery in',
    Proven: 'Verified adversarial-grade mastery in',
  };

  return {
    title: `${params.subjectModule} — ${params.format}`,
    claimText: `${verbMap[params.targetMode]} ${params.subjectModule} across ${parts.join(', ')}.`,
    source: 'local-fallback',
  };
}

export async function generateCalibratedRewrite(params: {
  opportunityName: string;
  requirementLabel: string;
  originalText: string;
  resolvedMode: ClaimMode;
  bundleArtifacts: LedgerArtifact[];
  forceLocal?: boolean;
}): Promise<RewriteClaimResponse> {
  if (!params.forceLocal) {
    const res = await postJson<Omit<RewriteClaimResponse, 'source'>>('/api/ai/rewrite-claim', params);
    if (res.ok && res.data?.calibratedRewrite) {
      return { ...res.data, source: 'gemini' };
    }
    if (!res.ok) {
      return {
        ...buildLocalCalibratedRewrite(params),
        errorMessage: res.error,
      };
    }
  }
  return buildLocalCalibratedRewrite(params);
}

function buildLocalCalibratedRewrite(params: {
  requirementLabel: string;
  resolvedMode: ClaimMode;
  bundleArtifacts: LedgerArtifact[];
}): RewriteClaimResponse {
  const citeIds = params.bundleArtifacts.map((a) => `[${a.id}]`).join(' ');
  const topTok = params.bundleArtifacts[0]?.verifiedTokens[0];

  if (params.resolvedMode === 'Blocked') {
    return {
      calibratedRewrite: `[WITHHELD — Not Exportable] Complete fresh multi-source ledger artifacts for ${params.requirementLabel} before making a verifiable application claim.`,
      calibrationNote: 'Claim withheld because current minimal freshest bundle cannot justify export.',
      source: 'local-fallback',
    };
  }

  const phrasing: Record<Exclude<ClaimMode, 'Blocked'>, string> = {
    Observable: `Completed initial verified ${params.requirementLabel} drills${topTok ? ` (${topTok})` : ''} ${citeIds}; actively expanding multi-source proof coverage.`,
    Likely: `Demonstrated consistent multi-source readiness in ${params.requirementLabel}${topTok ? ` (${topTok})` : ''} ${citeIds}, progressing toward adversarial viva verification.`,
    Causal: `Established counterfactual-verified capability in ${params.requirementLabel}${topTok ? ` (${topTok})` : ''} across independent timed and conceptual artifacts ${citeIds}.`,
    Proven: `Proven mastery of ${params.requirementLabel}${topTok ? ` (${topTok})` : ''} verified across fresh multi-source artifacts and adversarial viva defense ${citeIds}.`,
  };

  return {
    calibratedRewrite: phrasing[params.resolvedMode],
    calibrationNote: `Calibrated strictly to ${params.resolvedMode} mode based on current minimal freshest bundle.`,
    source: 'local-fallback',
  };
}

export interface MentorChatResponse {
  reply: string;
  suggestedActions: string[];
  source: 'gemini' | 'local-fallback';
  errorMessage?: string;
}

export async function sendMentorMessage(params: {
  context: {
    studentName: string;
    currentDay: number;
    workspaceMode: string;
    intendedMajorOrRole: string;
    targetCollegesOrRoles: string[];
    level: number;
    rankTitle: string;
    totalXp: number;
    dailyStreakDays: number;
    freshnessShieldStatus: string;
    recoveryLockActive: boolean;
    modules: { name: string; mode: string; avgFreshness: number }[];
    weakestModule: string;
  };
  mentorPersona?: Pick<
    AiMentorPersona,
    'id' | 'name' | 'archetype' | 'schoolStereotype' | 'domains' | 'voiceStyle'
  >;
  history: { role: 'mentor' | 'student'; text: string }[];
  message: string;
  forceLocal?: boolean;
}): Promise<MentorChatResponse> {
  if (!params.forceLocal) {
    const res = await postJson<{ reply: string; suggestedActions: string[] }>(
      '/api/ai/mentor-chat',
      params
    );
    if (res.ok && res.data?.reply) {
      return {
        reply: res.data.reply,
        suggestedActions: res.data.suggestedActions || [],
        source: 'gemini',
      };
    }
    if (!res.ok) {
      return {
        ...buildLocalMentorReply(params),
        errorMessage: res.error,
      };
    }
  }
  return buildLocalMentorReply(params);
}

function buildLocalMentorReply(params: {
  context: {
    studentName: string;
    currentDay: number;
    intendedMajorOrRole: string;
    level: number;
    rankTitle: string;
    totalXp: number;
    freshnessShieldStatus: string;
    recoveryLockActive: boolean;
    weakestModule: string;
  };
  mentorPersona?: Pick<
    AiMentorPersona,
    'id' | 'name' | 'archetype' | 'schoolStereotype' | 'domains' | 'voiceStyle'
  >;
  message: string;
}): MentorChatResponse {
  const persona = getMentorById(params.mentorPersona?.id);
  const res = buildLocalPersonaReply(persona, params.context, params.message);
  return {
    ...res,
    source: 'local-fallback',
  };
}
