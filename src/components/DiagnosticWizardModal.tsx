import { useState } from 'react';
import { AlertCircle, Loader2, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { generateDiagnosticPlan } from '../services/geminiService';
import type { TrackType } from '../types';

const DIAGNOSTIC_QUESTIONS = [
  {
    id: 'q1',
    question: 'When solving an unfamiliar multi-step problem under time pressure, what usually breaks first?',
    options: [
      { label: 'Recalling the right foundational theorem or prerequisite invariant', scoreBonus: -4 },
      { label: 'Structuring the proof/algorithm steps cleanly before coding or writing', scoreBonus: 2 },
      { label: 'Validating edge cases under the final 5-minute time constraint', scoreBonus: 6 },
    ],
  },
  {
    id: 'q2',
    question: 'How do you currently verify that you truly understand a lecture or chapter?',
    options: [
      { label: 'Rereading notes or rewatching recorded lectures', scoreBonus: -6 },
      { label: 'Completing untimed homework problems with notes nearby', scoreBonus: 0 },
      { label: 'Solving timed blind problems and explaining the proof from scratch', scoreBonus: 8 },
    ],
  },
];

export function DiagnosticWizardModal() {
  const { diagnosticOpen, setDiagnosticOpen, applyDiagnosticPlan } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [studentName, setStudentName] = useState('Jordan Avery');
  const [track, setTrack] = useState<TrackType>('both');
  const [targetColleges, setTargetColleges] = useState(
    'Stanford CS, UC Berkeley EECS, National Merit STEM Scholarship'
  );
  const [intendedMajor, setIntendedMajor] = useState('Computer Science & Machine Learning');
  const [examFocus, setExamFocus] = useState('SAT 1550+ / AP Calc BC / Dual-Enrollment CS');
  const [rawSyllabus, setRawSyllabus] = useState(
    'Multivariable Calculus (Partial Derivatives, Stokes Theorem)\nData Structures & Algorithms (Graphs, Dynamic Programming)\nLinear Algebra (Eigenvalues, SVD)\nCollege Research Essay & Quantitative Portfolio'
  );
  const [baselineMock, setBaselineMock] = useState(72);
  const [weeklyHours, setWeeklyHours] = useState(14);
  const [learningStyle, setLearningStyle] = useState('Visual Proof-First · Timed Retrieval');
  const [personalityProfile, setPersonalityProfile] = useState(
    'Analytical Builder · Prefers Strict Quantitative Rubrics'
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({ q1: 1, q2: 1 });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!diagnosticOpen) return null;

  const adjustedBaseline = Math.max(
    45,
    Math.min(
      94,
      baselineMock +
        (DIAGNOSTIC_QUESTIONS[0].options[quizAnswers.q1]?.scoreBonus || 0) +
        (DIAGNOSTIC_QUESTIONS[1].options[quizAnswers.q2]?.scoreBonus || 0)
    )
  );

  const handleGenerate = async (forceLocal = false) => {
    if (!intendedMajor.trim() || !rawSyllabus.trim()) {
      setValidationError('Please enter your intended major/role and at least one syllabus topic.');
      return;
    }
    setValidationError(null);
    setErrorMsg(null);
    setLoading(true);

    const targets = targetColleges
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const result = await generateDiagnosticPlan(
      {
        studentName: studentName.trim() || 'Student',
        track,
        targetCollegesOrRoles: targets.length > 0 ? targets : [intendedMajor],
        intendedMajorOrRole: intendedMajor.trim(),
        examOrProgramFocus: examFocus.trim() || '90-Day Mastery Track',
        rawSyllabus: rawSyllabus.trim(),
        baselineMockScore: adjustedBaseline,
        weeklyStudyHours: weeklyHours,
        learningStyle,
        personalityProfile,
        selectedOpportunities: targets,
      },
      forceLocal
    );

    setLoading(false);

    if (result.errorMessage && !forceLocal) {
      setErrorMsg(result.errorMessage);
      return;
    }

    applyDiagnosticPlan({
      studentName: studentName.trim() || 'Student',
      track,
      targetCollegesOrRoles: targets.length > 0 ? targets : [intendedMajor],
      intendedMajorOrRole: intendedMajor.trim(),
      examOrProgramFocus: examFocus.trim() || '90-Day Mastery Track',
      baselineMockScore: adjustedBaseline,
      weeklyStudyHours: weeklyHours,
      learningStyle,
      personalityProfile,
      syllabusModules: result.syllabusModules,
      roadmapPhases: result.roadmapPhases,
      dailySessions: result.dailySessions,
    });
    setStep(1);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostic-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="bg-[#130c2b] border border-violet-400/25 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0b061c] border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] text-fuchsia-300">Step {step} of 3</p>
            <h2
              id="diagnostic-modal-title"
              className="font-display text-lg font-bold text-white"
            >
              Edit Classes &amp; 90-Day Study Plan
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDiagnosticOpen(false)}
            aria-label="Close diagnostic wizard"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-slate-200 mb-2">
                  Focus Track
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: 'both', label: 'College Admissions + Classes (Both)' },
                      { id: 'admissions', label: 'College Admissions & Entrance Exams' },
                      { id: 'curriculum', label: 'Semester Courses & GPA Mastery' },
                      { id: 'career', label: 'Internship & Early Career Prep' },
                    ] as { id: TrackType; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTrack(opt.id)}
                      className={`px-3.5 py-2.5 text-left text-xs font-medium rounded-xl border transition-all ${
                        track === opt.id
                          ? 'rance-cta-gradient text-white border-fuchsia-400/60'
                          : 'bg-[#1a1138] text-slate-200 border-white/10 hover:border-violet-400/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="diag-name" className="block text-xs font-medium text-slate-200 mb-1">
                    Student Name
                  </label>
                  <input
                    id="diag-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0b061c] text-white border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                  />
                </div>
                <div>
                  <label htmlFor="diag-major" className="block text-xs font-medium text-slate-200 mb-1">
                    Intended Major / Target Role
                  </label>
                  <input
                    id="diag-major"
                    type="text"
                    value={intendedMajor}
                    onChange={(e) => setIntendedMajor(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0b061c] text-white border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="diag-targets" className="block text-xs font-medium text-slate-200 mb-1">
                  Target Colleges, Scholarships, or Internship Programs (comma-separated)
                </label>
                <input
                  id="diag-targets"
                  type="text"
                  value={targetColleges}
                  onChange={(e) => setTargetColleges(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0b061c] text-white border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
              </div>

              <div>
                <label htmlFor="diag-exam" className="block text-xs font-medium text-slate-200 mb-1">
                  Exam or Program Focus (e.g., SAT, AP, IB, JEE, GRE, Semester Courses)
                </label>
                <input
                  id="diag-exam"
                  type="text"
                  value={examFocus}
                  onChange={(e) => setExamFocus(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0b061c] text-white border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="diag-syllabus" className="block text-xs font-medium text-slate-200 mb-1">
                  Paste Your Syllabus / Course List (one module per line)
                </label>
                <textarea
                  id="diag-syllabus"
                  rows={5}
                  value={rawSyllabus}
                  onChange={(e) => setRawSyllabus(e.target.value)}
                  placeholder="e.g. Organic Chemistry II, Linear Algebra, SAT Reading & Math..."
                  className="w-full px-3 py-2 text-sm font-mono bg-[#0b061c] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-fuchsia-500/30 focus:border-fuchsia-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="diag-baseline" className="block text-xs font-medium text-slate-200 mb-1">
                    Baseline Score ({baselineMock}%)
                  </label>
                  <input
                    id="diag-baseline"
                    type="range"
                    min={45}
                    max={92}
                    value={baselineMock}
                    onChange={(e) => setBaselineMock(Number(e.target.value))}
                    className="w-full accent-fuchsia-500"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-slate-400">
                    <span>45%</span>
                    <span className="text-fuchsia-300">Audit: {adjustedBaseline}%</span>
                    <span>92%</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="diag-hours" className="block text-xs font-medium text-slate-200 mb-1">
                    Weekly Study Hours ({weeklyHours} hrs/wk)
                  </label>
                  <input
                    id="diag-hours"
                    type="range"
                    min={5}
                    max={35}
                    value={weeklyHours}
                    onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    className="w-full accent-fuchsia-500"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-slate-400">
                    <span>5h</span>
                    <span className="text-emerald-300">{weeklyHours}h committed</span>
                    <span>35h</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="diag-style" className="block text-xs font-medium text-slate-200 mb-1">
                    Learning Style Profile
                  </label>
                  <select
                    id="diag-style"
                    value={learningStyle}
                    onChange={(e) => setLearningStyle(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0b061c] text-white border border-white/15 rounded-xl"
                  >
                    <option value="Visual Proof-First · Timed Retrieval">
                      Visual Proof-First · Timed Retrieval
                    </option>
                    <option value="Lab-First Synthesis · Error-Driven Drills">
                      Lab-First Synthesis · Error-Driven Drills
                    </option>
                    <option value="Socratic Verbal Teach-Back · Spaced Recall">
                      Socratic Verbal Teach-Back · Spaced Recall
                    </option>
                  </select>
                </div>

                <div>
                  <label htmlFor="diag-personality" className="block text-xs font-medium text-slate-200 mb-1">
                    Study Personality Profile
                  </label>
                  <select
                    id="diag-personality"
                    value={personalityProfile}
                    onChange={(e) => setPersonalityProfile(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0b061c] text-white border border-white/15 rounded-xl"
                  >
                    <option value="Analytical Builder · Prefers Strict Quantitative Rubrics">
                      Analytical Builder · Strict Quantitative Rubrics
                    </option>
                    <option value="Competitive Sprinter · Thrives on Timed Benchmarks">
                      Competitive Sprinter · Timed Benchmarks
                    </option>
                    <option value="Deep Theorist · Needs Conceptual First Principles">
                      Deep Theorist · Conceptual First Principles
                    </option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/10">
                <p className="text-xs font-semibold text-white">
                  Quick Study-Habit Check
                </p>
                {DIAGNOSTIC_QUESTIONS.map((q) => (
                  <div key={q.id} className="space-y-1.5">
                    <p className="text-xs text-slate-200">{q.question}</p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, idx) => (
                        <label
                          key={opt.label}
                          className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer p-2.5 rounded-xl border border-white/10 bg-[#1a1138]/75 hover:border-fuchsia-400/40"
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={quizAnswers[q.id] === idx}
                            onChange={() => setQuizAnswers((p) => ({ ...p, [q.id]: idx }))}
                            className="accent-fuchsia-500"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {validationError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 space-y-2">
              <p className="font-medium">Live AI could not complete: {errorMsg}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerate(false)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 border border-amber-300/40 text-white font-medium hover:bg-white/20"
                >
                  Retry Live AI
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerate(true)}
                  className="px-3 py-1.5 rounded-lg rance-cta-gradient text-white font-medium"
                >
                  Build Instant Local Plan
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#0b061c] flex items-center justify-between">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((step - 1) as 1 | 2) : setDiagnosticOpen(false))}
            className="px-4 py-2 text-xs font-medium text-slate-200 bg-white/10 border border-white/15 rounded-xl hover:bg-white/15"
          >
            {step > 1 ? 'Back' : 'Cancel'}
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((step + 1) as 2 | 3)}
              className="px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              disabled={loading}
              onClick={() => handleGenerate(false)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rance-cta-gradient rounded-xl disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating 90-Day Plan...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate 90-Day Plan</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
