import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Lock,
  Send,
  Swords,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { runArenaJudgeTurn } from '../services/geminiService';

interface JudgeTurn {
  role: 'judge' | 'student';
  text: string;
}

export function PressureTestArenaModal() {
  const {
    state,
    arenaOpen,
    setArenaOpen,
    arenaTargetArtifactId,
    recordArenaPass,
    triggerArenaFailureLock,
  } = useApp();

  const [selectedArtifactId, setSelectedArtifactId] = useState<string>('');
  const [mode, setMode] = useState<'viva-3' | 'quick'>('viva-3');
  const [round, setRound] = useState(0);
  const [turns, setTurns] = useState<JudgeTurn[]>([]);
  const [answer, setAnswer] = useState('');
  const [showTip, setShowTip] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [finalVerdict, setFinalVerdict] = useState<{
    passed: boolean;
    resilienceScore: number;
    critique: string;
    loggedArtifactId?: string;
  } | null>(null);

  const targetArtifact =
    state.ledger.find((a) => a.id === (selectedArtifactId || arenaTargetArtifactId)) ||
    state.ledger[0];

  useEffect(() => {
    if (arenaOpen) {
      setSelectedArtifactId(arenaTargetArtifactId || state.ledger[0]?.id || '');
      setRound(0);
      setTurns([]);
      setAnswer('');
      setShowTip(false);
      setErrorMsg(null);
      setFinalVerdict(null);
    }
  }, [arenaOpen, arenaTargetArtifactId, state.ledger]);

  if (!arenaOpen || !targetArtifact) return null;

  const startDefense = async (forceLocal = false) => {
    setErrorMsg(null);
    setLoading(true);
    const res = await runArenaJudgeTurn({
      artifact: targetArtifact,
      mode,
      round: 0,
      history: [],
      defenseAnswer: '',
      forceLocal,
    });
    setLoading(false);

    if (res.errorMessage && !forceLocal) {
      setErrorMsg(res.errorMessage);
      return;
    }

    setTurns([
      {
        role: 'judge',
        text: `${res.judgeCritique}\n\nChallenge 1: ${res.nextChallengeQuestion}`,
      },
    ]);
    setRound(1);
  };

  const submitDefense = async (forceLocal = false) => {
    const trimmed = answer.trim();
    if (!trimmed) return;

    setErrorMsg(null);
    setLoading(true);

    const nextTurns = [...turns, { role: 'student' as const, text: trimmed }];
    if (!forceLocal) {
      setTurns(nextTurns);
      setAnswer('');
    }

    const res = await runArenaJudgeTurn({
      artifact: targetArtifact,
      mode,
      round,
      history: nextTurns,
      defenseAnswer: trimmed,
      forceLocal,
    });

    setLoading(false);

    if (res.errorMessage && !forceLocal) {
      setErrorMsg(res.errorMessage);
      setAnswer(trimmed);
      setTurns(turns);
      return;
    }

    const updatedTurns = forceLocal
      ? [...turns, { role: 'student' as const, text: trimmed }]
      : nextTurns;

    const judgeMsg = res.verdictFinal
      ? res.judgeCritique
      : `${res.judgeCritique}\n\nEscalating Challenge (Round ${round + 1}/3): ${res.nextChallengeQuestion}`;

    setTurns([...updatedTurns, { role: 'judge', text: judgeMsg }]);
    if (forceLocal) setAnswer('');

    if (res.verdictFinal) {
      if (res.passed) {
        const logged = recordArenaPass(
          targetArtifact,
          res.resilienceScore,
          res.verifiedTokens,
          `Passed adversarial viva defense on ${targetArtifact.subjectModule} at ${res.resilienceScore}% resilience.`
        );
        setFinalVerdict({
          passed: true,
          resilienceScore: res.resilienceScore,
          critique: res.judgeCritique,
          loggedArtifactId: logged.id,
        });
      } else {
        triggerArenaFailureLock(targetArtifact.subjectModule, res.resilienceScore);
        setFinalVerdict({
          passed: false,
          resilienceScore: res.resilienceScore,
          critique: res.judgeCritique,
        });
      }
    } else {
      setRound((r) => r + 1);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="arena-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="bg-[#130c2b] border border-amber-400/30 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0b061c] border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Swords className="w-4 h-4 text-amber-300" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="arena-modal-title" className="font-display text-base font-bold text-white truncate">
                Boss Viva Challenge — Strict AI Professor
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Pass (&ge;75): +300 XP &amp; Unlock Zoe (Debate Captain) · Fail (&lt;75): 7d Lock
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setArenaOpen(false)}
            aria-label="Close Pressure-Test Arena"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Setup Controls */}
        <div className="px-6 py-3 bg-[#170f35] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <label htmlFor="arena-artifact-select" className="text-xs font-medium text-slate-300">
              Proof:
            </label>
            <select
              id="arena-artifact-select"
              disabled={round > 0}
              value={targetArtifact.id}
              onChange={(e) => setSelectedArtifactId(e.target.value)}
              className="text-xs font-medium bg-[#0b061c] text-white border border-white/15 rounded-lg px-2.5 py-1.5 max-w-[240px] truncate disabled:opacity-60"
            >
              {state.ledger.map((art) => (
                <option key={art.id} value={art.id}>
                  {art.id} · {art.subjectModule}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-[#0b061c] border border-white/10 rounded-lg">
            <button
              type="button"
              disabled={round > 0}
              onClick={() => setMode('viva-3')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                mode === 'viva-3' ? 'rance-cta-gradient text-white' : 'text-slate-300'
              } disabled:opacity-60`}
            >
              3-Round Viva
            </button>
            <button
              type="button"
              disabled={round > 0}
              onClick={() => setMode('quick')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                mode === 'quick' ? 'rance-cta-gradient text-white' : 'text-slate-300'
              } disabled:opacity-60`}
            >
              Quick Defense
            </button>
          </div>
        </div>

        {/* Arena Transcript */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-[#0e0822]">
          <div className="p-3.5 rounded-xl bg-[#191138] border border-white/10 text-xs space-y-1">
            <p className="font-semibold text-white">
              Auditing [{targetArtifact.id}] {targetArtifact.title}
            </p>
            <p className="text-slate-300">{targetArtifact.summary}</p>
            <p className="font-mono text-[11px] text-fuchsia-300">
              Recorded Tokens: {targetArtifact.verifiedTokens.join(' · ')}
            </p>
          </div>

          {round === 0 && (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                The AI Professor generates a fresh, unpredictable edge-case defense every time so
                memorized answers can&apos;t coast through.
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={() => startDefense(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white rance-cta-gradient rounded-xl shadow-lg shadow-fuchsia-600/25 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Summoning AI Professor...</span>
                  </>
                ) : (
                  <>
                    <Swords className="w-3.5 h-3.5" />
                    <span>Begin Random Boss Defense</span>
                  </>
                )}
              </button>
            </div>
          )}

          {turns.map((t, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-xl border text-sm leading-relaxed ${
                t.role === 'judge'
                  ? 'bg-[#170f35] border-white/10 text-slate-100'
                  : 'rance-cta-gradient border-fuchsia-400/30 text-white ml-8'
              }`}
            >
              <p className="text-[11px] font-medium opacity-75 mb-1">
                {t.role === 'judge' ? 'AI Professor Viva Judge' : 'Your Oral Defense'}
              </p>
              <p className="whitespace-pre-line">{t.text}</p>
            </div>
          ))}

          {finalVerdict && (
            <div
              className={`p-4 rounded-xl border space-y-2 ${
                finalVerdict.passed
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/35 text-rose-100'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                {finalVerdict.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-rose-300 shrink-0" />
                )}
                <span>
                  {finalVerdict.passed
                    ? `Defense PASSED (${finalVerdict.resilienceScore}/100) — Logged [${finalVerdict.loggedArtifactId}]`
                    : `Defense FAILED (${finalVerdict.resilienceScore}/100) — 7-Day Recovery Lock Active`}
                </span>
              </div>
              <p className="text-xs leading-relaxed">{finalVerdict.critique}</p>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Live AI unavailable: {errorMsg}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (round === 0 ? startDefense(false) : submitDefense(false))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 border border-amber-300/40 text-white font-medium hover:bg-white/20"
                >
                  Retry Live AI
                </button>
                <button
                  type="button"
                  onClick={() => (round === 0 ? startDefense(true) : submitDefense(true))}
                  className="px-3 py-1.5 rounded-lg rance-cta-gradient text-white font-medium"
                >
                  Use Local Professor Judge
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Defense Composer */}
        {round > 0 && (
          <div className="px-6 py-4 border-t border-white/10 bg-[#130c2b]">
            {finalVerdict ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setArenaOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl"
                >
                  Done — View Proof Vault
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {showTip && (
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/30 text-[11px] text-amber-200">
                    Viva Tip: Explain WHY your invariant holds, name one specific edge case that
                    would break a naive approach, and state how you verify the fix.
                  </div>
                )}
                <label htmlFor="arena-defense-input" className="sr-only">
                  Your conceptual defense answer
                </label>
                <textarea
                  id="arena-defense-input"
                  rows={3}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Write your own defense — explain the invariant, edge case, and proof..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0b061c] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTip((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200"
                  >
                    <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{showTip ? 'Hide Viva Tip' : 'Show Viva Tip'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={loading || !answer.trim()}
                    onClick={() => submitDefense(false)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Judging Defense...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {mode === 'quick' || round >= 3
                            ? 'Submit Final Defense'
                            : `Submit Round ${round}/3`}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
