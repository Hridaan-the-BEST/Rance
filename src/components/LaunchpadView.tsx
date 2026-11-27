import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  GraduationCap,
  Layers,
  Loader2,
  LogIn,
  MessageSquareHeart,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  UserCheck,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { CURRICULUM_TEMPLATES } from '../data/curriculumTemplates';
import { CODING_LANGUAGES, type CodingLanguageId } from '../data/codingChallenges';
import { AI_MENTOR_ROSTER } from '../data/aiMentors';
import { PRESET_METADATA } from '../data/seedData';
import { buildLocalDiagnosticPlan, generateDiagnosticPlan } from '../services/geminiService';
import { RanceLogo } from './RanceLogo';
import ranceLogoImg from '../assets/images/rance_logo_emblem_1795804036901.jpg';
import type { PresetId, SyllabusModule, TrackType } from '../types';

interface EditableCourse {
  id: string;
  name: string;
  code: string;
  weeklyHours: number;
  prerequisite: string;
}

export function LaunchpadView() {
  const {
    applyDiagnosticPlan,
    enterDemoSandbox,
    openCodingLabWithLanguage,
    openMentorWithPrompt,
    openMentorWithPersona,
    authUser,
    setAuthOpen,
  } = useApp();

  const initialTpl = CURRICULUM_TEMPLATES[0];
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTpl.id);
  const [studentName, setStudentName] = useState('');
  const [track, setTrack] = useState<TrackType>(initialTpl.track);
  const [intendedMajorOrRole, setIntendedMajorOrRole] = useState(initialTpl.defaultMajorOrRole);
  const [targetCollegesText, setTargetCollegesText] = useState(initialTpl.defaultTargets);
  const [examOrProgramFocus, setExamOrProgramFocus] = useState(initialTpl.defaultExamFocus);
  const [baselineMockScore, setBaselineMockScore] = useState(72);
  const [courses, setCourses] = useState<EditableCourse[]>(
    initialTpl.courses.map((c, idx) => ({ ...c, id: `CRS-${idx + 1}` }))
  );

  const [showRawPaste, setShowRawPaste] = useState(false);
  const [rawSyllabusPaste, setRawSyllabusPaste] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const totalWeeklyHours = useMemo(
    () =>
      Math.max(
        4,
        Math.round(courses.reduce((sum, c) => sum + (Number(c.weeklyHours) || 0), 0) * 10) / 10
      ),
    [courses]
  );

  const handleOpenCodingLabLanguage = (lang: CodingLanguageId = 'python') => {
    openCodingLabWithLanguage(lang);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectTemplate = (templateId: string) => {
    const tpl = CURRICULUM_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setSelectedTemplateId(tpl.id);
    setTrack(tpl.track);
    setIntendedMajorOrRole(tpl.defaultMajorOrRole);
    setTargetCollegesText(tpl.defaultTargets);
    setExamOrProgramFocus(tpl.defaultExamFocus);
    setCourses(tpl.courses.map((c, idx) => ({ ...c, id: `CRS-${tpl.id}-${idx + 1}` })));
    setStatusNotice(null);
  };

  const handleUpdateCourse = (
    id: string,
    field: keyof Omit<EditableCourse, 'id'>,
    value: string | number
  ) => {
    setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: value } : c)));
  };

  const handleAddCourse = () => {
    setCourses((prev) => [
      ...prev,
      {
        id: `CRS-ADD-${Date.now()}`,
        name: '',
        code: `MOD-${100 + prev.length * 10}`,
        weeklyHours: 3,
        prerequisite: 'Core Basics',
      },
    ]);
  };

  const handleRemoveCourse = (id: string) => {
    setCourses((prev) => (prev.length > 1 ? prev.filter((c) => c.id !== id) : prev));
  };

  const handleParseRawSyllabus = () => {
    const lines = rawSyllabusPaste
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
      .slice(0, 6);
    if (lines.length === 0) return;

    setCourses(
      lines.map((name, idx) => ({
        id: `CRS-RAW-${Date.now()}-${idx}`,
        name,
        code: `CLS-${101 + idx * 10}`,
        weeklyHours: 3.5,
        prerequisite: idx === 0 ? 'Day 1 Check' : lines[idx - 1],
      }))
    );
    setShowRawPaste(false);
    setRawSyllabusPaste('');
  };

  const handleLaunchCurriculum = async (useLocalOnly: boolean) => {
    const validCourses = courses.filter((c) => c.name.trim().length >= 2);
    if (validCourses.length === 0) {
      setStatusNotice('Add at least one class or topic name so Rance can build your study plan.');
      return;
    }

    const targets = targetCollegesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payloadInput = {
      studentName: studentName.trim() || authUser?.displayName || 'Rance Builder',
      track,
      targetCollegesOrRoles: targets.length > 0 ? targets : [intendedMajorOrRole],
      intendedMajorOrRole: intendedMajorOrRole.trim() || 'Computer Science & AI',
      examOrProgramFocus: examOrProgramFocus.trim() || '90-Day Study Plan',
      rawSyllabus: validCourses.map((c) => c.name.trim()).join('\n'),
      baselineMockScore,
      weeklyStudyHours: totalWeeklyHours,
      learningStyle: 'Active Quests · Live Coding · Timed Practice',
      personalityProfile: 'Rance Founding Builder',
      selectedOpportunities: targets,
    };

    setStatusNotice(null);

    if (useLocalOnly) {
      const localPlan = buildLocalDiagnosticPlan(payloadInput);
      const alignedModules: SyllabusModule[] = validCourses.map((c, idx) => ({
        id: `MOD-U-${idx + 1}`,
        name: c.name.trim(),
        code: c.code || `CUR-${101 + idx * 10}`,
        prerequisites: [c.prerequisite || 'Day 1 Baseline'],
        targetMasteryPct: 90,
        currentMasteryPct: Math.max(45, Math.min(86, baselineMockScore - idx * 2)),
        weeklyHoursAllocated: Number(c.weeklyHours) || 3,
        status: 'Observable',
      }));

      applyDiagnosticPlan({
        studentName: payloadInput.studentName,
        track: payloadInput.track,
        targetCollegesOrRoles: payloadInput.targetCollegesOrRoles,
        intendedMajorOrRole: payloadInput.intendedMajorOrRole,
        examOrProgramFocus: payloadInput.examOrProgramFocus,
        baselineMockScore: payloadInput.baselineMockScore,
        weeklyStudyHours: payloadInput.weeklyStudyHours,
        learningStyle: payloadInput.learningStyle,
        personalityProfile: payloadInput.personalityProfile,
        syllabusModules: alignedModules,
        roadmapPhases: localPlan.roadmapPhases,
        dailySessions: localPlan.dailySessions.map((s, idx) => ({
          ...s,
          subjectModule: alignedModules[idx % alignedModules.length].name,
        })),
      });
      return;
    }

    setLoadingAi(true);
    try {
      const plan = await generateDiagnosticPlan(payloadInput, false);
      const finalModules: SyllabusModule[] =
        plan.syllabusModules.length > 0
          ? plan.syllabusModules.map((m, idx) => ({
              ...m,
              name: validCourses[idx]?.name.trim() || m.name,
              weeklyHoursAllocated: validCourses[idx]?.weeklyHours || m.weeklyHoursAllocated,
            }))
          : validCourses.map((c, idx) => ({
              id: `MOD-U-${idx + 1}`,
              name: c.name.trim(),
              code: c.code,
              prerequisites: [c.prerequisite],
              targetMasteryPct: 90,
              currentMasteryPct: baselineMockScore,
              weeklyHoursAllocated: c.weeklyHours,
              status: 'Observable',
            }));

      applyDiagnosticPlan({
        studentName: payloadInput.studentName,
        track: payloadInput.track,
        targetCollegesOrRoles: payloadInput.targetCollegesOrRoles,
        intendedMajorOrRole: payloadInput.intendedMajorOrRole,
        examOrProgramFocus: payloadInput.examOrProgramFocus,
        baselineMockScore: payloadInput.baselineMockScore,
        weeklyStudyHours: payloadInput.weeklyStudyHours,
        learningStyle: payloadInput.learningStyle,
        personalityProfile: payloadInput.personalityProfile,
        syllabusModules: finalModules,
        roadmapPhases: plan.roadmapPhases,
        dailySessions: plan.dailySessions,
      });
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="min-h-screen rance-cosmic-bg text-slate-100">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#080414]/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <RanceLogo variant="header" dark />

          <nav
            aria-label="Primary links"
            className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-300"
          >
            <button
              type="button"
              onClick={() => scrollToSection('rance-journeys')}
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              College &amp; Exam Journeys
            </button>
            <button
              type="button"
              onClick={() => handleOpenCodingLabLanguage('python')}
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Coding Lab
            </button>
            <button
              type="button"
              onClick={() => enterDemoSandbox('college-cs-ai')}
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Live Demo
            </button>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              {authUser ? authUser.displayName?.split(' ')[0] || 'Account' : 'Login'}
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-lg whitespace-nowrap"
            >
              {authUser ? (
                <UserCheck className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{authUser ? 'Account' : 'Login'}</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('rance-plan-builder')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-lg shadow-lg shadow-fuchsia-600/30 transition-all hover:scale-[1.02] whitespace-nowrap shrink-0"
            >
              <span>Let&apos;s go!</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-20 space-y-16">
        {/* COSMIC HERO SECTION (Modeled on Reference Layout with 100% Rance Branding) */}
        <section className="relative flex flex-col items-center text-center pt-2 sm:pt-4">
          {/* Announcement Line */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] border border-violet-300/20 text-[11px] sm:text-xs font-medium text-violet-200 backdrop-blur-md"
          >
            <Sparkles className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" aria-hidden="true" />
            <span>
              Rance Early MVP · 100% Free Right Now (Don&apos;t Worry About Money!) · Full Job Prep Coming Next
            </span>
          </motion.div>

          {/* Giant Display Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="mt-7 font-display text-4xl sm:text-6xl lg:text-[68px] font-extrabold tracking-tight text-white leading-[1.06] max-w-4xl text-balance"
          >
            Make every <span className="rance-gradient-text">Study Session</span> Count.
          </motion.h1>

          {/* Clean Value Proposition Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1 }}
            className="mt-5 text-sm sm:text-lg text-slate-300 max-w-2xl leading-relaxed"
          >
            Welcome to <strong className="text-white">Rance</strong> — we&apos;re a freshly launched
            MVP, so it&apos;s <strong className="text-emerald-300">100% free right now</strong>{' '}
            (don&apos;t worry about the money!). Team up with your personal{' '}
            <strong className="text-white">AI Mentor</strong>, and stack verified proof for college
            today — with <strong className="text-fuchsia-300">Job Prep</strong> rolling out next.
          </motion.p>

          {/* Primary CTA Pair */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.15 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5"
          >
            <button
              type="button"
              onClick={() => scrollToSection('rance-plan-builder')}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-semibold text-white rance-cta-gradient rounded-full shadow-xl shadow-fuchsia-600/35 transition-all hover:scale-[1.02]"
            >
              <span>Get Started Free</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleOpenCodingLabLanguage('python')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 rounded-full backdrop-blur-md transition-all"
            >
              <Code2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Open 7-Language Coding Lab</span>
            </button>
          </motion.div>

          {/* FLOATING COSMIC DASHBOARD SHOWCASE (Inspired directly by the user's reference image) */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2 }}
            className="relative w-full max-w-5xl mt-14 sm:mt-16 pt-6"
          >
            {/* Floating Accent Cards Row (Desktop tilted cards matching reference geometry) */}
            <div className="hidden md:flex items-end justify-between gap-6 px-4 mb-5">
              {/* Left Tilted Card: Study Patterns */}
              <div className="w-56 -rotate-3 bg-[#150e31]/90 border border-violet-400/25 rounded-2xl p-4 text-left shadow-2xl shadow-black/50 backdrop-blur-md">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className="inline-flex items-center gap-1.5 text-violet-300 font-semibold">
                    <TrendingUp className="w-3 h-3" aria-hidden="true" />
                    PATTERNS
                  </span>
                  <span>14:00</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-3">Peak Focus Window</p>
                <div className="mt-2 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full w-4/5 bg-gradient-to-r from-violet-400 to-fuchsia-400 rounded-full" />
                </div>
              </div>

              {/* Center-Right Floating Pill: Rance Scholar XP Progress */}
              <div className="flex-1 max-w-md bg-[#160f36]/95 border border-fuchsia-400/40 rounded-full px-4 py-3 flex items-center gap-3.5 shadow-2xl shadow-fuchsia-950/60 backdrop-blur-md">
                <div className="w-9 h-9 rounded-full rance-cta-gradient flex items-center justify-center font-mono text-xs font-bold text-white shrink-0">
                  12
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-slate-200 font-semibold tracking-wider uppercase">
                      Rance Scholar
                    </span>
                    <span className="text-fuchsia-300 font-semibold tabular-nums">2,510 XP</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full w-3/4 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500 rounded-full" />
                  </div>
                </div>
              </div>

              {/* Right Tilted Cobalt Card: AI Forecast */}
              <div className="w-52 rotate-3 bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 border border-blue-300/35 rounded-2xl p-4 text-center shadow-2xl shadow-blue-950/60">
                <p className="text-[10px] font-mono uppercase tracking-wider text-blue-100/90 flex items-center justify-center gap-1">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  AI Forecast
                </p>
                <p className="mt-1 font-display text-3xl font-extrabold text-white tabular-nums">
                  94%
                </p>
                <p className="text-[11px] text-blue-100/85 mt-0.5">Predicted Exam Score</p>
              </div>
            </div>

            {/* Center Cosmic Dashboard Preview Panel */}
            <div className="bg-[#120b2a]/92 border border-violet-300/20 rounded-3xl p-5 sm:p-7 shadow-2xl shadow-black/60 backdrop-blur-xl text-left">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                {/* Left: Global Insights Metric Preview */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-mono font-semibold text-violet-300 tracking-wider uppercase">
                    <Clock className="w-4 h-4 text-fuchsia-400" aria-hidden="true" />
                    <span>Global Insights</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-4xl sm:text-5xl font-extrabold text-white tabular-nums">
                      24h
                    </span>
                    <span className="font-display text-xl font-bold text-violet-300 tabular-nums">
                      39m
                    </span>
                    <span className="ml-2 text-xs font-medium text-emerald-300">
                      +18% this week
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Every coding run, 15-minute daily quest, and Boss Quiz updates your live mastery
                    rings and college readiness forecast automatically.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => enterDemoSandbox('college-cs-ai')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/15 transition-colors"
                    >
                      <Compass className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                      <span>Explore Full Dashboard Demo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 transition-colors"
                    >
                      <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{authUser ? 'My Private Cloud' : 'Free Private Account'}</span>
                    </button>
                  </div>
                </div>

                {/* Middle: Subject Distribution + Interactive 7-Language Quick Launcher */}
                <div className="lg:col-span-5 bg-[#191138]/90 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-300">
                      Subject &amp; Code Lab Launcher
                    </span>
                    <span className="text-[11px] font-mono text-emerald-300">Random Mode ON</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Click any language below to jump straight into a fresh, randomized unsolved
                    challenge:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {CODING_LANGUAGES.map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => handleOpenCodingLabLanguage(lang.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d0720] hover:bg-violet-500/25 border border-white/10 hover:border-fuchsia-400/45 text-xs font-medium text-slate-100 transition-all"
                      >
                        <span className={`font-mono text-[10px] font-bold ${lang.accentClass}`}>
                          {lang.shortTag}
                        </span>
                        <span>{lang.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right: Official Rance Brand Emblem */}
                <div className="lg:col-span-2 flex flex-col items-center justify-center gap-2">
                  <div className="w-28 h-28 rounded-2xl bg-black border border-amber-400/45 p-1.5 shadow-xl shadow-amber-950/40 overflow-hidden">
                    <img
                      src={ranceLogoImg}
                      alt="Rance official emblem"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300">
                    Learn · Build · Grow
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* CLEAR COLLEGE & EXAM PREPARATION JOURNEYS */}
        <section id="rance-journeys" className="space-y-5 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>Clear College &amp; Exam Preparation Journeys</span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                Pick your exact exam, college major, or career track
              </h2>
            </div>
            <p className="text-xs text-slate-300 max-w-md">
              Clicking any journey loads your recommended subjects, weekly hours, and target milestones
              straight into the 90-day builder below.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CURRICULUM_TEMPLATES.map((tpl) => {
              const active = selectedTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    handleSelectTemplate(tpl.id);
                    scrollToSection('rance-plan-builder');
                  }}
                  className={`text-left p-5 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                    active
                      ? 'bg-gradient-to-br from-violet-600/25 via-fuchsia-600/15 to-[#150e31] border-fuchsia-400/60 shadow-lg shadow-fuchsia-950/40'
                      : 'bg-[#130c2b]/90 border-white/10 hover:border-violet-400/40 hover:bg-[#191138]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-violet-200">
                        {tpl.badge}
                      </span>
                      {active && (
                        <span className="text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Selected
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-white">{tpl.label}</h3>
                    <p className="text-xs text-slate-300">{tpl.defaultExamFocus}</p>
                  </div>
                  <p className="text-[11px] text-slate-400 pt-2 border-t border-white/10 truncate">
                    {tpl.courses.map((c) => c.name).join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* UNLOCKABLE SCHOOL-STEREOTYPE AI MENTOR SQUAD */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <MessageSquareHeart className="w-4 h-4" aria-hidden="true" />
                <span>Unlockable AI Mentor Squad</span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                Hit big goals to unlock new school mentors
              </h2>
            </div>
            <p className="text-xs text-slate-300 max-w-md">
              Start free with Kai on Day 1 — unlock mentors for exams, coding, sports, music,
              finance, debate &amp; careers as you level up.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {AI_MENTOR_ROSTER.map((mentor, idx) => (
              <button
                key={mentor.id}
                type="button"
                onClick={() => openMentorWithPersona(mentor.id)}
                className="text-left p-4 rounded-2xl bg-[#130c2b]/95 border border-white/10 hover:border-fuchsia-400/45 hover:bg-[#191138] transition-all flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${mentor.accentGradient} flex items-center justify-center font-mono text-[11px] font-extrabold text-white shadow-md`}
                    >
                      {mentor.shortTag}
                    </div>
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded-md border ${
                        idx === 0
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                          : 'bg-white/5 text-amber-300 border-white/10'
                      }`}
                    >
                      {idx === 0 ? 'FREE DAY 1' : mentor.unlockGoalTitle}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      {mentor.name} · {mentor.archetype}
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">{mentor.tagline}</p>
                  </div>
                </div>
                <p className={`text-[10px] font-mono ${mentor.accentText} pt-2 border-t border-white/10 truncate`}>
                  {mentor.domains.slice(0, 3).join(' · ')}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* MAIN 2-COLUMN PLAN BUILDER + MENTOR & LIVE DEMO */}
        <div
          id="rance-plan-builder"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start scroll-mt-20"
        >
          {/* LEFT 7 COLS: Cosmic Dark Plan Builder */}
          <section className="lg:col-span-7 bg-[#130c2b]/95 rounded-2xl border border-white/10 p-5 sm:p-7 space-y-6 shadow-xl">
            <div className="border-b border-white/10 pb-4">
              <div className="flex items-center gap-2 text-xs font-mono text-fuchsia-300">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>STEP 1 · CUSTOMIZE YOUR 90-DAY PLAN</span>
              </div>
              <h2 className="font-display text-xl font-bold text-white mt-1">
                Personalize your classes &amp; launch your dashboard
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Rance converts your subjects into 15-minute daily quests, interactive Skill Tree
                rings, and randomized coding builds.
              </p>
            </div>

            {/* Student Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="lp-student-name" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Your Name
                </label>
                <input
                  id="lp-student-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g., Alex Chen"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0b061c] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
              </div>

              <div>
                <label htmlFor="lp-major-focus" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Your Goal (Major, Exam, or Career)
                </label>
                <input
                  id="lp-major-focus"
                  type="text"
                  value={intendedMajorOrRole}
                  onChange={(e) => setIntendedMajorOrRole(e.target.value)}
                  placeholder="e.g., Computer Science & AI"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0b061c] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="lp-targets" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Target Colleges, Scholarships, or Roles (comma-separated)
                </label>
                <input
                  id="lp-targets"
                  type="text"
                  value={targetCollegesText}
                  onChange={(e) => setTargetCollegesText(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0b061c] text-white border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
              </div>

              <div>
                <label htmlFor="lp-exam-focus" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Exam or Program Focus
                </label>
                <input
                  id="lp-exam-focus"
                  type="text"
                  value={examOrProgramFocus}
                  onChange={(e) => setExamOrProgramFocus(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0b061c] text-white border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="lp-baseline" className="text-xs font-medium text-slate-200">
                    Starting Confidence
                  </label>
                  <span className="font-mono text-xs font-semibold text-fuchsia-300 tabular-nums">
                    {baselineMockScore}%
                  </span>
                </div>
                <input
                  id="lp-baseline"
                  type="range"
                  min={40}
                  max={90}
                  value={baselineMockScore}
                  onChange={(e) => setBaselineMockScore(Number(e.target.value))}
                  className="w-full accent-fuchsia-500 mt-1.5"
                />
              </div>
            </div>

            {/* Editable Subjects */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-white">
                    Your Subjects ({courses.length}) ·{' '}
                    <span className="font-mono text-emerald-300 tabular-nums">
                      {totalWeeklyHours} hrs/week
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Each subject becomes a Skill Tree ring you level up by finishing quests &amp; code builds.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRawPaste((v) => !v)}
                    className="text-xs font-medium text-slate-200 hover:text-white px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10"
                  >
                    {showRawPaste ? 'Close Paste' : 'Paste List'}
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCourse}
                    className="inline-flex items-center gap-1 text-xs font-medium text-fuchsia-200 px-2.5 py-1.5 rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/15 hover:bg-fuchsia-500/25"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add Subject
                  </button>
                </div>
              </div>

              {showRawPaste && (
                <div className="p-3.5 rounded-xl bg-[#0b061c] border border-white/15 space-y-2">
                  <label htmlFor="lp-raw-paste" className="block text-xs font-medium text-slate-200">
                    Paste your classes or topics (one per line):
                  </label>
                  <textarea
                    id="lp-raw-paste"
                    rows={3}
                    value={rawSyllabusPaste}
                    onChange={(e) => setRawSyllabusPaste(e.target.value)}
                    placeholder="e.g.&#10;Python Programming&#10;AP Calculus BC&#10;Physics Mechanics&#10;C++ Data Structures"
                    className="w-full px-3 py-2 text-xs bg-[#130c2b] text-white placeholder:text-slate-500 border border-white/15 rounded-lg focus:outline-none focus:border-fuchsia-400"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleParseRawSyllabus}
                      className="px-3 py-1.5 text-xs font-semibold text-white rance-cta-gradient rounded-lg"
                    >
                      Load Subjects
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {courses.map((course, idx) => (
                  <div
                    key={course.id}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#1a1138]/80 border border-white/10"
                  >
                    <div className="col-span-7 sm:col-span-8">
                      <label htmlFor={`course-name-${course.id}`} className="sr-only">
                        Subject {idx + 1}
                      </label>
                      <input
                        id={`course-name-${course.id}`}
                        type="text"
                        value={course.name}
                        onChange={(e) => handleUpdateCourse(course.id, 'name', e.target.value)}
                        placeholder={`Subject ${idx + 1} (e.g., Python & Algorithms)`}
                        className="w-full px-2.5 py-1.5 text-xs font-medium text-white bg-[#0b061c] border border-white/10 rounded-lg focus:outline-none focus:border-fuchsia-400"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-3 flex items-center gap-1">
                      <label htmlFor={`course-hrs-${course.id}`} className="sr-only">
                        Hours per week
                      </label>
                      <input
                        id={`course-hrs-${course.id}`}
                        type="number"
                        min={1}
                        max={20}
                        step={0.5}
                        value={course.weeklyHours}
                        onChange={(e) =>
                          handleUpdateCourse(course.id, 'weeklyHours', Number(e.target.value))
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono tabular-nums text-white bg-[#0b061c] border border-white/10 rounded-lg focus:outline-none focus:border-fuchsia-400"
                      />
                      <span className="text-[11px] text-slate-400 shrink-0">hrs</span>
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveCourse(course.id)}
                        disabled={courses.length <= 1}
                        aria-label={`Remove ${course.name || `subject ${idx + 1}`}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {statusNotice && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200">
                {statusNotice}
              </div>
            )}

            {/* Launch Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                disabled={loadingAi}
                onClick={() => handleLaunchCurriculum(false)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white rance-cta-gradient rounded-xl shadow-lg shadow-fuchsia-600/25 disabled:opacity-60 transition-all"
              >
                {loadingAi ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Building Your Rance Plan...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Start My Free Plan (AI-Tailored)</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={loadingAi}
                onClick={() => handleLaunchCurriculum(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl transition-colors whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Quick Start Now</span>
              </button>
            </div>
          </section>

          {/* RIGHT 5 COLS: AI Mentor + Roadmap + Instant Demo */}
          <aside className="lg:col-span-5 space-y-5">
            {/* Personal AI Mentor Card */}
            <div className="bg-[#130c2b]/95 rounded-2xl border border-white/10 p-5 space-y-3.5 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl rance-cta-gradient flex items-center justify-center shadow-md shadow-fuchsia-600/30">
                  <MessageSquareHeart className="w-5 h-5 text-white" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-white">
                    Your Personal Rance AI Mentor
                  </h2>
                  <p className="text-[11px] text-emerald-300 font-medium">
                    Included free · Zero paywalls
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0b061c] border border-white/10 text-xs text-slate-200 leading-relaxed">
                &ldquo;Welcome to Rance — we&apos;re a freshly launched MVP, so it&apos;s 100% free
                right now (don&apos;t worry about the money!). Team up with your AI Mentor Squad for
                school, coding, music, sports &amp; finance, and stack proof for college &amp; Job
                Prep!&rdquo;
              </div>

              <button
                type="button"
                onClick={() =>
                  openMentorWithPrompt(
                    'Hey Kai! Show me how to start on Rance and unlock the other mentors.'
                  )
                }
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 rounded-xl hover:bg-fuchsia-500/25 transition-colors"
              >
                <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chat with Rance AI Mentor</span>
              </button>
            </div>

            {/* Honest Roadmap */}
            <div className="bg-[#130c2b]/95 rounded-2xl border border-white/10 p-5 space-y-3 shadow-xl">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-amber-300" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-white">
                  Free Today · Job Prep Next
                </h2>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-slate-300">
                    <strong className="text-white">Live Free Today:</strong> Randomized 7-Language
                    Coding Lab, Unlockable AI Mentor Squad, Daily Quests, and Proof Vault.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Layers className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-slate-300">
                    <strong className="text-white">Rolling Out Next:</strong> Full Job Prep, mock
                    interviews, and recruiter-ready portfolios.
                  </p>
                </div>
              </div>
            </div>

            {/* Explore Live Demo Profiles */}
            <div className="bg-[#130c2b]/95 rounded-2xl border border-white/10 p-5 space-y-3.5 shadow-xl">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                  Presenting Rance Live?
                </span>
                <h2 className="font-display text-sm font-bold text-white mt-0.5">
                  Jump Into a Sample Student Dashboard
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Inspect a full 34-day sample student profile with completed quests, badges, and
                  Coding Lab unlocked immediately.
                </p>
              </div>

              <div className="space-y-2">
                {PRESET_METADATA.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => enterDemoSandbox(preset.id as PresetId)}
                    className="w-full text-left p-3 rounded-xl border border-white/10 bg-[#1a1138]/75 hover:bg-violet-500/20 hover:border-fuchsia-400/40 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {preset.fullLabel}
                      </p>
                      <p className="text-[11px] text-slate-300 truncate mt-0.5">
                        {preset.subtitle}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-fuchsia-300 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
