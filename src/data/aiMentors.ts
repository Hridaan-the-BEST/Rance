import type { AppState, GamificationSummary } from '../types';

export type MentorId =
  | 'friendly-senior'
  | 'valedictorian'
  | 'robotics-nerd'
  | 'varsity-captain'
  | 'band-art-kid'
  | 'finance-deca'
  | 'debate-captain'
  | 'career-scout';

export interface AiMentorPersona {
  id: MentorId;
  name: string;
  archetype: string;
  schoolStereotype: string;
  shortTag: string;
  tagline: string;
  domains: string[];
  accentGradient: string;
  accentText: string;
  accentBorder: string;
  unlockGoalTitle: string;
  unlockRequirement: string;
  voiceStyle: string;
  quickPrompts: string[];
}

export interface EvaluatedMentor extends AiMentorPersona {
  unlocked: boolean;
  progressLabel: string;
  progressPct: number;
}

export const AI_MENTOR_ROSTER: AiMentorPersona[] = [
  {
    id: 'friendly-senior',
    name: 'Kai',
    archetype: 'The Friendly Senior',
    schoolStereotype: 'Chill Upperclassman',
    shortTag: 'SR',
    tagline: 'Has your back from Day 1 — study habits, classes, college roadmap, and zero stress.',
    domains: ['Study Plans', 'College Prep', 'Daily Quests', 'Life Balance'],
    accentGradient: 'from-violet-500 via-fuchsia-500 to-pink-500',
    accentText: 'text-fuchsia-300',
    accentBorder: 'border-fuchsia-400/40',
    unlockGoalTitle: 'Day 1 Starter Mentor',
    unlockRequirement: 'Unlocked free on Day 1 for every Rance student',
    voiceStyle:
      'Warm, supportive, lightly Gen-Z upperclassman who gives clear, hype, practical advice with zero jargon.',
    quickPrompts: [
      'Give me a 15-min study gameplan for today',
      'Is Rance really 100% free right now?',
      'How do I unlock the other AI Mentors?',
    ],
  },
  {
    id: 'valedictorian',
    name: 'Maya',
    archetype: 'The Valedictorian',
    schoolStereotype: 'Honor Roll Strategist',
    shortTag: 'VAL',
    tagline: 'Exam strategy, AP/SAT/IB prep, scholarship essays, and laser-focused note systems.',
    domains: ['Exams & AP/SAT', 'GPA Strategy', 'Scholarships', 'Study Systems'],
    accentGradient: 'from-sky-500 via-blue-500 to-indigo-500',
    accentText: 'text-sky-300',
    accentBorder: 'border-sky-400/40',
    unlockGoalTitle: 'Honor Roll Momentum',
    unlockRequirement: 'Reach Level 2 (400+ XP) or log 3+ verified Proof Vault items',
    voiceStyle:
      'Sharp, organized, encouraging top-of-the-class strategist who breaks exams and essays into clean step-by-step checklists.',
    quickPrompts: [
      'Build a 7-day exam crunch schedule for my hardest class',
      'How do I avoid losing points to careless exam mistakes?',
      'Help me brainstorm a standout scholarship angle',
    ],
  },
  {
    id: 'robotics-nerd',
    name: 'Devon',
    archetype: 'The Robotics & Code Kid',
    schoolStereotype: 'CS Lab Builder',
    shortTag: 'DEV',
    tagline: 'Debugs Python, C++, C, Lua, Java, JS, and HTML/CSS plus hackathons & side projects.',
    domains: ['Python & C++', 'Lua / Java / JS', 'Hackathons', 'Tech Projects'],
    accentGradient: 'from-emerald-500 via-teal-500 to-cyan-500',
    accentText: 'text-emerald-300',
    accentBorder: 'border-emerald-400/40',
    unlockGoalTitle: 'First Code Ship',
    unlockRequirement: 'Complete 1 Lab / Code Build in the Coding Lab or Proof Vault',
    voiceStyle:
      'Excited, hands-on CS/robotics club tinkerer who explains algorithms, pointers, and debugging like a teammate at a hackathon.',
    quickPrompts: [
      'Help me think through a Python or C++ coding problem without spoiling it',
      'Give me a weekend coding project idea for college apps',
      'Explain pointers in C like I am 15',
    ],
  },
  {
    id: 'varsity-captain',
    name: 'Marcus',
    archetype: 'The Varsity Captain',
    schoolStereotype: 'Student-Athlete Leader',
    shortTag: 'CAP',
    tagline: 'Sports training, athletic recruiting, conditioning, game-day mindset & juggling practice with grades.',
    domains: ['Sports & Athletics', 'Training & Grit', 'Recruiting', 'Time Management'],
    accentGradient: 'from-amber-500 via-orange-500 to-rose-500',
    accentText: 'text-amber-300',
    accentBorder: 'border-amber-400/40',
    unlockGoalTitle: 'Consistency Streak',
    unlockRequirement: 'Hit a 3-day study streak or log 5+ Proof Vault items',
    voiceStyle:
      'High-energy, disciplined, team-first varsity captain who coaches sports training, mental toughness, and balancing athletics with school.',
    quickPrompts: [
      'Build a weekly schedule balancing sports practice and homework',
      'How do I get noticed for college athletic recruiting?',
      'Give me a pre-game & pre-exam focus routine',
    ],
  },
  {
    id: 'band-art-kid',
    name: 'Luna',
    archetype: 'The Band & Studio Kid',
    schoolStereotype: 'Music & Creative Producer',
    shortTag: 'ART',
    tagline: 'Music theory, songwriting, instruments, beatmaking, auditions, and standout creative portfolios.',
    domains: ['Music & Theory', 'Songwriting', 'Auditions', 'Creative Design'],
    accentGradient: 'from-pink-500 via-rose-500 to-purple-500',
    accentText: 'text-pink-300',
    accentBorder: 'border-pink-400/40',
    unlockGoalTitle: 'Multi-Skill Creator',
    unlockRequirement: 'Earn 2+ distinct proof types across any subject',
    voiceStyle:
      'Creative, expressive, encouraging band/music producer and visual artist who makes music theory, practice drills, and portfolios fun.',
    quickPrompts: [
      'Give me a 20-min daily practice drill to level up my instrument',
      'Teach me a cool chord progression for a chill indie or lo-fi track',
      'How do I build a music or art portfolio for college?',
    ],
  },
  {
    id: 'finance-deca',
    name: 'Priya',
    archetype: 'The Finance & DECA Kid',
    schoolStereotype: 'Future Founder & Investor',
    shortTag: 'FIN',
    tagline: 'Personal finance, budgeting, investing basics, side hustles, DECA pitches & money smarts.',
    domains: ['Personal Finance', 'Investing 101', 'Business & DECA', 'Side Hustles'],
    accentGradient: 'from-lime-500 via-emerald-500 to-teal-500',
    accentText: 'text-lime-300',
    accentBorder: 'border-lime-400/40',
    unlockGoalTitle: 'Builder Capital',
    unlockRequirement: 'Reach 1,200+ XP (Level 4) or draft 2+ Resume/College claims',
    voiceStyle:
      'Savvy, sharp, approachable investing-club & DECA president who demystifies money, compound interest, budgeting, and pitching ideas.',
    quickPrompts: [
      'Explain index funds & compound interest in plain English',
      'Help me make a realistic student budget for college',
      'How do I pitch a business or startup idea in 60 seconds?',
    ],
  },
  {
    id: 'debate-captain',
    name: 'Zoe',
    archetype: 'The Debate Captain',
    schoolStereotype: 'Mock Trial & Speech Ace',
    shortTag: 'DEB',
    tagline: 'Sharpens interviews, public speaking, Boss Viva defenses, persuasive essays & tough Q&As.',
    domains: ['Public Speaking', 'Interviews', 'Boss Vivas', 'Persuasive Essays'],
    accentGradient: 'from-purple-500 via-violet-500 to-indigo-500',
    accentText: 'text-violet-300',
    accentBorder: 'border-violet-400/40',
    unlockGoalTitle: 'Viva Survivor',
    unlockRequirement: 'Pass 1 Boss Viva Challenge with 75%+ resilience',
    voiceStyle:
      'Quick-witted, confident, constructive debate captain who trains crisp arguments, killer interview answers, and zero stage fright.',
    quickPrompts: [
      'Quiz me with a tough college or job interview question',
      'How do I structure a killer argument or essay intro?',
      'Coach me to pass my next Boss Viva without rambling',
    ],
  },
  {
    id: 'career-scout',
    name: 'Alex',
    archetype: 'The Pro Alumni Scout',
    schoolStereotype: 'Career & Job-Prep Mentor',
    shortTag: 'PRO',
    tagline: 'Internships, LinkedIn, resumes, salary negotiation, career paths & upcoming Rance Job Prep.',
    domains: ['Job Prep', 'Internships', 'Resumes', 'Career Strategy'],
    accentGradient: 'from-amber-400 via-yellow-500 to-orange-500',
    accentText: 'text-yellow-300',
    accentBorder: 'border-amber-300/45',
    unlockGoalTitle: 'Verified Future Legend',
    unlockRequirement: 'Reach 2,200+ XP (Level 8) or Verified mastery on any class',
    voiceStyle:
      'Grounded, encouraging young alum who already landed top offers and shares insider career, internship, and networking playbooks.',
    quickPrompts: [
      'How do I turn my Rance coding & study proofs into internship interviews?',
      'Review what makes a student resume actually stand out',
      'How should I pick a career path combining tech, finance, or sports?',
    ],
  },
];

export function getMentorById(id?: string): AiMentorPersona {
  return AI_MENTOR_ROSTER.find((m) => m.id === id) || AI_MENTOR_ROSTER[0];
}

export function evaluateMentorUnlocks(
  state: AppState,
  gamification: GamificationSummary
): EvaluatedMentor[] {
  const totalArtifacts = state.ledger.length;
  const codeBuilds = state.ledger.filter((a) => a.artifactType === 'Lab / Code Build').length;
  const distinctTypesGlobal = new Set(state.ledger.map((a) => a.artifactType)).size;
  const vivaPasses = state.ledger.filter(
    (a) => a.artifactType === 'Arena Defense' && (a.resilienceScore ?? a.scorePct) >= 75
  ).length;
  const hasVerifiedModule = gamification.skillTreeNodes.some((n) => n.mode === 'Proven');
  const claimsCount = state.claims.length;

  return AI_MENTOR_ROSTER.map((mentor) => {
    switch (mentor.id) {
      case 'friendly-senior':
        return {
          ...mentor,
          unlocked: true,
          progressLabel: 'Unlocked',
          progressPct: 100,
        };
      case 'valedictorian': {
        const unlocked = gamification.totalXp >= 400 || totalArtifacts >= 3;
        const pct = Math.min(
          100,
          Math.max(Math.round((gamification.totalXp / 400) * 100), Math.round((totalArtifacts / 3) * 100))
        );
        return {
          ...mentor,
          unlocked,
          progressLabel: unlocked ? 'Unlocked' : `${totalArtifacts}/3 proofs · ${gamification.totalXp}/400 XP`,
          progressPct: pct,
        };
      }
      case 'robotics-nerd': {
        const unlocked = codeBuilds >= 1;
        return {
          ...mentor,
          unlocked,
          progressLabel: unlocked ? 'Unlocked' : `${codeBuilds}/1 Coding Lab build`,
          progressPct: unlocked ? 100 : 0,
        };
      }
      case 'varsity-captain': {
        const unlocked = gamification.dailyStreakDays >= 3 || totalArtifacts >= 5;
        const pct = Math.min(
          100,
          Math.max(
            Math.round((gamification.dailyStreakDays / 3) * 100),
            Math.round((totalArtifacts / 5) * 100)
          )
        );
        return {
          ...mentor,
          unlocked,
          progressLabel: unlocked
            ? 'Unlocked'
            : `${gamification.dailyStreakDays}/3d streak · ${totalArtifacts}/5 proofs`,
          progressPct: pct,
        };
      }
      case 'band-art-kid': {
        const unlocked = distinctTypesGlobal >= 2;
        return {
          ...mentor,
          unlocked,
          progressLabel: unlocked ? 'Unlocked' : `${distinctTypesGlobal}/2 proof types`,
          progressPct: Math.min(100, Math.round((distinctTypesGlobal / 2) * 100)),
        };
      }
      case 'finance-deca': {
        const unlocked = gamification.totalXp >= 1200 || claimsCount >= 2;
        const pct = Math.min(
          100,
          Math.max(Math.round((gamification.totalXp / 1200) * 100), Math.round((claimsCount / 2) * 100))
        );
        return {
          ...mentor,
          unlocked,
          progressLabel: unlocked ? 'Unlocked' : `${gamification.totalXp}/1,200 XP · ${claimsCount}/2 claims`,
          progressPct: pct,
        };
      }
      case 'debate-captain': {
        const unlocked = vivaPasses >= 1;
        return {
          ...mentor,
          unlocked,
          progressLabel: unlocked ? 'Unlocked' : `${vivaPasses}/1 Boss Viva passed`,
          progressPct: unlocked ? 100 : 0,
        };
      }
      case 'career-scout': {
        const unlocked = gamification.totalXp >= 2200 || hasVerifiedModule;
        const pct = unlocked ? 100 : Math.min(99, Math.round((gamification.totalXp / 2200) * 100));
        return {
          ...mentor,
          unlocked,
          progressLabel: unlocked ? 'Unlocked' : `${gamification.totalXp}/2,200 XP or 1 Verified class`,
          progressPct: pct,
        };
      }
    }
  });
}

export function buildLocalPersonaReply(
  mentor: AiMentorPersona,
  context: {
    studentName: string;
    currentDay: number;
    level: number;
    totalXp: number;
    weakestModule: string;
    recoveryLockActive: boolean;
  },
  message: string
): { reply: string; suggestedActions: string[] } {
  const lower = message.toLowerCase();

  if (/money|price|cost|free|pay|subscription/i.test(lower)) {
    return {
      reply: `${mentor.name} (${mentor.archetype}): Real talk — Rance is a freshly launched MVP, so it's 100% free right now (don't worry about the money!). Focus on stacking verified proofs, unlocking the whole Mentor Squad, and getting ready for Job Prep rolling out next.`,
      suggestedActions: mentor.quickPrompts.slice(0, 2),
    };
  }

  if (/music|song|chord|guitar|piano|band|beat|sing|audition|art|draw/i.test(lower)) {
    return {
      reply: `${mentor.name} (${mentor.archetype}): Love the creative energy! For music or creative growth, split 20 minutes into 3 blocks: 5 min warmup (scales/rhythm or quick sketches), 10 min tackling one tricky bar or technique slowly with a metronome, and 5 min recording a raw take to hear what improved. Want a chord progression, audition plan, or portfolio checklist next?`,
      suggestedActions: [
        'Give me a 20-min daily music practice drill',
        'How do I showcase music or art on college apps?',
      ],
    };
  }

  if (/sport|basketball|soccer|football|track|swim|gym|workout|recruit|athlete|coach/i.test(lower)) {
    return {
      reply: `${mentor.name} (${mentor.archetype}): Let's lock in, ${context.studentName}! Student-athletes win on routine: protect sleep first, knock out one 15-min Rance quest right before or after practice so school never piles up, and track one measurable training metric each week (sprint split, shooting %, or recovery). If you're eyeing recruiting, keep a clean 2-minute highlight reel + verified grades ready!`,
      suggestedActions: [
        'Build a weekly schedule balancing practice and homework',
        'Give me a pre-game & pre-exam focus routine',
      ],
    };
  }

  if (/finance|money|invest|stock|budget|crypto|save|business|startup|deca|salary/i.test(lower)) {
    return {
      reply: `${mentor.name} (${mentor.archetype}): Smart move learning finance early! Start with the 50/30/20 student rule (needs / fun / savings & investing), understand how compound interest snowballs low-fee broad index funds over decades, and never invest money you'll need for tuition next semester. Want to map out a student budget or practice a 60-second startup pitch?`,
      suggestedActions: [
        'Explain index funds & compound interest simply',
        'Help me build a student budget for college',
      ],
    };
  }

  if (/code|python|c\+\+|lua|java|css|html|javascript|lab|debug/i.test(lower)) {
    return {
      reply: `${mentor.name} (${mentor.archetype}): Jump into the Coding Lab and hit "Next Random Question" so you test real problem-solving (no pre-solved spoilers!). Break the prompt into inputs, edge cases, and one clean loop before running — passing logs straight to your Proof Vault for +185 to +230 XP!`,
      suggestedActions: [
        'Give me a weekend coding project idea',
        `Give me a 15-min study sprint for ${context.weakestModule}`,
      ],
    };
  }

  if (/job|career|internship|resume|interview/i.test(lower)) {
    return {
      reply: `${mentor.name} (${mentor.archetype}): Strong future focus! Every coding build, daily quest, and Boss Viva you verify on Rance today becomes hard evidence for college now — and rolls right into our upcoming Job Prep & interview tracks next. Start with one clean metric-backed bullet in your Resume Pack!`,
      suggestedActions: [
        'What makes a student resume actually stand out?',
        'Quiz me with a tough interview question',
      ],
    };
  }

  if (/unlock|mentor|squad/i.test(lower)) {
    return {
      reply: `${mentor.name} (${mentor.archetype}): Open the "Squad" tab right here to see all 8 school-stereotype mentors! You unlock Maya (Exams) at Lv.2, Devon (Code) after 1 Coding Lab pass, Marcus (Sports) on a 3-day streak, Luna (Music/Art) with 2 proof types, Priya (Finance) at 1,200 XP, Zoe (Debate) after 1 Boss Viva, and Alex (Career) at 2,200 XP!`,
      suggestedActions: mentor.quickPrompts.slice(0, 2),
    };
  }

  return {
    reply: `${mentor.name} (${mentor.archetype}): Hey ${context.studentName}! You're Lv.${context.level} (${context.totalXp} XP) on Day ${context.currentDay}. Best move right now: knock out a quick 15-min quest in ${context.weakestModule} or ask me anything about ${mentor.domains.slice(0, 3).join(', ')} — I've got your back!`,
    suggestedActions: mentor.quickPrompts.slice(0, 2),
  };
}
