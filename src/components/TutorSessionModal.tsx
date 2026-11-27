import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Dices,
  Lightbulb,
  Loader2,
  Send,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { runTutorTurn } from '../services/geminiService';
import type { MicroSession } from '../types';

interface TutorSessionModalProps {
  session: MicroSession;
  onShuffleSession?: () => void;
  onClose: () => void;
}

interface ChatMessage {
  role: 'tutor' | 'student';
  text: string;
  misconception?: string;
}

export function TutorSessionModal({
  session,
  onShuffleSession,
  onClose,
}: TutorSessionModalProps) {
  const { logArtifactFromSession } = useApp();

  const [mode, setMode] = useState<'socratic-3' | 'quick'>('socratic-3');
  const [round, setRound] = useState(1);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'tutor',
      text: session.promptQuestion,
    },
  ]);
  const [input, setInput] = useState('');
  const [showTip, setShowTip] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<{
    artifactId: string;
    scorePct: number;
    verifiedTokens: string[];
    summary: string;
  } | null>(null);

  // Reset transcript cleanly whenever a new random question is shuffled in
  useEffect(() => {
    setRound(1);
    setMessages([{ role: 'tutor', text: session.promptQuestion }]);
    setInput('');
    setShowTip(false);
    setErrorMsg(null);
    setCompletedResult(null);
  }, [session.id, session.promptQuestion]);

  const handleSubmit = async (forceLocal = false) => {
    const trimmed = input.trim();
    if (!trimmed) return;

    setErrorMsg(null);
    setLoading(true);

    const nextHistory = [...messages, { role: 'student' as const, text: trimmed }];
    if (!forceLocal) {
      setMessages(nextHistory);
      setInput('');
    }

    const res = await runTutorTurn({
      session,
      mode,
      round,
      history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
      studentResponse: trimmed,
      forceLocal,
    });

    setLoading(false);

    if (res.errorMessage && !forceLocal) {
      setErrorMsg(res.errorMessage);
      setInput(trimmed);
      setMessages(messages);
      return;
    }

    const updatedHistory: ChatMessage[] = forceLocal
      ? [...messages, { role: 'student', text: trimmed }]
      : nextHistory;

    const tutorReplyText = res.complete
      ? res.tutorFeedback
      : `${res.tutorFeedback}\n\nFollow-up Probe (Round ${round + 1}/3): ${res.socraticFollowUp}`;

    setMessages([
      ...updatedHistory,
      {
        role: 'tutor',
        text: tutorReplyText,
        misconception: res.detectedMisconception,
      },
    ]);
    if (forceLocal) setInput('');

    if (res.complete) {
      const tokens =
        res.verifiedTokens && res.verifiedTokens.length > 0
          ? res.verifiedTokens
          : [`${res.scorePct}%`, `${session.durationMinutes}m`];
      const logged = logArtifactFromSession(session.id, {
        title: session.title,
        subjectModule: session.subjectModule,
        artifactType: session.artifactType,
        scorePct: res.scorePct,
        durationMinutes: session.durationMinutes,
        halfLifeDays: 18,
        verifiedTokens: tokens,
        summary: res.artifactSummary || res.tutorFeedback,
        difficultyTier:
          session.difficulty === 'High-Rigor Stretch' ? 'Adversarial' : 'Standard',
        misconceptionsResolved:
          res.misconceptionsResolved?.length > 0
            ? res.misconceptionsResolved
            : [session.gapTargeted],
      });
      setCompletedResult({
        artifactId: logged.id,
        scorePct: logged.scorePct,
        verifiedTokens: logged.verifiedTokens,
        summary: logged.summary,
      });
    } else {
      setRound((r) => r + 1);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutor-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="bg-[#130c2b] border border-violet-400/25 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0b061c] border-b border-white/10 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-mono text-fuchsia-300">
              {session.subjectModule} · {session.artifactType} · {session.durationMinutes}m
            </p>
            <h2
              id="tutor-modal-title"
              className="font-display text-base font-bold text-white mt-0.5 truncate"
            >
              {session.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Tutor session"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher + Random Shuffle Bar */}
        <div className="px-6 py-2.5 bg-[#170f35] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-0.5 bg-[#0b061c] border border-white/10 rounded-lg">
            <button
              type="button"
              disabled={messages.length > 1}
              onClick={() => setMode('socratic-3')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'socratic-3'
                  ? 'rance-cta-gradient text-white'
                  : 'text-slate-300 hover:text-white'
              } disabled:opacity-60`}
            >
              3-Round Socratic Tutor
            </button>
            <button
              type="button"
              disabled={messages.length > 1}
              onClick={() => setMode('quick')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'quick'
                  ? 'rance-cta-gradient text-white'
                  : 'text-slate-300 hover:text-white'
              } disabled:opacity-60`}
            >
              Quick Single-Turn Eval
            </button>
          </div>

          <div className="flex items-center gap-3">
            {onShuffleSession && messages.length === 1 && !completedResult && (
              <button
                type="button"
                onClick={onShuffleSession}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-fuchsia-200 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/35 rounded-lg transition-colors"
              >
                <Dices className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Shuffle New Question</span>
              </button>
            )}
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {mode === 'quick' ? 'Single Turn' : `Round ${Math.min(round, 3)} of 3`}
            </span>
          </div>
        </div>

        {/* Transcript */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-[#0e0822]">
          <div className="p-3 rounded-xl bg-[#191138] border border-white/10 text-xs text-slate-300">
            <span className="font-semibold text-white">Grading Rubric Focus:</span>{' '}
            {session.rubricFocus}
          </div>

          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-xl border text-sm leading-relaxed ${
                msg.role === 'tutor'
                  ? 'bg-[#170f35] border-white/10 text-slate-100'
                  : 'rance-cta-gradient border-fuchsia-400/30 text-white ml-8'
              }`}
            >
              <p className="text-[11px] font-medium mb-1 opacity-75">
                {msg.role === 'tutor' ? 'AI Socratic Tutor' : 'Your Reasoning'}
              </p>
              <p className="whitespace-pre-line">{msg.text}</p>
              {msg.misconception && (
                <p className="mt-2 pt-2 border-t border-white/10 text-xs text-amber-300">
                  <strong>Diagnostic check:</strong> {msg.misconception}
                </p>
              )}
            </div>
          ))}

          {completedResult && (
            <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/35 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Verified Artifact [{completedResult.artifactId}] Saved to Proof Vault
                </span>
              </div>
              <p className="text-xs text-emerald-100">{completedResult.summary}</p>
              <p className="font-mono text-xs text-emerald-300">
                Score: {completedResult.scorePct}% · Verified Tokens:{' '}
                {completedResult.verifiedTokens.join(', ')}
              </p>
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
                  onClick={() => handleSubmit(false)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 border border-amber-300/40 font-medium hover:bg-white/20 text-white"
                >
                  Retry Live AI
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmit(true)}
                  className="px-3 py-1.5 rounded-lg rance-cta-gradient text-white font-medium"
                >
                  Grade with Local Rubric
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Input / Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#130c2b]">
          {completedResult ? (
            <div className="flex items-center justify-end gap-2">
              {onShuffleSession && (
                <button
                  type="button"
                  onClick={onShuffleSession}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 rounded-xl hover:bg-fuchsia-500/25"
                >
                  <Dices className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Try Another Random Quest</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl"
              >
                Return to Daily Quests
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {showTip && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/30 text-[11px] text-amber-200">
                  Tip: State (1) the core rule or assumption, (2) a concrete example or boundary
                  case, and (3) what breaks if that assumption fails.
                </div>
              )}
              <label htmlFor="tutor-response-input" className="sr-only">
                Enter your step-by-step reasoning
              </label>
              <textarea
                id="tutor-response-input"
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Write your own step-by-step reasoning, proof, or counterexample here..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#0b061c] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowTip((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200"
                >
                  <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showTip ? 'Hide Tip' : 'Show Thinking Tip'}</span>
                </button>

                <button
                  type="button"
                  disabled={loading || !input.trim()}
                  onClick={() => handleSubmit(false)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Evaluating...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {mode === 'quick' || round >= 3
                          ? 'Submit & Save Proof'
                          : `Submit Round ${round}`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
