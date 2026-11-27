import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Dices,
  Loader2,
  MessageSquareHeart,
  Play,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getQuestXpReward } from '../lib/gamificationEngine';
import { generateWeeklyReport } from '../services/geminiService';
import type { ArtifactType, MicroSession } from '../types';
import { TutorSessionModal } from './TutorSessionModal';

const SURPRISE_QUEST_PROMPTS: Array<{
  artifactType: ArtifactType;
  difficulty: MicroSession['difficulty'];
  durationMinutes: number;
  titlePrefix: string;
  gapTemplate: (subject: string) => string;
  promptTemplate: (subject: string, seed: number) => string;
  rubric: string;
}> = [
  {
    artifactType: 'Timed Problem Set',
    difficulty: 'Adaptive Core',
    durationMinutes: 15,
    titlePrefix: 'Surprise Edge-Case Sprint',
    gapTemplate: (s) => `Testing unpredictable boundary cases in ${s}`,
    promptTemplate: (s, seed) =>
      `Surprise Challenge #${seed}: Pick one core theorem, algorithm, or rule in ${s}. Construct a concrete example where a naive shortcut fails, then prove step-by-step how to fix it.`,
    rubric: 'Explicit assumption check, counterexample construction, step-by-step fix.',
  },
  {
    artifactType: 'Socratic Teach-Back',
    difficulty: 'Adaptive Core',
    durationMinutes: 12,
    titlePrefix: 'Blind Teach-Back',
    gapTemplate: (s) => `Explaining ${s} from first principles without memorized notes`,
    promptTemplate: (s, seed) =>
      `Surprise Teach-Back #${seed}: Teach the most misunderstood concept in ${s} to a smart freshman in 4-6 clear sentences — include why it works and one concrete numerical or real-world example.`,
    rubric: 'Plain-English causal explanation, zero buzzword hand-waving, concrete example.',
  },
  {
    artifactType: 'Error-Analysis Drill',
    difficulty: 'Prerequisite Repair',
    durationMinutes: 15,
    titlePrefix: 'Spot-the-Flaw Debug',
    gapTemplate: (s) => `Catching subtle prerequisite traps in ${s}`,
    promptTemplate: (s, seed) =>
      `Surprise Bug Hunt #${seed}: A classmate got the wrong answer in ${s} because they skipped checking a precondition. Describe the most common precondition people forget in ${s}, what breaks when it fails, and how to test for it in 30 seconds.`,
    rubric: 'Root-cause diagnosis, failure consequence, fast verification checklist.',
  },
  {
    artifactType: 'Lab / Code Build',
    difficulty: 'High-Rigor Stretch',
    durationMinutes: 20,
    titlePrefix: 'Mini-Design Challenge',
    gapTemplate: (s) => `Applying ${s} under realistic scaling constraints`,
    promptTemplate: (s, seed) =>
      `Surprise Design #${seed}: Suppose the problem scale in ${s} grows by ${10 + (seed % 9) * 10}x overnight. Which step bottlenecks first, what trade-off would you make, and how would you verify your output stays accurate?`,
    rubric: 'Bottleneck identification, quantitative trade-off, verification plan.',
  },
];

export function createSurpriseSession(subjects: string[], learningStyle: string): MicroSession {
  const safeSubjects = subjects.length > 0 ? subjects : ['Core Problem Solving'];
  const subject = safeSubjects[Math.floor(Math.random() * safeSubjects.length)];
  const tpl = SURPRISE_QUEST_PROMPTS[Math.floor(Math.random() * SURPRISE_QUEST_PROMPTS.length)];
  const seed = 100 + Math.floor(Math.random() * 899);
  return {
    id: `SURPRISE-${Date.now()}-${seed}`,
    title: `${tpl.titlePrefix}: ${subject}`,
    subjectModule: subject,
    artifactType: tpl.artifactType,
    durationMinutes: tpl.durationMinutes,
    difficulty: tpl.difficulty,
    learningStyleHook: learningStyle,
    gapTargeted: tpl.gapTemplate(subject),
    promptQuestion: tpl.promptTemplate(subject, seed),
    rubricFocus: tpl.rubric,
    completed: false,
  };
}

export function DailyLoopView() {
  const { state, addWeeklyCheckpoint, openMentorWithPrompt } = useApp();
  const [activeSession, setActiveSession] = useState<MicroSession | null>(null);

  // Weekly Checkpoint Interactive Runner state
  const [checkpointScore, setCheckpointScore] = useState(88);
  const [conceptualGap, setConceptualGap] = useState(30);
  const [prereqGap, setPrereqGap] = useState(40);
  const [timeGap, setTimeGap] = useState(30);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const completedCount = state.dailySessions.filter((s) => s.completed).length;
  const totalMinutes = state.dailySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const latestCheckpoint =
    state.lastWeeklyReport || state.weeklyCheckpoints[state.weeklyCheckpoints.length - 1];

  const subjectNames = state.profile.syllabusModules.map((m) => m.name);

  const handleLaunchSurpriseQuest = () => {
    const surprise = createSurpriseSession(subjectNames, state.profile.learningStyle);
    setActiveSession(surprise);
  };

  const handleRunWeeklyReport = async (forceLocal = false) => {
    setReportError(null);
    setReportLoading(true);
    const totalErr = Math.max(1, conceptualGap + prereqGap + timeGap);
    const normalized = {
      conceptualGapPct: Math.round((conceptualGap / totalErr) * 100),
      prerequisiteGapPct: Math.round((prereqGap / totalErr) * 100),
      timePressureErrorPct:
        100 -
        Math.round((conceptualGap / totalErr) * 100) -
        Math.round((prereqGap / totalErr) * 100),
    };

    const res = await generateWeeklyReport({
      profile: state.profile,
      ledger: state.ledger,
      checkpointScore,
      errorBreakdown: normalized,
      forceLocal,
    });

    setReportLoading(false);

    if (res.errorMessage && !forceLocal) {
      setReportError(res.errorMessage);
      return;
    }

    addWeeklyCheckpoint({
      cumulativeScorePct: checkpointScore,
      ...normalized,
      probabilityDelta: res.probabilityDelta,
      whySummary: res.whySummary,
      nextWeekGatingTargets: res.nextWeekGatingTargets,
    });
  };

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <section className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-xl">
        <div>
          <p className="text-xs font-mono text-fuchsia-300">
            Day {state.profile.currentDay} Adaptive Queue · {state.profile.learningStyle}
          </p>
          <h2 className="font-display text-xl font-bold text-white mt-1">
            Daily Quests &amp; Random Practice
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Finish a scheduled quest or spin a surprise random question — every run logs verified XP
            to your Proof Vault.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0 border-t lg:border-t-0 pt-4 lg:pt-0 border-white/10">
          <div className="flex items-center gap-5">
            <div>
              <p className="text-[11px] text-slate-400">Completed Today</p>
              <p className="font-mono text-xl font-bold text-white tabular-nums">
                {completedCount}/{state.dailySessions.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Planned Focus</p>
              <p className="font-mono text-xl font-bold text-violet-300 tabular-nums">
                {totalMinutes}m
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunchSurpriseQuest}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rance-cta-gradient rounded-xl shadow-lg shadow-fuchsia-600/25 transition-all whitespace-nowrap"
          >
            <Dices className="w-4 h-4" aria-hidden="true" />
            <span>Shuffle Random Quest</span>
          </button>
        </div>
      </section>

      {/* Adaptive Micro-Sessions List */}
      <section className="space-y-3">
        <div className="bg-[#130c2b]/95 border border-white/10 rounded-2xl divide-y divide-white/10 overflow-hidden shadow-xl">
          {state.dailySessions.map((session) => {
            const xpReward = getQuestXpReward(session.artifactType);
            return (
              <div
                key={session.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-white/[0.03] transition-colors"
              >
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold text-violet-200">{session.subjectModule}</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.artifactType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {session.durationMinutes} min
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{session.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-fuchsia-300 tabular-nums">
                      +{xpReward} XP
                    </span>
                  </div>

                  <h3 className="font-display text-base font-semibold text-white">
                    {session.title}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    Target gap: {session.gapTargeted}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openMentorWithPrompt(
                        `Help me warm up for "${session.title}" in ${session.subjectModule} without giving away the answer!`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 rounded-xl hover:bg-fuchsia-500/25 transition-colors whitespace-nowrap"
                  >
                    <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ask Mentor</span>
                  </button>

                  {session.completed ? (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Logged [{session.loggedArtifactId}]</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveSession(session)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/10 border border-white/15 rounded-xl hover:bg-white/15 whitespace-nowrap"
                      >
                        Practice Again
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveSession(session)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl shadow-md shadow-fuchsia-600/20 transition-all whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start Quest (+{xpReward} XP)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Weekly Evidence Cycle & Root-Cause "Why + Next Week" Report */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Weekly Checkpoint &amp; Error Audit
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Log your weekly mini-mock score to generate a &ldquo;Why + Next Week&rdquo; plan.
            </p>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="wk-score" className="font-medium text-slate-200">
                  Weekly Checkpoint Score
                </label>
                <span className="font-mono font-semibold text-fuchsia-300 tabular-nums">
                  {checkpointScore}%
                </span>
              </div>
              <input
                id="wk-score"
                type="range"
                min={50}
                max={99}
                value={checkpointScore}
                onChange={(e) => setCheckpointScore(Number(e.target.value))}
                className="w-full accent-fuchsia-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <label htmlFor="err-concept" className="block text-[11px] text-slate-300 mb-1">
                  Conceptual ({conceptualGap}%)
                </label>
                <input
                  id="err-concept"
                  type="number"
                  min={0}
                  max={100}
                  value={conceptualGap}
                  onChange={(e) => setConceptualGap(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0b061c] text-white border border-white/15 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="err-prereq" className="block text-[11px] text-slate-300 mb-1">
                  Prerequisite ({prereqGap}%)
                </label>
                <input
                  id="err-prereq"
                  type="number"
                  min={0}
                  max={100}
                  value={prereqGap}
                  onChange={(e) => setPrereqGap(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0b061c] text-white border border-white/15 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="err-time" className="block text-[11px] text-slate-300 mb-1">
                  Time Pressure ({timeGap}%)
                </label>
                <input
                  id="err-time"
                  type="number"
                  min={0}
                  max={100}
                  value={timeGap}
                  onChange={(e) => setTimeGap(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0b061c] text-white border border-white/15 rounded-lg"
                />
              </div>
            </div>

            {reportError && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{reportError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRunWeeklyReport(true)}
                  className="px-3 py-1.5 rounded-lg bg-white/15 text-white text-xs font-medium hover:bg-white/25"
                >
                  Generate Local Ledger Report
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={reportLoading}
              onClick={() => handleRunWeeklyReport(false)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rance-cta-gradient rounded-xl disabled:opacity-60 transition-all"
            >
              {reportLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Synthesizing Report...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate &ldquo;Why + Next Week&rdquo; Report</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Latest Ledger-Grounded Report Output */}
        <div className="xl:col-span-7 bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Ledger-Grounded &ldquo;Why + Next Week&rdquo; Analysis
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Week {latestCheckpoint?.weekNumber || 1} · Day {latestCheckpoint?.dayLogged || 1} ·
                Cumulative Score{' '}
                <span className="font-mono font-semibold text-white">
                  {latestCheckpoint?.cumulativeScorePct || 0}%
                </span>
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
              {latestCheckpoint && latestCheckpoint.probabilityDelta >= 0
                ? `+${latestCheckpoint.probabilityDelta}%`
                : `${latestCheckpoint?.probabilityDelta || 0}%`}{' '}
              band shift
            </span>
          </div>

          {latestCheckpoint ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">
                {latestCheckpoint.whySummary}
              </p>

              <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/10">
                <div className="p-3 rounded-xl bg-[#1a1138] border border-white/10">
                  <p className="text-[11px] text-slate-400">Conceptual Gaps</p>
                  <p className="font-mono text-base font-semibold text-white tabular-nums mt-0.5">
                    {latestCheckpoint.conceptualGapPct}%
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#1a1138] border border-white/10">
                  <p className="text-[11px] text-slate-400">Prerequisite Gaps</p>
                  <p className="font-mono text-base font-semibold text-amber-300 tabular-nums mt-0.5">
                    {latestCheckpoint.prerequisiteGapPct}%
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#1a1138] border border-white/10">
                  <p className="text-[11px] text-slate-400">Time-Pressure Errors</p>
                  <p className="font-mono text-base font-semibold text-sky-300 tabular-nums mt-0.5">
                    {latestCheckpoint.timePressureErrorPct}%
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <p className="text-xs font-semibold text-white">
                  Next Week&apos;s Recalibrated Targets
                </p>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {latestCheckpoint.nextWeekGatingTargets.map((target, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ClipboardCheck
                        className="w-3.5 h-3.5 text-fuchsia-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{target}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Run your first weekly checkpoint to generate root-cause analysis.
            </p>
          )}
        </div>
      </section>

      {/* Interactive AI Tutor Session Runner Modal */}
      {activeSession && (
        <TutorSessionModal
          session={activeSession}
          onShuffleSession={() =>
            setActiveSession(createSurpriseSession(subjectNames, state.profile.learningStyle))
          }
          onClose={() => setActiveSession(null)}
        />
      )}
    </div>
  );
}
