import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Loader2,
  Lock,
  MessageSquareHeart,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { getMentorById } from '../data/aiMentors';
import { sendMentorMessage } from '../services/geminiService';

export function AiMentorDrawer() {
  const {
    state,
    gamification,
    mentorOpen,
    setMentorOpen,
    mentorDraftPrompt,
    setMentorDraftPrompt,
    mentorRoster,
    activeMentor,
    selectMentor,
    appendMentorTurn,
  } = useApp();

  const [tab, setTab] = useState<'chat' | 'squad'>('chat');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [suggestedActions, setSuggestedActions] = useState<string[]>([]);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const unlockedCount = useMemo(
    () => mentorRoster.filter((m) => m.unlocked).length,
    [mentorRoster]
  );

  const weakestModule = useMemo(() => {
    if (gamification.skillTreeNodes.length === 0) {
      return state.profile.syllabusModules[0]?.name || state.profile.intendedMajorOrRole;
    }
    const sorted = [...gamification.skillTreeNodes].sort(
      (a, b) => a.avgFreshness - b.avgFreshness || a.masteryRingPct - b.masteryRingPct
    );
    return sorted[0].name;
  }, [gamification.skillTreeNodes, state.profile.syllabusModules, state.profile.intendedMajorOrRole]);

  useEffect(() => {
    if (mentorOpen && mentorDraftPrompt) {
      setInput(mentorDraftPrompt);
      setMentorDraftPrompt('');
      setTab('chat');
    }
  }, [mentorOpen, mentorDraftPrompt, setMentorDraftPrompt]);

  useEffect(() => {
    if (mentorOpen && tab === 'chat' && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [mentorOpen, tab, state.mentorMessages.length, sending]);

  if (!mentorOpen) return null;

  const quickPrompts = activeMentor.quickPrompts;

  const handleSend = async (rawText?: string, forceLocal = false) => {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;

    setSending(true);
    setLastError(null);
    setLastFailedPrompt(null);
    if (!rawText) {
      setInput('');
    }

    try {
      const response = await sendMentorMessage({
        context: {
          studentName: state.profile.studentName,
          currentDay: state.profile.currentDay,
          workspaceMode: state.workspaceMode,
          intendedMajorOrRole: state.profile.intendedMajorOrRole,
          targetCollegesOrRoles: state.profile.targetCollegesOrRoles,
          level: gamification.level,
          rankTitle: gamification.rankTitle,
          totalXp: gamification.totalXp,
          dailyStreakDays: gamification.dailyStreakDays,
          freshnessShieldStatus: gamification.freshnessShieldStatus,
          recoveryLockActive: state.recoveryBufferLock.active,
          modules: gamification.skillTreeNodes.map((n) => ({
            name: n.name,
            mode: n.mode,
            avgFreshness: n.avgFreshness,
          })),
          weakestModule,
        },
        mentorPersona: {
          id: activeMentor.id,
          name: activeMentor.name,
          archetype: activeMentor.archetype,
          schoolStereotype: activeMentor.schoolStereotype,
          domains: activeMentor.domains,
          voiceStyle: activeMentor.voiceStyle,
        },
        history: state.mentorMessages.slice(-8).map((m) => ({
          role: m.role,
          text: m.text,
        })),
        message: text,
        forceLocal,
      });

      appendMentorTurn(text, response.reply, activeMentor.id);
      setSuggestedActions(response.suggestedActions || []);

      if (response.errorMessage) {
        setLastError(
          `Live AI offline (${response.errorMessage}) — ${activeMentor.name} answered in built-in Mentor mode.`
        );
        setLastFailedPrompt(text);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-mentor-title"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={() => setMentorOpen(false)}
        aria-hidden="true"
      />

      <motion.div
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.22 }}
        className="relative z-10 w-full max-w-md bg-[#110a26] text-slate-100 h-full flex flex-col shadow-2xl border-l border-violet-400/20"
      >
        {/* Header */}
        <div className="bg-[#0a0518] text-white px-5 py-4 border-b border-white/10 shrink-0 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl bg-gradient-to-br ${activeMentor.accentGradient} flex items-center justify-center shrink-0 shadow-md font-mono text-xs font-extrabold text-white`}
              >
                {activeMentor.shortTag}
              </div>
              <div className="min-w-0">
                <h2 id="ai-mentor-title" className="font-display font-semibold text-base text-white truncate">
                  {activeMentor.name} · {activeMentor.archetype}
                </h2>
                <p className={`text-[11px] font-medium truncate ${activeMentor.accentText}`}>
                  {activeMentor.domains.slice(0, 3).join(' · ')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMentorOpen(false)}
              aria-label="Close Rance AI Mentor"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Chat vs Unlockable Squad Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.06] border border-white/10">
            <button
              type="button"
              onClick={() => setTab('chat')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                tab === 'chat'
                  ? 'rance-cta-gradient text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chat with {activeMentor.name}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('squad')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                tab === 'squad'
                  ? 'rance-cta-gradient text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Mentor Squad ({unlockedCount}/{mentorRoster.length})
              </span>
            </button>
          </div>

          {/* Live Student Telemetry Strip */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono pt-1">
            <span className="text-violet-200 truncate">
              Lv.{gamification.level} {gamification.rankTitle} · {gamification.totalXp.toLocaleString()} XP
            </span>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                <Flame className="w-3 h-3" aria-hidden="true" />
                {gamification.dailyStreakDays}d
              </span>
              <span
                className={`inline-flex items-center gap-1 ${
                  gamification.freshnessShieldStatus === 'Intact'
                    ? 'text-emerald-300'
                    : 'text-rose-300'
                }`}
              >
                {gamification.freshnessShieldStatus === 'Intact' ? (
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                )}
                {gamification.freshnessShieldStatus}
              </span>
            </div>
          </div>
        </div>

        {/* SQUAD TAB: Unlockable School-Stereotype Mentors */}
        {tab === 'squad' ? (
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#0d0720]">
            <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-400/25 text-xs text-slate-200">
              Unlock new school-stereotype mentors by hitting big study, coding, streak &amp; career
              goals. Each mentor helps with school, careers,{' '}
              <strong className="text-white">music, sports, finance &amp; more</strong>.
            </div>

            {mentorRoster.map((mentor) => {
              const isSelected = activeMentor.id === mentor.id;
              return (
                <div
                  key={mentor.id}
                  className={`rounded-2xl border p-3.5 space-y-2.5 transition-all ${
                    isSelected
                      ? 'bg-[#1b1140] border-fuchsia-400/60 shadow-lg shadow-fuchsia-950/30'
                      : mentor.unlocked
                        ? 'bg-[#140d2e] border-white/10 hover:border-violet-400/40'
                        : 'bg-[#100924]/80 border-white/10 opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl bg-gradient-to-br ${mentor.accentGradient} flex items-center justify-center shrink-0 font-mono text-[11px] font-extrabold text-white ${
                          mentor.unlocked ? '' : 'grayscale opacity-60'
                        }`}
                      >
                        {mentor.unlocked ? mentor.shortTag : <Lock className="w-4 h-4" aria-hidden="true" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {mentor.name} · {mentor.archetype}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {mentor.schoolStereotype}
                        </p>
                      </div>
                    </div>

                    {mentor.unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          selectMentor(mentor.id);
                          setTab('chat');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                            : 'rance-cta-gradient text-white'
                        }`}
                      >
                        {isSelected ? 'Active' : 'Chat Now'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/10 font-mono text-[10px] text-amber-300 shrink-0">
                        <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                        Locked
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-300 leading-relaxed">{mentor.tagline}</p>

                  <div className="flex flex-wrap gap-1">
                    {mentor.domains.map((domain) => (
                      <span
                        key={domain}
                        className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] text-slate-200"
                      >
                        {domain}
                      </span>
                    ))}
                  </div>

                  {/* Big Goal Progress */}
                  <div className="pt-2 border-t border-white/10 space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-400">
                        Goal: <strong className="text-slate-200">{mentor.unlockGoalTitle}</strong>
                      </span>
                      <span
                        className={`font-mono ${
                          mentor.unlocked ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {mentor.unlocked ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Unlocked
                          </span>
                        ) : (
                          mentor.progressLabel
                        )}
                      </span>
                    </div>
                    {!mentor.unlocked && (
                      <>
                        <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${mentor.accentGradient}`}
                            style={{ width: `${Math.max(6, mentor.progressPct)}%` }}
                          />
                        </div>
                        <p className="text-[10px] text-slate-400">{mentor.unlockRequirement}</p>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            {/* Quick Unlocked Mentor Switcher Strip */}
            <div className="px-4 py-2 bg-[#120b2a] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {mentorRoster.map((mentor) => {
                const isSelected = activeMentor.id === mentor.id;
                return (
                  <button
                    key={mentor.id}
                    type="button"
                    onClick={() => (mentor.unlocked ? selectMentor(mentor.id) : setTab('squad'))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-all ${
                      isSelected
                        ? 'bg-fuchsia-500/20 text-white border-fuchsia-400/50'
                        : mentor.unlocked
                          ? 'bg-white/[0.05] text-slate-300 border-white/10 hover:text-white'
                          : 'bg-white/[0.02] text-slate-500 border-white/5 hover:text-slate-300'
                    }`}
                  >
                    {!mentor.unlocked && <Lock className="w-2.5 h-2.5 text-amber-400" aria-hidden="true" />}
                    <span>{mentor.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Message Feed */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#0d0720]">
              {state.mentorMessages.map((msg) => {
                const msgMentor = msg.role === 'mentor' ? getMentorById(msg.mentorId) : null;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'student' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        msg.role === 'student'
                          ? 'rance-cta-gradient text-white shadow-sm'
                          : 'bg-[#1a1138] text-slate-100 border border-white/10'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 px-1">
                      {msg.role === 'student'
                        ? state.profile.studentName
                        : `${msgMentor?.name || 'Kai'} (${msgMentor?.archetype || 'Rance Mentor'})`}{' '}
                      · {msg.timestampLabel}
                    </span>
                  </div>
                );
              })}

              {sending && (
                <div className="inline-flex items-center gap-2 text-xs text-violet-200 bg-[#1a1138] border border-violet-400/25 rounded-xl px-3.5 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-fuchsia-400" aria-hidden="true" />
                  <span>{activeMentor.name} is thinking...</span>
                </div>
              )}

              {lastError && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200 space-y-1.5">
                  <p>{lastError}</p>
                  {lastFailedPrompt && (
                    <button
                      type="button"
                      onClick={() => handleSend(lastFailedPrompt, false)}
                      className="font-semibold underline text-amber-100"
                    >
                      Retry Live AI Mentor
                    </button>
                  )}
                </div>
              )}

              {suggestedActions.length > 0 && !sending && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {suggestedActions.map((act) => (
                    <button
                      key={act}
                      type="button"
                      onClick={() => handleSend(act)}
                      className="text-left text-[11px] font-medium text-fuchsia-200 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/30 rounded-lg px-2.5 py-1.5 transition-colors"
                    >
                      {act}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Prompts + Composer */}
            <div className="p-4 bg-[#120b29] border-t border-white/10 shrink-0 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(prompt)}
                    className="text-left text-[11px] font-medium text-slate-200 bg-[#1b123a] hover:bg-white/10 border border-white/10 rounded-lg px-2.5 py-1.5 transition-colors disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2"
              >
                <label htmlFor="ai-mentor-input" className="sr-only">
                  Ask {activeMentor.name} anything
                </label>
                <input
                  id="ai-mentor-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Ask ${activeMentor.name} about ${activeMentor.domains[0].toLowerCase()}, school, music, sports, or finance...`}
                  className="flex-1 px-3.5 py-2.5 text-xs bg-[#0b061c] text-white placeholder:text-slate-400 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Send message to AI Mentor"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl rance-cta-gradient text-white disabled:opacity-40 transition-all shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <p className="text-[10px] text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-fuchsia-400 shrink-0" aria-hidden="true" />
                <span>
                  100% free early MVP · Unlock all {mentorRoster.length} mentors as you hit big goals.
                </span>
              </p>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
