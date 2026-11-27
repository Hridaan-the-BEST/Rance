import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Cpu,
  Dices,
  Eye,
  Lightbulb,
  Loader2,
  MessageSquareHeart,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  Trophy,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import {
  CODING_LANGUAGES,
  generateRandomChallenge,
  generateRandomChallengeSet,
  type CodingChallenge,
  type CodingLanguageId,
} from '../data/codingChallenges';

interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
  runtimeUsed: string;
  passed: boolean;
}

export function CodingLabView() {
  const { state, initialCodingLanguage, logCodeLabArtifact, openMentorWithPrompt, showToast } =
    useApp();

  const [activeLang, setActiveLang] = useState<CodingLanguageId>(initialCodingLanguage || 'python');
  const [challengesByLang, setChallengesByLang] = useState<
    Partial<Record<CodingLanguageId, CodingChallenge[]>>
  >(() => ({
    [initialCodingLanguage || 'python']: generateRandomChallengeSet(
      initialCodingLanguage || 'python'
    ),
  }));

  const langChallenges = useMemo(
    () => challengesByLang[activeLang] || generateRandomChallengeSet(activeLang),
    [challengesByLang, activeLang]
  );

  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(
    () => langChallenges[0].id
  );

  useEffect(() => {
    if (initialCodingLanguage && initialCodingLanguage !== activeLang) {
      setActiveLang(initialCodingLanguage);
      setChallengesByLang((prev) => {
        if (prev[initialCodingLanguage]) {
          setSelectedChallengeId(prev[initialCodingLanguage]![0].id);
          return prev;
        }
        const fresh = generateRandomChallengeSet(initialCodingLanguage);
        setSelectedChallengeId(fresh[0].id);
        return { ...prev, [initialCodingLanguage]: fresh };
      });
      setResult(null);
      setShowHint(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCodingLanguage]);

  const activeChallenge = useMemo(
    () => langChallenges.find((c) => c.id === selectedChallengeId) || langChallenges[0],
    [langChallenges, selectedChallengeId]
  );

  const activeLangMeta = useMemo(
    () => CODING_LANGUAGES.find((l) => l.id === activeLang) || CODING_LANGUAGES[0],
    [activeLang]
  );

  const [codeByChallenge, setCodeByChallenge] = useState<Record<string, string>>({});
  const currentCode = codeByChallenge[activeChallenge.id] ?? activeChallenge.starterCode;

  const [running, setRunning] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [htmlPreviewDoc, setHtmlPreviewDoc] = useState<string>('');
  const [verifiedChallenges, setVerifiedChallenges] = useState<Record<string, string>>({});

  useEffect(() => {
    if (activeLang === 'html-css') {
      setHtmlPreviewDoc(codeByChallenge[activeChallenge.id] ?? activeChallenge.starterCode);
    }
  }, [activeLang, activeChallenge, codeByChallenge]);

  const handleSelectLanguage = (lang: CodingLanguageId) => {
    setActiveLang(lang);
    setChallengesByLang((prev) => {
      const existing = prev[lang];
      if (existing && existing.length > 0) {
        setSelectedChallengeId(existing[0].id);
        return prev;
      }
      const fresh = generateRandomChallengeSet(lang);
      setSelectedChallengeId(fresh[0].id);
      return { ...prev, [lang]: fresh };
    });
    setResult(null);
    setShowHint(false);
  };

  const handleShuffleQuestion = () => {
    const fresh = generateRandomChallenge(activeLang, activeChallenge.templateKey);
    setChallengesByLang((prev) => {
      const list = prev[activeLang] || langChallenges;
      const updated = [fresh, ...list.slice(0, 2)];
      return { ...prev, [activeLang]: updated };
    });
    setSelectedChallengeId(fresh.id);
    setResult(null);
    setShowHint(false);
    showToast(`New random ${activeLangMeta.label} challenge loaded — no solution pre-filled!`);
  };

  const handleAiSurpriseChallenge = async () => {
    setGeneratingAi(true);
    try {
      const res = await fetch('/api/ai/coding-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: activeLang,
          difficulty: 'Builder',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.data?.starterCode || !json?.data?.expectedOutputContains) {
        handleShuffleQuestion();
        return;
      }
      const aiCh: CodingChallenge = {
        id: `ai-${activeLang}-${Date.now()}`,
        templateKey: `ai-${Date.now()}`,
        language: activeLang,
        title: String(json.data.title || `AI Surprise ${activeLangMeta.label} Challenge`),
        difficulty: 'Builder',
        xpReward: 225,
        summary: String(json.data.summary || 'Freshly generated surprise coding question from Rance AI.'),
        taskPrompt: String(json.data.taskPrompt || 'Write the missing logic and run your code to pass.'),
        hint: String(json.data.hint || 'Break the problem into small steps and test edge cases.'),
        expectedOutputContains: String(json.data.expectedOutputContains),
        starterCode: String(json.data.starterCode),
        isAiGenerated: true,
      };
      setChallengesByLang((prev) => {
        const list = prev[activeLang] || langChallenges;
        return { ...prev, [activeLang]: [aiCh, ...list.slice(0, 2)] };
      });
      setSelectedChallengeId(aiCh.id);
      setResult(null);
      setShowHint(false);
      showToast(`Fresh AI surprise ${activeLangMeta.label} challenge generated (+225 XP)!`);
    } catch {
      handleShuffleQuestion();
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleCodeChange = (val: string) => {
    setCodeByChallenge((prev) => ({ ...prev, [activeChallenge.id]: val }));
  };

  const handleResetCode = () => {
    setCodeByChallenge((prev) => ({
      ...prev,
      [activeChallenge.id]: activeChallenge.starterCode,
    }));
    setResult(null);
    if (activeLang === 'html-css') {
      setHtmlPreviewDoc(activeChallenge.starterCode);
    }
  };

  const handleRunCode = async () => {
    setRunning(true);
    const start = performance.now();

    if (activeLang === 'html-css') {
      setHtmlPreviewDoc(currentCode);
      const stillHasTodo = /TODO:\s*Replace|width:\s*0%/i.test(currentCode);
      const hasTarget = currentCode
        .toLowerCase()
        .includes(activeChallenge.expectedOutputContains.toLowerCase());
      const passed = !stillHasTodo && hasTarget && currentCode.trim().length > 30;
      setResult({
        stdout: passed
          ? `Live HTML/CSS preview passed! Verified "${activeChallenge.expectedOutputContains}" cleanly.`
          : `Preview rendered, but the task isn't solved yet. Make sure you replace the TODO placeholder and include "${activeChallenge.expectedOutputContains}".`,
        stderr: '',
        exitCode: passed ? 0 : 1,
        durationMs: Math.max(4, Math.round(performance.now() - start)),
        runtimeUsed: 'Live Sandboxed Browser Renderer',
        passed,
      });
      setRunning(false);
      return;
    }

    try {
      const res = await fetch('/api/code/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: activeLang,
          code: currentCode,
          expectedOutputContains: activeChallenge.expectedOutputContains,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResult({
          stdout: '',
          stderr: json?.error || `Execution failed (HTTP ${res.status})`,
          exitCode: 1,
          durationMs: Math.round(performance.now() - start),
          runtimeUsed: activeLangMeta.runtimeBadge,
          passed: false,
        });
      } else {
        setResult(json.data as RunResult);
      }
    } catch (err) {
      setResult({
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Network error contacting Rance code runner.',
        exitCode: 1,
        durationMs: Math.round(performance.now() - start),
        runtimeUsed: activeLangMeta.runtimeBadge,
        passed: false,
      });
    } finally {
      setRunning(false);
    }
  };

  const handleSaveToProofVault = () => {
    if (!result || !result.passed) return;
    const primarySubject =
      state.profile.syllabusModules[0]?.name || state.profile.intendedMajorOrRole || 'Computer Science';

    const art = logCodeLabArtifact({
      challengeId: activeChallenge.id,
      language: activeLang,
      languageLabel: activeLangMeta.label,
      title: `${activeLangMeta.label}: ${activeChallenge.title}`,
      subjectModule: primarySubject,
      durationMs: result.durationMs,
      runtimeUsed: result.runtimeUsed,
      xpAwarded: activeChallenge.xpReward,
      outputSnippet: result.stdout.slice(0, 140),
    });

    setVerifiedChallenges((prev) => ({ ...prev, [activeChallenge.id]: art.id }));
  };

  const alreadyLoggedArtId = verifiedChallenges[activeChallenge.id];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Top Cosmic Studio Header */}
      <section className="bg-[#120b29]/95 text-white rounded-2xl border border-violet-400/25 p-5 sm:p-6 shadow-xl shadow-violet-950/40">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
              <Cpu className="w-4 h-4" aria-hidden="true" />
              <span>RANCE POLYGLOT ENGINE · RANDOMIZED CHALLENGES · ZERO PRE-FILLED ANSWERS</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              Rance Coding Lab
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Every question starts with unsolved TODO scaffolding and freshly randomized inputs in{' '}
              <strong className="text-white">
                Python, C++, C, Lua, Java, JavaScript, and HTML/CSS
              </strong>
              . Write real code to pass the test and stack{' '}
              <strong className="text-emerald-300">+185 to +230 XP</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShuffleQuestion}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl transition-colors whitespace-nowrap"
            >
              <Dices className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span>Next Random Question</span>
            </button>

            <button
              type="button"
              disabled={generatingAi}
              onClick={handleAiSurpriseChallenge}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl shadow-md shadow-fuchsia-600/25 transition-all disabled:opacity-60 whitespace-nowrap"
            >
              {generatingAi ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>AI Surprise Question</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openMentorWithPrompt(
                  `Give me a nudge (without spoiling the full code!) on my ${activeLangMeta.label} challenge "${activeChallenge.title}": ${activeChallenge.taskPrompt}`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-fuchsia-200 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/30 rounded-xl transition-colors whitespace-nowrap"
            >
              <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ask Mentor</span>
            </button>
          </div>
        </div>

        {/* 7-Language Selector Bar */}
        <div
          role="tablist"
          aria-label="Choose a programming language"
          className="mt-5 pt-4 border-t border-white/10 flex flex-wrap gap-2"
        >
          {CODING_LANGUAGES.map((lang) => {
            const isSelected = lang.id === activeLang;
            return (
              <button
                key={lang.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => handleSelectLanguage(lang.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                  isSelected
                    ? 'rance-cta-gradient text-white border-fuchsia-400/50 shadow-md shadow-fuchsia-600/25'
                    : 'bg-[#1a1138] text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span
                  className={`font-mono text-[10px] font-bold ${
                    isSelected ? 'text-amber-200' : lang.accentClass
                  }`}
                >
                  {lang.shortTag}
                </span>
                <span>{lang.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split IDE Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 4 cols: Randomized Queue + Task Brief */}
        <aside className="xl:col-span-4 space-y-4">
          <div className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300">
                {activeLangMeta.label} Random Deck
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {activeLangMeta.runtimeBadge}
              </span>
            </div>

            <div className="space-y-2">
              {langChallenges.map((ch) => {
                const selected = ch.id === activeChallenge.id;
                const loggedId = verifiedChallenges[ch.id];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setSelectedChallengeId(ch.id);
                      setResult(null);
                      setShowHint(false);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      selected
                        ? 'bg-violet-500/20 border-fuchsia-400/50 text-white'
                        : 'bg-[#1a1138]/70 border-white/10 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {ch.isAiGenerated ? '✦ ' : ''}
                        {ch.title}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-emerald-300 shrink-0">
                        +{ch.xpReward} XP
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Level: {ch.difficulty}</span>
                      {loggedId && (
                        <span className="text-emerald-300 font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          Saved [{loggedId}]
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-white">Your Mission</h3>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 hover:text-amber-200"
                >
                  <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{activeChallenge.summary}</p>
              <div className="p-3 rounded-xl bg-[#0c071e] border border-violet-400/25 text-xs text-slate-100 leading-relaxed">
                <strong className="text-fuchsia-300">Goal:</strong> {activeChallenge.taskPrompt}
              </div>
              {showHint && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 leading-relaxed">
                  <strong>Hint:</strong> {activeChallenge.hint}
                </div>
              )}
              <p className="text-[11px] text-slate-400 font-mono">
                Test verifies output contains:{' '}
                <span className="text-emerald-300 font-semibold">
                  {activeChallenge.expectedOutputContains}
                </span>
              </p>
            </div>
          </div>

          {/* Polyglot Engine Architecture Note */}
          <div className="bg-[#130c2b]/95 border border-white/10 rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Code2 className="w-4 h-4 text-fuchsia-400" aria-hidden="true" />
              <span>Unpredictable Practice Every Run</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Starter code never gives away the answer. Click{' '}
              <strong className="text-white">Next Random Question</strong> for freshly randomized
              inputs or <strong className="text-fuchsia-300">AI Surprise Question</strong> for a
              brand-new challenge generated live.
            </p>
          </div>
        </aside>

        {/* Right 8 cols: Dark Code Editor + Output / Live Preview */}
        <section className="xl:col-span-8 space-y-4">
          {/* Code Editor Panel */}
          <div className="bg-[#0a0618] rounded-2xl border border-violet-400/25 overflow-hidden shadow-xl">
            <div className="px-4 py-3 bg-[#130b2c] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Terminal className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span className="font-mono text-xs font-semibold text-white">
                  {activeLangMeta.fileName}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  · {activeLangMeta.runtimeBadge}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Stub</span>
                </button>

                <button
                  type="button"
                  disabled={running}
                  onClick={handleRunCode}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors disabled:opacity-60"
                >
                  {running ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Running...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>{activeLang === 'html-css' ? 'Run Preview' : 'Run Code'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <label htmlFor="rance-code-editor" className="sr-only">
              Write {activeLangMeta.label} code
            </label>
            <textarea
              id="rance-code-editor"
              value={currentCode}
              onChange={(e) => handleCodeChange(e.target.value)}
              spellCheck={false}
              rows={15}
              className="w-full p-4 bg-[#080414] text-slate-100 font-mono text-xs sm:text-[13px] leading-relaxed focus:outline-none resize-y"
            />
          </div>

          {/* Live HTML/CSS Sandboxed Preview */}
          {activeLang === 'html-css' ? (
            <div className="bg-[#130c2b] rounded-2xl border border-white/10 overflow-hidden">
              <div className="px-4 py-3 bg-[#1a1138] border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Eye className="w-4 h-4 text-fuchsia-400" aria-hidden="true" />
                  <span>Live HTML / CSS Preview</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">Sandboxed Frame</span>
              </div>
              <iframe
                title="Rance Live HTML and CSS Preview"
                sandbox="allow-scripts"
                srcDoc={htmlPreviewDoc}
                className="w-full h-72 bg-[#080414] border-0"
              />
            </div>
          ) : null}

          {/* Console Output & Proof Vault Submit Bar */}
          <div className="bg-[#120b29] text-slate-100 rounded-2xl border border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-200">
                <Terminal className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                <span>Output Console</span>
              </div>
              {result && (
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-slate-400">{result.runtimeUsed}</span>
                  <span className="text-slate-400 tabular-nums">{result.durationMs}ms</span>
                  <span
                    className={
                      result.passed ? 'text-emerald-400 font-semibold' : 'text-rose-300 font-semibold'
                    }
                  >
                    {result.passed ? 'PASS' : 'NOT SOLVED YET'}
                  </span>
                </div>
              )}
            </div>

            {!result ? (
              <p className="text-xs font-mono text-slate-400 py-3">
                Replace the TODO logic above, then click &ldquo;
                {activeLang === 'html-css' ? 'Run Preview' : 'Run Code'}&rdquo; to test your{' '}
                {activeLangMeta.label} solution.
              </p>
            ) : (
              <div className="space-y-2">
                {result.stdout && (
                  <pre className="p-3 rounded-xl bg-[#080414] border border-white/10 font-mono text-xs text-emerald-300 whitespace-pre-wrap overflow-x-auto">
                    {result.stdout}
                  </pre>
                )}
                {result.stderr && (
                  <pre className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 font-mono text-xs text-rose-200 whitespace-pre-wrap overflow-x-auto">
                    {result.stderr}
                  </pre>
                )}
                {!result.passed && !result.stderr && (
                  <p className="text-xs text-amber-300">
                    Output did not match expected check (
                    <span className="font-mono font-semibold">
                      {activeChallenge.expectedOutputContains}
                    </span>
                    ). Keep iterating or click &ldquo;Show Hint&rdquo;!
                  </p>
                )}
              </div>
            )}

            {/* Award Proof XP Bar */}
            {result && result.passed && (
              <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-emerald-300">
                  <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Challenge solved! Save this verified build to your Proof Vault for{' '}
                    <strong>+{activeChallenge.xpReward} XP</strong>.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {alreadyLoggedArtId ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 rounded-xl">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Saved [{alreadyLoggedArtId}]</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSaveToProofVault}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl shadow-md shadow-fuchsia-600/25 transition-all whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Save to Proof Vault (+{activeChallenge.xpReward} XP)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleShuffleQuestion}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl whitespace-nowrap"
                  >
                    <Dices className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Next Random</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </motion.div>
  );
}
