import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AppState,
  AttributionConfidenceResult,
  ClaimFormat,
  ClaimMode,
  ClaimRecord,
  CohortVelocityPoint,
  CounterfactualDriftResult,
  EvaluatedClaim,
  EvaluatedOpportunity,
  GamificationSummary,
  LedgerArtifact,
  MarketplaceConsent,
  MentorMessage,
  MicroSession,
  ModuleId,
  OpportunityItem,
  PredictiveMilestone,
  PresetId,
  RoadmapPhase,
  SyllabusModule,
  TrackType,
  WeeklyCheckpointRecord,
} from '../types';
import {
  createDefaultMentorWelcome,
  createPresetState,
  PREDICTIVE_MILESTONES_BY_PRESET,
  SHARED_EXPORT_PLAN,
} from '../data/seedData';
import {
  computeArtifactFreshness,
  computeAttributionConfidence,
  computeCohortVelocity,
  computeCounterfactualDrift,
  evaluateClaim,
  evaluateExportPackGate,
  evaluateOpportunityAlignment,
} from '../lib/verificationEngine';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { computeGamificationSummary } from '../lib/gamificationEngine';
import {
  auth,
  loadUserCloudData,
  saveArtifactToCloud,
  saveCodeRunToCloud,
  signInWithGooglePrivate,
  signOutPrivate,
  syncUserProfileToCloud,
} from '../lib/firebase';
import type { CodingLanguageId } from '../data/codingChallenges';
import {
  evaluateMentorUnlocks,
  getMentorById,
  type EvaluatedMentor,
  type MentorId,
} from '../data/aiMentors';

const STORAGE_KEY = 'rance_os_state_v1';

interface AppContextValue {
  state: AppState;
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
  initialCodingLanguage: CodingLanguageId;
  setInitialCodingLanguage: (lang: CodingLanguageId) => void;
  openCodingLabWithLanguage: (lang: CodingLanguageId) => void;
  diagnosticOpen: boolean;
  setDiagnosticOpen: (open: boolean) => void;
  arenaOpen: boolean;
  setArenaOpen: (open: boolean) => void;
  arenaTargetArtifactId: string | null;
  openArenaForArtifact: (artifactId?: string) => void;
  mentorOpen: boolean;
  setMentorOpen: (open: boolean) => void;
  mentorDraftPrompt: string;
  setMentorDraftPrompt: (prompt: string) => void;
  openMentorWithPrompt: (prompt?: string) => void;
  openMentorWithPersona: (mentorId: MentorId, prompt?: string) => void;
  mentorRoster: EvaluatedMentor[];
  activeMentor: EvaluatedMentor;
  selectMentor: (mentorId: MentorId) => void;
  appendMentorTurn: (studentText: string, mentorText: string, mentorId?: string) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Private Firebase Auth & Cloud Sync
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  authUser: User | null;
  authLoading: boolean;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  cloudCodeRunsCount: number;
  signInPrivateAccount: () => Promise<void>;
  signOutPrivateAccount: () => Promise<void>;

  // Derived deterministic verification & gamification engine outputs
  evaluatedClaims: Record<string, EvaluatedClaim>;
  exportGate: ReturnType<typeof evaluateExportPackGate>;
  counterfactualDrift: CounterfactualDriftResult;
  cohortVelocity: CohortVelocityPoint[];
  attributionConfidence: AttributionConfidenceResult;
  evaluatedOpportunities: EvaluatedOpportunity[];
  predictiveMilestones: PredictiveMilestone[];
  avgLedgerFreshness: number;
  gamification: GamificationSummary;

  // State mutations
  enterDemoSandbox: (presetId: PresetId) => void;
  returnToLaunchpad: () => void;
  switchPreset: (presetId: PresetId) => void;
  resetCurrentPreset: () => void;
  toggleSimulatedDecay: () => void;
  setSimulatedDecayDays: (days: number) => void;
  logArtifactFromSession: (sessionId: string, artifact: Omit<LedgerArtifact, 'id' | 'loggedDay' | 'createdAtLabel'>) => LedgerArtifact;
  logCodeLabArtifact: (payload: {
    challengeId: string;
    language: CodingLanguageId;
    languageLabel: string;
    title: string;
    subjectModule: string;
    durationMs: number;
    runtimeUsed: string;
    xpAwarded: number;
    outputSnippet: string;
  }) => LedgerArtifact;
  addWeeklyCheckpoint: (checkpoint: Omit<WeeklyCheckpointRecord, 'weekNumber' | 'dayLogged'>) => void;
  recordArenaPass: (targetArtifact: LedgerArtifact, resilienceScore: number, verifiedTokens: string[], summary: string) => LedgerArtifact;
  triggerArenaFailureLock: (topic: string, resilienceScore: number) => void;
  clearRecoveryLockManualDemo: () => void;
  addClaim: (claim: Omit<ClaimRecord, 'id'>) => void;
  updateClaimText: (claimId: string, text: string) => void;
  updateClaimTargetMode: (claimId: string, mode: Exclude<ClaimMode, 'Blocked'>) => void;
  toggleClaimIncludeInExport: (claimId: string) => void;
  toggleClaimArtifactLink: (claimId: string, artifactId: string) => void;
  deleteClaim: (claimId: string) => void;
  saveOpportunityRewrite: (opportunityId: string, requirementId: string, copy: string) => void;
  updateMarketplaceConsent: (key: keyof MarketplaceConsent, val: boolean) => void;
  setOutcomeNetworkOptIn: (val: boolean) => void;
  setSelectedOutcomeClass: (cls: string) => void;
  applyDiagnosticPlan: (payload: {
    studentName: string;
    track: TrackType;
    targetCollegesOrRoles: string[];
    intendedMajorOrRole: string;
    examOrProgramFocus: string;
    baselineMockScore: number;
    weeklyStudyHours: number;
    learningStyle: string;
    personalityProfile: string;
    syllabusModules: SyllabusModule[];
    roadmapPhases: RoadmapPhase[];
    dailySessions: MicroSession[];
  }) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): AppState {
  const autoStart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && parsed.profile && Array.isArray(parsed.ledger) && Array.isArray(parsed.claims)) {
        const workspaceMode =
          parsed.workspaceMode ??
          (parsed.profile.presetId === 'custom' ? 'student-real' : 'demo-sandbox');
        const mentorMessages: MentorMessage[] =
          Array.isArray(parsed.mentorMessages) && parsed.mentorMessages.length > 0
            ? parsed.mentorMessages
            : createDefaultMentorWelcome(parsed.profile.studentName, workspaceMode !== 'student-real');

        return {
          ...(createPresetState('college-cs-ai')),
          ...parsed,
          workspaceMode,
          hasCompletedLaunchpad: autoStart ? true : Boolean(parsed.hasCompletedLaunchpad),
          mentorMessages,
        } as AppState;
      }
    }
  } catch {
    // Ignore corrupted storage and load clean default
  }

  const base = createPresetState('college-cs-ai');
  return autoStart ? { ...base, hasCompletedLaunchpad: true } : base;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [activeModule, setActiveModule] = useState<ModuleId>('command-center');
  const [initialCodingLanguage, setInitialCodingLanguage] = useState<CodingLanguageId>('python');
  const [diagnosticOpen, setDiagnosticOpen] = useState(false);
  const [arenaOpen, setArenaOpen] = useState(false);
  const [arenaTargetArtifactId, setArenaTargetArtifactId] = useState<string | null>(null);
  const [mentorOpen, setMentorOpen] = useState(false);
  const [mentorDraftPrompt, setMentorDraftPrompt] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Private Firebase Auth & Cloud Sync state
  const [authOpen, setAuthOpen] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>('idle');
  const [cloudCodeRunsCount, setCloudCodeRunsCount] = useState(0);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthLoading(false);
      if (!user) {
        setCloudSyncStatus('idle');
        setCloudCodeRunsCount(0);
        return;
      }

      setCloudSyncStatus('syncing');
      try {
        const snapshot = await loadUserCloudData(user);
        if (snapshot) {
          setCloudCodeRunsCount(snapshot.codeRunsCount);
          setState((prev) => {
            const existingIds = new Set(prev.ledger.map((a) => a.id));
            const mergedArtifacts = [
              ...snapshot.artifacts.filter((a) => !existingIds.has(a.id)),
              ...prev.ledger,
            ];
            return {
              ...prev,
              workspaceMode: snapshot.workspaceMode,
              hasCompletedLaunchpad: snapshot.hasCompletedLaunchpad || prev.hasCompletedLaunchpad,
              profile: {
                ...prev.profile,
                studentName: snapshot.displayName || prev.profile.studentName,
                intendedMajorOrRole: snapshot.intendedMajorOrRole || prev.profile.intendedMajorOrRole,
                examOrProgramFocus: snapshot.examOrProgramFocus || prev.profile.examOrProgramFocus,
                weeklyStudyHours: snapshot.weeklyStudyHours || prev.profile.weeklyStudyHours,
              },
              ledger: mergedArtifacts,
            };
          });
        } else {
          await syncUserProfileToCloud(user, state);
        }
        setCloudSyncStatus('synced');
      } catch {
        setCloudSyncStatus('offline');
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInPrivateAccount = async () => {
    const user = await signInWithGooglePrivate();
    setAuthUser(user);
    setCloudSyncStatus('syncing');
    try {
      await syncUserProfileToCloud(user, {
        ...state,
        profile: {
          ...state.profile,
          studentName: user.displayName || state.profile.studentName,
        },
      });
      setCloudSyncStatus('synced');
      showToast(`Signed in privately as ${user.displayName || user.email} — cloud save active.`);
    } catch {
      setCloudSyncStatus('offline');
      showToast(`Signed in as ${user.displayName || user.email}.`);
    }
  };

  const signOutPrivateAccount = async () => {
    await signOutPrivate();
    setAuthUser(null);
    setCloudSyncStatus('idle');
    setCloudCodeRunsCount(0);
    showToast('Signed out of your private Rance account.');
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const openArenaForArtifact = (artifactId?: string) => {
    setArenaTargetArtifactId(artifactId ?? state.ledger[0]?.id ?? null);
    setArenaOpen(true);
  };

  const openCodingLabWithLanguage = (lang: CodingLanguageId) => {
    setInitialCodingLanguage(lang);
    setState((prev) => ({
      ...prev,
      hasCompletedLaunchpad: true,
    }));
    setActiveModule('coding-lab');
  };

  const openMentorWithPrompt = (prompt?: string) => {
    if (prompt) {
      setMentorDraftPrompt(prompt);
    }
    setMentorOpen(true);
  };

  const appendMentorTurn = (studentText: string, mentorText: string, mentorId?: string) => {
    const now = new Date();
    const stamp = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setState((prev) => ({
      ...prev,
      mentorMessages: [
        ...prev.mentorMessages,
        {
          id: `MNT-S-${Date.now()}`,
          role: 'student',
          text: studentText,
          timestampLabel: stamp,
        },
        {
          id: `MNT-A-${Date.now() + 1}`,
          role: 'mentor',
          mentorId: mentorId || prev.selectedMentorId || 'friendly-senior',
          text: mentorText,
          timestampLabel: stamp,
        },
      ],
    }));
  };

  // Deterministic Verification Computations
  const evaluatedClaims = useMemo(() => {
    const map: Record<string, EvaluatedClaim> = {};
    for (const claim of state.claims) {
      map[claim.id] = evaluateClaim(
        claim,
        state.ledger,
        state.profile.currentDay,
        state.simulatedDecayDays,
        state.recoveryBufferLock
      );
    }
    return map;
  }, [state.claims, state.ledger, state.profile.currentDay, state.simulatedDecayDays, state.recoveryBufferLock]);

  const exportGate = useMemo(
    () => evaluateExportPackGate(state.claims, evaluatedClaims, state.recoveryBufferLock),
    [state.claims, evaluatedClaims, state.recoveryBufferLock]
  );

  const counterfactualDrift = useMemo(
    () =>
      computeCounterfactualDrift(
        state.profile,
        state.ledger,
        state.profile.currentDay,
        state.simulatedDecayDays
      ),
    [state.profile, state.ledger, state.simulatedDecayDays]
  );

  const cohortVelocity = useMemo(
    () =>
      computeCohortVelocity(
        state.profile,
        state.weeklyCheckpoints,
        state.simulatedDecayDays
      ),
    [state.profile, state.weeklyCheckpoints, state.simulatedDecayDays]
  );

  const attributionConfidence = useMemo(
    () =>
      computeAttributionConfidence(
        state.profile,
        state.ledger,
        evaluatedClaims,
        counterfactualDrift,
        state.profile.currentDay,
        state.simulatedDecayDays,
        state.recoveryBufferLock
      ),
    [
      state.profile,
      state.ledger,
      evaluatedClaims,
      counterfactualDrift,
      state.simulatedDecayDays,
      state.recoveryBufferLock,
    ]
  );

  const evaluatedOpportunities = useMemo(
    () =>
      evaluateOpportunityAlignment(
        state.opportunities,
        state.ledger,
        state.profile.currentDay,
        state.simulatedDecayDays,
        state.recoveryBufferLock,
        state.rewrittenOpportunityCopies
      ),
    [
      state.opportunities,
      state.ledger,
      state.profile.currentDay,
      state.simulatedDecayDays,
      state.recoveryBufferLock,
      state.rewrittenOpportunityCopies,
    ]
  );

  const avgLedgerFreshness = useMemo(() => {
    if (state.ledger.length === 0) return 0;
    const total = state.ledger.reduce(
      (sum, art) =>
        sum + computeArtifactFreshness(art, state.profile.currentDay, state.simulatedDecayDays),
      0
    );
    return Math.round(total / state.ledger.length);
  }, [state.ledger, state.profile.currentDay, state.simulatedDecayDays]);

  const predictiveMilestones = useMemo(() => {
    const presetKey: PresetId =
      state.profile.presetId === 'custom' ? 'college-cs-ai' : state.profile.presetId;
    const baseList = PREDICTIVE_MILESTONES_BY_PRESET[presetKey] || PREDICTIVE_MILESTONES_BY_PRESET['college-cs-ai'];
    return baseList.map((m) => {
      const hasMatchingFreshArtifact = state.ledger.some(
        (art) =>
          art.subjectModule.toLowerCase() === m.subjectModule.toLowerCase() &&
          art.artifactType === m.requiredArtifactType &&
          computeArtifactFreshness(art, state.profile.currentDay, state.simulatedDecayDays) >= 70
      );
      return {
        ...m,
        completed: hasMatchingFreshArtifact,
      };
    });
  }, [state.profile.presetId, state.ledger, state.profile.currentDay, state.simulatedDecayDays]);

  const gamification = useMemo(
    () =>
      computeGamificationSummary(
        state,
        evaluatedClaims,
        counterfactualDrift,
        avgLedgerFreshness
      ),
    [state, evaluatedClaims, counterfactualDrift, avgLedgerFreshness]
  );

  const mentorRoster = useMemo(
    () => evaluateMentorUnlocks(state, gamification),
    [state, gamification]
  );

  const activeMentor = useMemo(() => {
    const requested = mentorRoster.find((m) => m.id === state.selectedMentorId);
    if (requested && requested.unlocked) return requested;
    return mentorRoster[0];
  }, [mentorRoster, state.selectedMentorId]);

  const selectMentor = (mentorId: MentorId) => {
    const target = mentorRoster.find((m) => m.id === mentorId);
    if (!target) return;
    if (!target.unlocked) {
      showToast(`Locked: ${target.name} (${target.archetype}) — ${target.unlockRequirement}`);
      return;
    }
    setState((prev) => ({
      ...prev,
      selectedMentorId: mentorId,
    }));
    showToast(`Switched AI Mentor to ${target.name} (${target.archetype})`);
  };

  const openMentorWithPersona = (mentorId: MentorId, prompt?: string) => {
    const target = mentorRoster.find((m) => m.id === mentorId);
    if (target && target.unlocked) {
      setState((prev) => ({
        ...prev,
        selectedMentorId: mentorId,
      }));
    } else if (target) {
      showToast(`Goal to unlock ${target.name}: ${target.unlockRequirement}`);
    } else {
      void getMentorById(mentorId);
    }
    if (prompt) {
      setMentorDraftPrompt(prompt);
    }
    setMentorOpen(true);
  };

  // Actions
  const enterDemoSandbox = (presetId: PresetId) => {
    const fresh = createPresetState(presetId);
    setState({
      ...fresh,
      workspaceMode: 'demo-sandbox',
      hasCompletedLaunchpad: true,
    });
    setActiveModule('command-center');
    showToast(`Opened Day 34 Demo Sandbox: ${fresh.profile.studentName} (${fresh.profile.intendedMajorOrRole})`);
  };

  const returnToLaunchpad = () => {
    setState((prev) => ({
      ...prev,
      hasCompletedLaunchpad: false,
    }));
  };

  const switchPreset = (presetId: PresetId) => {
    const fresh = createPresetState(presetId);
    setState({
      ...fresh,
      workspaceMode: 'demo-sandbox',
      hasCompletedLaunchpad: true,
    });
    showToast(`Loaded Day 34 Demo Sandbox: ${fresh.profile.studentName} (${fresh.profile.intendedMajorOrRole})`);
  };

  const resetCurrentPreset = () => {
    const target: PresetId =
      state.profile.presetId === 'custom' ? 'college-cs-ai' : state.profile.presetId;
    const fresh = createPresetState(target);
    setState({
      ...fresh,
      workspaceMode: 'demo-sandbox',
      hasCompletedLaunchpad: true,
    });
    showToast('Restored clean Day 34 demo state.');
  };

  const toggleSimulatedDecay = () => {
    setState((prev) => {
      const nextDays = prev.simulatedDecayDays === 0 ? 14 : 0;
      return { ...prev, simulatedDecayDays: nextDays };
    });
  };

  const setSimulatedDecayDays = (days: number) => {
    setState((prev) => ({ ...prev, simulatedDecayDays: Math.max(0, Math.min(30, days)) }));
  };

  const logArtifactFromSession = (
    sessionId: string,
    artifactInput: Omit<LedgerArtifact, 'id' | 'loggedDay' | 'createdAtLabel'>
  ): LedgerArtifact => {
    const nextNum = 400 + state.ledger.length + 1;
    const newArtifact: LedgerArtifact = {
      ...artifactInput,
      id: `ART-${nextNum}`,
      loggedDay: state.profile.currentDay,
      createdAtLabel: `Day ${state.profile.currentDay} · Just now`,
    };

    setState((prev) => {
      const updatedModules = prev.profile.syllabusModules.map((mod) =>
        mod.name.toLowerCase() === newArtifact.subjectModule.toLowerCase()
          ? {
              ...mod,
              currentMasteryPct: Math.min(
                98,
                Math.round((mod.currentMasteryPct * 2 + newArtifact.scorePct) / 3)
              ),
            }
          : mod
      );

      // Automatically link fresh artifact to any existing claim on that same subject so user immediately sees improvements
      const updatedClaims = prev.claims.map((c) =>
        c.subjectModule.toLowerCase() === newArtifact.subjectModule.toLowerCase() &&
        !c.linkedArtifactIds.includes(newArtifact.id)
          ? { ...c, linkedArtifactIds: [...c.linkedArtifactIds, newArtifact.id] }
          : c
      );

      return {
        ...prev,
        profile: {
          ...prev.profile,
          currentCompositeScore: Math.min(
            98,
            Math.round((prev.profile.currentCompositeScore * 4 + newArtifact.scorePct) / 5)
          ),
          syllabusModules: updatedModules,
        },
        ledger: [newArtifact, ...prev.ledger],
        dailySessions: prev.dailySessions.map((s) =>
          s.id === sessionId ? { ...s, completed: true, loggedArtifactId: newArtifact.id } : s
        ),
        claims: updatedClaims,
      };
    });

    if (authUser) {
      void saveArtifactToCloud(authUser, newArtifact).catch(() => {});
    }

    showToast(`Saved [${newArtifact.id}] to Proof Vault — XP & skills updated!`);
    return newArtifact;
  };

  const logCodeLabArtifact = (payload: {
    challengeId: string;
    language: CodingLanguageId;
    languageLabel: string;
    title: string;
    subjectModule: string;
    durationMs: number;
    runtimeUsed: string;
    xpAwarded: number;
    outputSnippet: string;
  }): LedgerArtifact => {
    const nextNum = 500 + state.ledger.length + 1;
    const newArtifact: LedgerArtifact = {
      id: `CODE-${nextNum}`,
      title: payload.title,
      subjectModule: payload.subjectModule,
      artifactType: 'Lab / Code Build',
      loggedDay: state.profile.currentDay,
      createdAtLabel: `Day ${state.profile.currentDay} · ${payload.languageLabel} Lab`,
      scorePct: 95,
      durationMinutes: 10,
      halfLifeDays: 21,
      verifiedTokens: ['95%', `${payload.durationMs}ms`, payload.languageLabel],
      summary: `Passed ${payload.languageLabel} challenge via ${payload.runtimeUsed}. Output: ${payload.outputSnippet || 'Passed all checks.'}`,
      difficultyTier: 'Standard',
      misconceptionsResolved: [`Verified ${payload.languageLabel} coding skill`],
    };

    setState((prev) => ({
      ...prev,
      ledger: [newArtifact, ...prev.ledger],
      profile: {
        ...prev.profile,
        currentCompositeScore: Math.min(98, prev.profile.currentCompositeScore + 1),
        syllabusModules: prev.profile.syllabusModules.map((mod, idx) =>
          idx === 0 || mod.name.toLowerCase() === payload.subjectModule.toLowerCase()
            ? { ...mod, currentMasteryPct: Math.min(98, mod.currentMasteryPct + 3) }
            : mod
        ),
      },
      claims: prev.claims.map((c) =>
        c.subjectModule.toLowerCase() === payload.subjectModule.toLowerCase() &&
        !c.linkedArtifactIds.includes(newArtifact.id)
          ? { ...c, linkedArtifactIds: [...c.linkedArtifactIds, newArtifact.id] }
          : c
      ),
    }));

    setCloudCodeRunsCount((c) => c + 1);

    if (authUser) {
      void saveArtifactToCloud(authUser, newArtifact).catch(() => {});
      void saveCodeRunToCloud(authUser, {
        challengeId: payload.challengeId,
        language: payload.language,
        title: payload.title,
        passed: true,
        durationMs: payload.durationMs,
        runtimeUsed: payload.runtimeUsed,
        xpAwarded: payload.xpAwarded,
      }).catch(() => {});
    }

    showToast(`Saved ${payload.languageLabel} build [${newArtifact.id}] to Proof Vault (+${payload.xpAwarded} XP)!`);
    return newArtifact;
  };

  const addWeeklyCheckpoint = (
    checkpoint: Omit<WeeklyCheckpointRecord, 'weekNumber' | 'dayLogged'>
  ) => {
    const nextWeek = (state.weeklyCheckpoints[state.weeklyCheckpoints.length - 1]?.weekNumber || 0) + 1;
    const newCheckpoint: WeeklyCheckpointRecord = {
      ...checkpoint,
      weekNumber: nextWeek,
      dayLogged: state.profile.currentDay,
    };

    const artId = `ART-${400 + state.ledger.length + 1}`;
    const checkpointArtifact: LedgerArtifact = {
      id: artId,
      title: `Week ${nextWeek} Cumulative Curriculum Checkpoint`,
      subjectModule: state.profile.syllabusModules[0]?.name || 'Cross-Curriculum',
      artifactType: 'Weekly Checkpoint',
      loggedDay: state.profile.currentDay,
      createdAtLabel: `Day ${state.profile.currentDay} · Just now`,
      scorePct: checkpoint.cumulativeScorePct,
      durationMinutes: 25,
      halfLifeDays: 20,
      verifiedTokens: [`${checkpoint.cumulativeScorePct}%`, '25m', `Wk ${nextWeek}`],
      summary: checkpoint.whySummary,
      difficultyTier: 'Adversarial',
      misconceptionsResolved: checkpoint.nextWeekGatingTargets.slice(0, 1),
    };

    setState((prev) => ({
      ...prev,
      weeklyCheckpoints: [...prev.weeklyCheckpoints, newCheckpoint],
      lastWeeklyReport: newCheckpoint,
      ledger: [checkpointArtifact, ...prev.ledger],
      profile: {
        ...prev.profile,
        currentCompositeScore: Math.round(
          (prev.profile.currentCompositeScore + checkpoint.cumulativeScorePct) / 2
        ),
      },
    }));

    showToast(`Week ${nextWeek} checkpoint & [${artId}] logged to Proof Ledger.`);
  };

  const recordArenaPass = (
    targetArtifact: LedgerArtifact,
    resilienceScore: number,
    verifiedTokens: string[],
    summary: string
  ): LedgerArtifact => {
    const artId = `ART-${400 + state.ledger.length + 1}`;
    const arenaArt: LedgerArtifact = {
      id: artId,
      title: `${targetArtifact.subjectModule} Professor Viva Defense`,
      subjectModule: targetArtifact.subjectModule,
      artifactType: 'Arena Defense',
      loggedDay: state.profile.currentDay,
      createdAtLabel: `Day ${state.profile.currentDay} · Just now`,
      scorePct: resilienceScore,
      durationMinutes: 14,
      halfLifeDays: 22,
      verifiedTokens:
        verifiedTokens.length > 0 ? verifiedTokens : [`${resilienceScore}%`, '14m', '3/3'],
      summary,
      difficultyTier: 'Adversarial',
      misconceptionsResolved: [],
      resilienceScore,
    };

    setState((prev) => ({
      ...prev,
      ledger: [arenaArt, ...prev.ledger],
      // Passing a fresh viva clears any active Recovery Lock
      recoveryBufferLock: {
        active: false,
        remainingDays: 0,
        triggeredByTopic: '',
        triggeredScore: 0,
        freshnessPenaltyBoost: 0,
        fusionThresholdBoost: 0,
      },
      claims: prev.claims.map((c) =>
        c.subjectModule.toLowerCase() === targetArtifact.subjectModule.toLowerCase()
          ? { ...c, linkedArtifactIds: [...c.linkedArtifactIds, artId] }
          : c
      ),
    }));

    showToast(`Viva PASSED (${resilienceScore}/100) — Arena Defense [${artId}] logged.`);
    return arenaArt;
  };

  const triggerArenaFailureLock = (topic: string, resilienceScore: number) => {
    setState((prev) => ({
      ...prev,
      recoveryBufferLock: {
        active: true,
        remainingDays: 7,
        triggeredByTopic: topic,
        triggeredScore: resilienceScore,
        freshnessPenaltyBoost: 10,
        fusionThresholdBoost: 1,
      },
    }));
    showToast(`Viva score ${resilienceScore}/100 < 75 — 7-Day Recovery Buffer Lock activated.`);
  };

  const clearRecoveryLockManualDemo = () => {
    setState((prev) => ({
      ...prev,
      recoveryBufferLock: {
        active: false,
        remainingDays: 0,
        triggeredByTopic: '',
        triggeredScore: 0,
        freshnessPenaltyBoost: 0,
        fusionThresholdBoost: 0,
      },
    }));
    showToast('7-Day Recovery Buffer cleared.');
  };

  const addClaim = (claim: Omit<ClaimRecord, 'id'>) => {
    const id = `CLM-${Date.now().toString().slice(-4)}`;
    setState((prev) => ({
      ...prev,
      claims: [{ ...claim, id }, ...prev.claims],
    }));
    showToast(`Added claim "${claim.title}" to Claim Builder.`);
  };

  const updateClaimText = (claimId: string, text: string) => {
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) => (c.id === claimId ? { ...c, text } : c)),
    }));
  };

  const updateClaimTargetMode = (claimId: string, targetMode: Exclude<ClaimMode, 'Blocked'>) => {
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) => (c.id === claimId ? { ...c, targetMode } : c)),
    }));
  };

  const toggleClaimIncludeInExport = (claimId: string) => {
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) =>
        c.id === claimId ? { ...c, includeInExport: !c.includeInExport } : c
      ),
    }));
  };

  const toggleClaimArtifactLink = (claimId: string, artifactId: string) => {
    setState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) => {
        if (c.id !== claimId) return c;
        const exists = c.linkedArtifactIds.includes(artifactId);
        return {
          ...c,
          linkedArtifactIds: exists
            ? c.linkedArtifactIds.filter((id) => id !== artifactId)
            : [...c.linkedArtifactIds, artifactId],
        };
      }),
    }));
  };

  const deleteClaim = (claimId: string) => {
    setState((prev) => ({
      ...prev,
      claims: prev.claims.filter((c) => c.id !== claimId),
    }));
  };

  const saveOpportunityRewrite = (
    opportunityId: string,
    requirementId: string,
    copy: string
  ) => {
    setState((prev) => ({
      ...prev,
      rewrittenOpportunityCopies: {
        ...prev.rewrittenOpportunityCopies,
        [`${opportunityId}:${requirementId}`]: copy,
      },
    }));
  };

  const updateMarketplaceConsent = (key: keyof MarketplaceConsent, val: boolean) => {
    setState((prev) => ({
      ...prev,
      marketplaceConsent: {
        ...prev.marketplaceConsent,
        [key]: val,
      },
    }));
  };

  const setOutcomeNetworkOptIn = (val: boolean) => {
    setState((prev) => ({ ...prev, outcomeNetworkOptIn: val }));
  };

  const setSelectedOutcomeClass = (cls: string) => {
    setState((prev) => ({ ...prev, selectedOutcomeClass: cls }));
  };

  const applyDiagnosticPlan = (payload: {
    studentName: string;
    track: TrackType;
    targetCollegesOrRoles: string[];
    intendedMajorOrRole: string;
    examOrProgramFocus: string;
    baselineMockScore: number;
    weeklyStudyHours: number;
    learningStyle: string;
    personalityProfile: string;
    syllabusModules: SyllabusModule[];
    roadmapPhases: RoadmapPhase[];
    dailySessions: MicroSession[];
  }) => {
    const starterArt: LedgerArtifact = {
      id: 'ART-001',
      title: `Week 0 / Day 1 Baseline Diagnostic Audit (${payload.intendedMajorOrRole})`,
      subjectModule: payload.syllabusModules[0]?.name || payload.intendedMajorOrRole,
      artifactType: 'Weekly Checkpoint',
      loggedDay: 1,
      createdAtLabel: 'Day 1 · Diagnostic Baseline',
      scorePct: payload.baselineMockScore,
      durationMinutes: 15,
      halfLifeDays: 18,
      verifiedTokens: [`${payload.baselineMockScore}%`, '15m', `${payload.weeklyStudyHours}hrs`],
      summary: `Initial baseline skill audit establishing Day-1 starter evidence (${payload.baselineMockScore}%) for ${payload.intendedMajorOrRole}.`,
      difficultyTier: 'Foundational',
      misconceptionsResolved: ['Baseline prerequisite map calibrated'],
    };

    const starterClaim: ClaimRecord = {
      id: 'CLM-001',
      title: `${payload.intendedMajorOrRole} Day-1 Baseline Evidence`,
      format: (payload.track === 'career' ? 'ATS Resume Bullet' : 'College Activity') as ClaimFormat,
      targetMode: 'Observable',
      subjectModule: starterArt.subjectModule,
      text: `Completed verified baseline diagnostic benchmark at ${payload.baselineMockScore}% in 15m across ${payload.weeklyStudyHours}hrs weekly execution commitment [ART-001].`,
      linkedArtifactIds: ['ART-001'],
      includeInExport: true,
    };

    const customOpportunities: OpportunityItem[] = (
      payload.targetCollegesOrRoles.length > 0
        ? payload.targetCollegesOrRoles
        : [`${payload.intendedMajorOrRole} Honors Target`]
    )
      .slice(0, 3)
      .map((target, idx) => {
        const primaryMod = payload.syllabusModules[idx % payload.syllabusModules.length]?.name || starterArt.subjectModule;
        const secondaryMod =
          payload.syllabusModules[(idx + 1) % payload.syllabusModules.length]?.name || primaryMod;
        return {
          id: `OPP-CUS-${idx + 1}`,
          name: target,
          organization:
            payload.track === 'career'
              ? 'Early Job & Internship Preview Track'
              : 'Target Admissions / Academic Program',
          category:
            payload.track === 'career'
              ? 'Technical Internship'
              : idx === 0
                ? 'College Program'
                : idx === 1
                  ? 'Honors Major'
                  : 'Merit Scholarship',
          deadlineLabel: '90-Day Target Window',
          weeklyRefreshLabel: 'Day 1 Calibrated',
          competitiveness: idx === 0 ? 'Highly Selective' : 'Selective',
          description: `Custom Day-1 alignment pack mapping your ${payload.intendedMajorOrRole} syllabus artifacts directly to ${target}.`,
          requirements: [
            {
              id: `REQ-CUS-${idx + 1}-A`,
              label: `${primaryMod} Multi-Source Depth`,
              subjectModule: primaryMod,
              expectedMode: idx === 0 ? 'Proven' : 'Causal',
              requiredArtifactTypes: ['Timed Problem Set', 'Socratic Teach-Back', 'Arena Defense'],
              freshnessWindowDays: 14,
              sampleClaimText: `Verified ${primaryMod} mastery built across timed problem sets, teach-backs, and Professor Viva defense.`,
            },
            {
              id: `REQ-CUS-${idx + 1}-B`,
              label: `${secondaryMod} Applied Evidence`,
              subjectModule: secondaryMod,
              expectedMode: 'Likely',
              requiredArtifactTypes: ['Timed Problem Set', 'Lab / Code Build'],
              freshnessWindowDays: 21,
              sampleClaimText: `Consistent multi-source progress in ${secondaryMod} backed by timed drills and project builds.`,
            },
          ],
        };
      });

    setState((prev) => ({
      ...prev,
      workspaceMode: 'student-real',
      hasCompletedLaunchpad: true,
      profile: {
        presetId: 'custom',
        studentName: payload.studentName || 'Student',
        currentDay: 1,
        totalDays: 90,
        track: payload.track,
        targetCollegesOrRoles: payload.targetCollegesOrRoles,
        intendedMajorOrRole: payload.intendedMajorOrRole,
        examOrProgramFocus: payload.examOrProgramFocus,
        baselineMockScore: payload.baselineMockScore,
        currentCompositeScore: payload.baselineMockScore,
        weeklyStudyHours: payload.weeklyStudyHours,
        learningStyle: payload.learningStyle,
        personalityProfile: payload.personalityProfile,
        syllabusModules: payload.syllabusModules,
        roadmapPhases: payload.roadmapPhases,
        exportPlan: SHARED_EXPORT_PLAN,
        day1OpportunityLinks: customOpportunities.map((opp, idx) => ({
          opportunityId: opp.id,
          title: opp.name,
          category: opp.category,
          expectedArtifactTypes: ['Timed Problem Set', 'Lab / Code Build', 'Arena Defense'],
          freshnessWindowDays: 14,
          targetClaimMode: idx === 0 ? 'Proven' : 'Causal',
        })),
      },
      ledger: [starterArt],
      dailySessions: payload.dailySessions,
      weeklyCheckpoints: [
        {
          weekNumber: 1,
          dayLogged: 1,
          cumulativeScorePct: payload.baselineMockScore,
          conceptualGapPct: 45,
          prerequisiteGapPct: 35,
          timePressureErrorPct: 20,
          probabilityDelta: 0,
          whySummary:
            'Day-1 baseline diagnostic completed. Complete Daily Loop quests to build Multi-Source Evidence Fusion and stack Proof XP.',
          nextWeekGatingTargets: payload.dailySessions.slice(0, 3).map((s) => s.title),
        },
      ],
      claims: [starterClaim],
      opportunities: customOpportunities,
      rewrittenOpportunityCopies: {},
      simulatedDecayDays: 0,
      recoveryBufferLock: {
        active: false,
        remainingDays: 0,
        triggeredByTopic: '',
        triggeredScore: 0,
        freshnessPenaltyBoost: 0,
        fusionThresholdBoost: 0,
      },
      lastWeeklyReport: null,
      mentorMessages: createDefaultMentorWelcome(payload.studentName || 'Student', false),
    }));

    setDiagnosticOpen(false);
    setActiveModule('command-center');
    showToast(`Day 1 workspace launched for ${payload.studentName || 'Student'} — Founding Squad badge unlocked (+50 XP)!`);
  };

  return (
    <AppContext.Provider
      value={{
        state,
        activeModule,
        setActiveModule,
        initialCodingLanguage,
        setInitialCodingLanguage,
        openCodingLabWithLanguage,
        diagnosticOpen,
        setDiagnosticOpen,
        arenaOpen,
        setArenaOpen,
        arenaTargetArtifactId,
        openArenaForArtifact,
        mentorOpen,
        setMentorOpen,
        mentorDraftPrompt,
        setMentorDraftPrompt,
        openMentorWithPrompt,
        openMentorWithPersona,
        mentorRoster,
        activeMentor,
        selectMentor,
        appendMentorTurn,
        toastMessage,
        showToast,
        authOpen,
        setAuthOpen,
        authUser,
        authLoading,
        cloudSyncStatus,
        cloudCodeRunsCount,
        signInPrivateAccount,
        signOutPrivateAccount,
        evaluatedClaims,
        exportGate,
        counterfactualDrift,
        cohortVelocity,
        attributionConfidence,
        evaluatedOpportunities,
        predictiveMilestones,
        avgLedgerFreshness,
        gamification,
        enterDemoSandbox,
        returnToLaunchpad,
        switchPreset,
        resetCurrentPreset,
        toggleSimulatedDecay,
        setSimulatedDecayDays,
        logArtifactFromSession,
        logCodeLabArtifact,
        addWeeklyCheckpoint,
        recordArenaPass,
        triggerArenaFailureLock,
        clearRecoveryLockManualDemo,
        addClaim,
        updateClaimText,
        updateClaimTargetMode,
        toggleClaimIncludeInExport,
        toggleClaimArtifactLink,
        deleteClaim,
        saveOpportunityRewrite,
        updateMarketplaceConsent,
        setOutcomeNetworkOptIn,
        setSelectedOutcomeClass,
        applyDiagnosticPlan,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
