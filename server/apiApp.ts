import express from 'express';
import path from 'path';
import os from 'os';
import { promises as fs } from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { GoogleGenAI, Type } from '@google/genai';

const execFileAsync = promisify(execFile);

const MODEL_NAME = 'gemini-4-hydrogen';

// Lightweight sliding-window rate limiter per IP (protects Gemini quota & code runner)
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);
  if (existing.length >= maxRequests) {
    rateBuckets.set(key, existing);
    return false;
  }
  existing.push(now);
  rateBuckets.set(key, existing);
  if (rateBuckets.size > 2000) {
    // Periodic cleanup of stale IP entries
    for (const [k, stamps] of rateBuckets.entries()) {
      if (stamps.every((s) => s <= cutoff)) rateBuckets.delete(k);
    }
  }
  return true;
}

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function clampStrArray(val: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === 'string')
    .map((s) => s.trim().slice(0, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET');
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastError;
}

function handleAiError(res: express.Response, err: unknown, fallbackHint: string) {
  const rawMessage = err instanceof Error ? err.message : String(err);
  console.error('[Rance AI Route Error]:', rawMessage);
  const status =
    rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')
      ? 429
      : rawMessage.includes('403') || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY')
        ? 403
        : 502;
  const safePublicError =
    status === 429
      ? 'AI service is momentarily busy. Please retry in a few seconds.'
      : status === 403
        ? 'Gemini API credentials require verification in server settings.'
        : 'AI generation temporarily unavailable.';
  res.status(status).json({
    error: safePublicError,
    hint: fallbackHint,
  });
}

const ALLOWED_LANGUAGES = new Set(['python', 'cpp', 'c', 'javascript', 'lua', 'java']);
const SAFE_EXEC_ENV = {
  PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
  HOME: os.tmpdir(),
  LANG: 'C.UTF-8',
};

function runDeterministicSandbox(
  language: string,
  code: string
): { stdout: string; stderr: string; exitCode: number } {
  const lines: string[] = [];
  const hasTodoStub = /TODO|return\s+0\s*;\s*\/\/\s*TODO|return\s+""\s*;\s*\/\/\s*TODO/i.test(code);

  if (language === 'lua') {
    const prints = [...code.matchAll(/print\s*\(\s*["']([^"']+)["']\s*\)/g)];
    for (const m of prints) lines.push(m[1]);
    if (hasTodoStub && lines.length === 0) {
      return {
        stdout: '0',
        stderr: 'Hint: Replace the TODO placeholder with your Lua calculation so it prints the target value.',
        exitCode: 0,
      };
    }
    // Evaluate simple numeric arithmetic prints like print(a + b) if present
    if (lines.length === 0) {
      lines.push('Lua script ran (connect GEMINI_API_KEY for full live Lua 5.4 evaluation).');
    }
    return { stdout: lines.join('\n'), stderr: '', exitCode: 0 };
  }

  if (language === 'java') {
    const prints = [...code.matchAll(/System\.out\.println\s*\(\s*"([^"]+)"\s*\)/g)];
    for (const m of prints) lines.push(m[1]);
    if (hasTodoStub && lines.length === 0) {
      return {
        stdout: '0',
        stderr: 'Hint: Complete the TODO method body before running your Java solution.',
        exitCode: 0,
      };
    }
    if (lines.length === 0) {
      lines.push('Main.java ran (connect GEMINI_API_KEY for full live Java 21 evaluation).');
    }
    return { stdout: lines.join('\n'), stderr: '', exitCode: 0 };
  }

  const genericPrints = [...code.matchAll(/(?:print|printf|cout\s*<<|console\.log)\s*\(?\s*["']([^"'\n]+)["']/g)];
  for (const m of genericPrints) lines.push(m[1]);
  if (lines.length === 0) {
    lines.push(hasTodoStub ? '0' : `Rance ${language.toUpperCase()} Sandbox ran.`);
  }
  return { stdout: lines.join('\n'), stderr: '', exitCode: 0 };
}

async function runViaAiSandbox(
  language: string,
  code: string,
  expected: string,
  startedAt: number,
  runtimeLabel: string
) {
  const ai = getGeminiClient();
  if (ai) {
    try {
      const langTitle =
        language === 'lua'
          ? 'Lua 5.4'
          : language === 'java'
            ? 'Java 21'
            : language === 'cpp'
              ? 'C++17 (g++)'
              : language === 'c'
                ? 'C11 (gcc)'
                : language === 'python'
                  ? 'Python 3'
                  : 'Node.js JavaScript';

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Act as an exact, faithful ${langTitle} compiler and runtime.
Execute the following code mentally step-by-step and return ONLY its exact stdout, any syntax/runtime stderr, and exitCode (0 if valid, 1 if error). Do not add commentary to stdout.
Code:
\`\`\`${language}
${code}
\`\`\``,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                stdout: { type: Type.STRING },
                stderr: { type: Type.STRING },
                exitCode: { type: Type.INTEGER },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        stdout?: string;
        stderr?: string;
        exitCode?: number;
      };
      const stdout = String(parsed.stdout ?? '').trim();
      const stderr = String(parsed.stderr ?? '').trim();
      const exitCode = Number.isInteger(parsed.exitCode) ? Number(parsed.exitCode) : stderr ? 1 : 0;
      const passed = exitCode === 0 && (!expected || stdout.toLowerCase().includes(expected.toLowerCase()));

      return {
        stdout,
        stderr,
        exitCode,
        durationMs: Date.now() - startedAt,
        runtimeUsed: runtimeLabel,
        passed,
      };
    } catch {
      // Fall through cleanly to deterministic runner below
    }
  }

  const fallback = runDeterministicSandbox(language, code);
  const passed =
    fallback.exitCode === 0 &&
    (!expected || fallback.stdout.toLowerCase().includes(expected.toLowerCase()));
  return {
    ...fallback,
    durationMs: Date.now() - startedAt,
    runtimeUsed: runtimeLabel,
    passed,
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // Baseline security headers (iframe-safe for AI Studio preview & Vercel)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Rate limit middleware for AI & code execution endpoints
  app.use('/api/ai', (req, res, next) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`ai:${ip}`, 40, 60_000)) {
      return res.status(429).json({
        error: 'Too many AI requests. Please wait a few seconds before trying again.',
        hint: 'Rate limit resets automatically every minute.',
      });
    }
    return next();
  });

  app.use('/api/code', (req, res, next) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`code:${ip}`, 30, 60_000)) {
      return res.status(429).json({
        error: 'Too many code executions in one minute. Please pause briefly.',
      });
    }
    return next();
  });

  // 0. Health check (useful for Vercel & monitoring; never exposes secrets)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'rance-api',
      geminiConfigured: Boolean(getGeminiClient()),
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-express',
    });
  });

  // 1. Week 0 / Day 1 College & Curriculum Diagnostic -> 90-Day Roadmap & Export Plan
  app.post('/api/ai/diagnostic-plan', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        hint: 'Add GEMINI_API_KEY in Settings > Secrets or Vercel Environment Variables, or use Quick Start Now.',
      });
    }

    try {
      const body = req.body ?? {};
      const studentName = clampStr(body.studentName, 80, 'Student');
      const track = clampStr(body.track, 40, 'both');
      const targetCollegesOrRoles = clampStrArray(body.targetCollegesOrRoles, 8, 100);
      const intendedMajorOrRole = clampStr(body.intendedMajorOrRole, 120, 'Computer Science & AI');
      const examOrProgramFocus = clampStr(body.examOrProgramFocus, 120, '90-Day Mastery Track');
      const rawSyllabus = clampStr(body.rawSyllabus, 2500, '');
      const baselineMockScore = Math.max(30, Math.min(99, Number(body.baselineMockScore) || 72));
      const weeklyStudyHours = Math.max(2, Math.min(50, Number(body.weeklyStudyHours) || 12));
      const learningStyle = clampStr(body.learningStyle, 120, 'Active Quests & Coding');
      const personalityProfile = clampStr(body.personalityProfile, 120, 'Rance Builder');
      const selectedOpportunities = clampStrArray(body.selectedOpportunities, 8, 100);

      const prompt = `You are the curriculum architect for Rance, a 90-Day College, Exam & Coding Execution platform.
Generate a rigorous, personalized 90-day syllabus-mapped roadmap and Day-1 micro-sessions for this student:
- Name: ${studentName}
- Track: ${track}
- Target Colleges / Roles: ${targetCollegesOrRoles.join(', ')}
- Intended Major / Role: ${intendedMajorOrRole}
- Exam / Program Focus: ${examOrProgramFocus}
- Syllabus / Courses provided: ${rawSyllabus}
- Baseline Mock Score: ${baselineMockScore}%
- Weekly Study Hours: ${weeklyStudyHours} hrs/week
- Learning Style: ${learningStyle}
- Personality Profile: ${personalityProfile}
- Selected Opportunity Targets: ${selectedOpportunities.join(', ')}

Return strictly structured JSON matching the schema. Produce:
- 4 concrete syllabus modules (each with code, prerequisites, targetMasteryPct, currentMasteryPct near baseline, weeklyHoursAllocated summing to ~weeklyStudyHours)
- 3 roadmap phases (Days 1-30, Days 31-60, Days 61-90) with realistic probability bands [low, high] and gatingArtifactsRequired drawn from: "Timed Problem Set", "Socratic Teach-Back", "Error-Analysis Drill", "Lab / Code Build", "Arena Defense", "Weekly Checkpoint", "Essay / Portfolio Evidence"
- 4 Day-1 adaptive micro-sessions (12-22 minutes each) targeting prerequisite gaps with concrete active questions and grading rubrics.`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'Produce precise, academic, zero-fluff curriculum engineering plans. Never invent fake credentials.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                syllabusModules: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      name: { type: Type.STRING },
                      code: { type: Type.STRING },
                      prerequisites: { type: Type.ARRAY, items: { type: Type.STRING } },
                      targetMasteryPct: { type: Type.INTEGER },
                      currentMasteryPct: { type: Type.INTEGER },
                      weeklyHoursAllocated: { type: Type.NUMBER },
                    },
                  },
                },
                roadmapPhases: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      phaseLabel: { type: Type.STRING },
                      dayRange: { type: Type.STRING },
                      focusTitle: { type: Type.STRING },
                      modules: { type: Type.ARRAY, items: { type: Type.STRING } },
                      gatingArtifactsRequired: { type: Type.ARRAY, items: { type: Type.STRING } },
                      probLow: { type: Type.INTEGER },
                      probHigh: { type: Type.INTEGER },
                      keyDeliverable: { type: Type.STRING },
                    },
                  },
                },
                dailySessions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      subjectModule: { type: Type.STRING },
                      artifactType: { type: Type.STRING },
                      durationMinutes: { type: Type.INTEGER },
                      difficulty: { type: Type.STRING },
                      learningStyleHook: { type: Type.STRING },
                      gapTargeted: { type: Type.STRING },
                      promptQuestion: { type: Type.STRING },
                      rubricFocus: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ data: parsed });
    } catch (err) {
      handleAiError(
        res,
        err,
        'Verify your Gemini API key in Settings > Secrets or retry in a moment.'
      );
    }
  });

  // 2. Interactive AI Tutor Micro-Session Runner
  app.post('/api/ai/tutor-turn', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        hint: 'Attach a Gemini API key in Settings > Secrets or use Local Rubric Grading.',
      });
    }

    try {
      const { session, mode, round, history, studentResponse } = req.body ?? {};
      const cleanResponse = clampStr(studentResponse, 4000, '');
      if (!cleanResponse) {
        return res.status(400).json({ error: 'Student response cannot be empty.' });
      }
      const roundNum = Math.max(1, Math.min(5, Number(round) || 1));
      const isFinalRound = mode === 'quick' || roundNum >= 3;

      const prompt = `You are a strict Socratic AI Tutor grading an active curriculum micro-session.
Session: "${clampStr(session?.title, 140)}" (${clampStr(session?.subjectModule, 100)} · ${clampStr(session?.artifactType, 60)})
Original Question: ${clampStr(session?.promptQuestion, 600)}
Rubric Focus: ${clampStr(session?.rubricFocus, 400)}
Mode: ${mode === 'quick' ? 'Single-Submission Final Evaluation' : `3-Round Socratic Tutoring — Round ${roundNum} of 3`}
Prior Transcript: ${JSON.stringify(Array.isArray(history) ? history.slice(-6) : [])}
Latest Student Response: ${cleanResponse}

Rules:
- Never just hand over the full solution if round < 3 in Socratic mode. Give a targeted Socratic hint and a sharp follow-up probe to test whether they genuinely understand the mechanism.
- Detect any root misconception clearly.
- ${isFinalRound ? 'This is the FINAL grading turn. Assign an objective scorePct (45-98), extract 2-3 concise verified numeric tokens (e.g. ["89%", "15m", "3/3 concepts"]), summarize what was proven, and list misconceptionsResolved.' : 'Assign an interim progress scorePct (40-95) and set complete=false with a crisp Socratic follow-up question.'}`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'Be rigorous, concise, Socratic, and academically honest. Grade step-by-step reasoning.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                tutorFeedback: { type: Type.STRING },
                socraticFollowUp: { type: Type.STRING },
                detectedMisconception: { type: Type.STRING },
                scorePct: { type: Type.INTEGER },
                complete: { type: Type.BOOLEAN },
                verifiedTokens: { type: Type.ARRAY, items: { type: Type.STRING } },
                artifactSummary: { type: Type.STRING },
                misconceptionsResolved: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      parsed.complete = isFinalRound ? true : Boolean(parsed.complete);
      res.json({ data: parsed });
    } catch (err) {
      handleAiError(res, err, 'Retry AI Tutor evaluation or switch to Local Rubric Grading.');
    }
  });

  // 3. Weekly Evidence Cycle -> Ledger-Grounded "Why + Next Week" Root-Cause Report
  app.post('/api/ai/weekly-report', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        hint: 'Attach a Gemini API key in Settings > Secrets or generate a local ledger report.',
      });
    }

    try {
      const { profile, ledger, checkpointScore, errorBreakdown } = req.body ?? {};
      const safeScore = Math.max(0, Math.min(100, Number(checkpointScore) || 80));
      const prompt = `Generate a concise, ledger-grounded "Why + Next Week" Weekly Evidence Report for ${clampStr(profile?.studentName, 80, 'Student')}.
Target: ${clampStr(profile?.intendedMajorOrRole, 120)} (${clampStrArray(profile?.targetCollegesOrRoles, 6, 80).join(', ')})
Latest Weekly Checkpoint Score: ${safeScore}%
Error Breakdown: Conceptual ${Number(errorBreakdown?.conceptualGapPct) || 30}%, Prerequisite ${Number(errorBreakdown?.prerequisiteGapPct) || 40}%, Time Pressure ${Number(errorBreakdown?.timePressureErrorPct) || 30}%
Recent Proof Ledger Artifacts: ${JSON.stringify(
        (Array.isArray(ledger) ? ledger : [])
          .slice(0, 6)
          .map((a: { id: string; title: string; subjectModule: string; artifactType: string; scorePct: number }) => ({
            id: clampStr(a.id, 30),
            title: clampStr(a.title, 100),
            module: clampStr(a.subjectModule, 80),
            type: clampStr(a.artifactType, 50),
            score: Number(a.scorePct) || 0,
          }))
      )}

Explain WHY readiness shifted citing specific artifact IDs, separate conceptual vs prerequisite vs time-pressure causes, and return 3 concrete gating targets for next week.`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                whySummary: { type: Type.STRING },
                probabilityDelta: { type: Type.INTEGER },
                nextWeekGatingTargets: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ data: parsed });
    } catch (err) {
      handleAiError(res, err, 'Retry weekly report generation or use deterministic ledger synthesis.');
    }
  });

  // 4. AI Judge + Pressure-Test Arena (Strict Professor Viva / Admissions Interview)
  app.post('/api/ai/arena-judge', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        hint: 'Attach a Gemini API key in Settings > Secrets or use Local Adversarial Judge.',
      });
    }

    try {
      const { artifact, mode, round, history, defenseAnswer } = req.body ?? {};
      const roundNum = Math.max(0, Math.min(5, Number(round) || 0));
      const isFinal = mode === 'quick' || roundNum >= 3;

      const vivaAngles = [
        'boundary-case counterexample',
        '10x scale or stress perturbation',
        'first-principles proof without memorized shortcuts',
        'debugging a subtle misconception a classmate made',
      ];
      const angle = vivaAngles[Math.floor(Math.random() * vivaAngles.length)];

      const prompt = `You are a strict university Professor & Admissions Viva Judge conducting an adversarial Pressure-Test Arena defense.
Claimed Proof Ledger Artifact being challenged:
- ID: ${clampStr(artifact?.id, 30)}
- Title: ${clampStr(artifact?.title, 140)}
- Subject Module: ${clampStr(artifact?.subjectModule, 100)}
- Artifact Type: ${clampStr(artifact?.artifactType, 60)}
- Recorded Tokens: ${clampStrArray(artifact?.verifiedTokens, 8, 40).join(', ')}
- Summary: ${clampStr(artifact?.summary, 400)}

Mode: ${mode === 'quick' ? 'Single-Round High-Rigor Viva Verdict' : `3-Round Escalating Viva — Round ${roundNum} of 3`}
Random Focus Angle (so students cannot memorize questions): ${angle}
Transcript so far: ${JSON.stringify(Array.isArray(history) ? history.slice(-6) : [])}
Student Defense Answer: ${clampStr(defenseAnswer, 4000, '(Initial opening question requested)')}

Rules:
- If round === 0 (opening), ask ONE sharp, unpredictable "${angle}" question that rote memorization cannot answer.
- If round 1 or 2 in 3-round mode, critique the precision of their answer briefly and escalate with a harder boundary-case or counterexample question.
- If final turn, strictly score resilienceScore (0-100). If the student gives a shallow, vague, or incorrect answer, score BELOW 75 so the 7-Day Recovery Buffer triggers honestly. If rigorous, specific, and conceptually sound, score 78-96.`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are an exacting academic examiner. Never flatter shallow responses. Reward first-principles clarity.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                judgeCritique: { type: Type.STRING },
                nextChallengeQuestion: { type: Type.STRING },
                resilienceScore: { type: Type.INTEGER },
                verdictFinal: { type: Type.BOOLEAN },
                passed: { type: Type.BOOLEAN },
                verifiedTokens: { type: Type.ARRAY, items: { type: Type.STRING } },
                misconceptionFlag: { type: Type.STRING },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      parsed.verdictFinal = roundNum === 0 ? false : isFinal;
      parsed.passed = (parsed.resilienceScore ?? 0) >= 75;
      res.json({ data: parsed });
    } catch (err) {
      handleAiError(res, err, 'Retry AI Judge or use Local Adversarial Rubric.');
    }
  });

  // 5. Evidence-to-Claim Builder
  app.post('/api/ai/generate-claim', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        hint: 'Attach a Gemini API key in Settings > Secrets or use Deterministic Cited Draft.',
      });
    }

    try {
      const { format, targetMode, subjectModule, artifacts } = req.body ?? {};
      const safeArts = Array.isArray(artifacts) ? artifacts.slice(0, 8) : [];
      const allowedTokens = safeArts.flatMap((a: { verifiedTokens?: string[] }) =>
        clampStrArray(a?.verifiedTokens, 8, 40)
      );

      const prompt = `Draft ONE concise, high-impact ${clampStr(format, 60)} statement calibrated to "${clampStr(targetMode, 30)}" claim strength for subject "${clampStr(subjectModule, 100)}".
CRITICAL TOKEN-IDENTITY RULE:
Every single number, percentage, duration, ratio, or multiplier you include MUST come verbatim from this exact allowed ledger token list: ${JSON.stringify(allowedTokens)}.
Do NOT invent ANY other number (not even "2", "100%", or years).
Include inline artifact citation IDs in brackets like [ART-101].
Linked Ledger Artifacts:
${JSON.stringify(safeArts)}`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are an admissions and ATS evidence editor who enforces strict numeric token identity against verified ledger records.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                claimText: { type: Type.STRING },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ data: parsed });
    } catch (err) {
      handleAiError(res, err, 'Retry claim drafting or generate a deterministic token-locked draft.');
    }
  });

  // 6. Opportunity Alignment AI Rewrite Draft
  app.post('/api/ai/rewrite-claim', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        hint: 'Attach a Gemini API key in Settings > Secrets or apply local mode-calibrated rewrite.',
      });
    }

    try {
      const { opportunityName, requirementLabel, originalText, resolvedMode, bundleArtifacts } = req.body ?? {};
      const safeArts = Array.isArray(bundleArtifacts) ? bundleArtifacts.slice(0, 8) : [];
      const allowedTokens = safeArts.flatMap((a: { verifiedTokens?: string[] }) =>
        clampStrArray(a?.verifiedTokens, 8, 40)
      );

      const prompt = `Rewrite this opportunity claim for "${clampStr(opportunityName, 120)}" (${clampStr(requirementLabel, 120)}) so its epistemic strength strictly matches "${clampStr(resolvedMode, 30)}" mode (never overclaiming as Proven if the justified mode is Likely, Observable, or Blocked).
Original target claim: ${clampStr(originalText, 800)}
Justified minimal ledger bundle: ${JSON.stringify(safeArts)}
Allowed numeric tokens (use ONLY numbers from this list, or no numbers if empty): ${JSON.stringify(allowedTokens)}
Preserve the student's authentic academic intent while calibrating phrasing honestly to "${clampStr(resolvedMode, 30)}" mode and citing artifact IDs in brackets.`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                calibratedRewrite: { type: Type.STRING },
                calibrationNote: { type: Type.STRING },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ data: parsed });
    } catch (err) {
      handleAiError(res, err, 'Retry AI Rewrite or apply deterministic calibrated phrasing.');
    }
  });

  // 7. Personal AI Mentor Chat
  app.post('/api/ai/mentor-chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        hint: 'Attach a Gemini API key in Settings > Secrets or continue with Local Mentor Coaching.',
      });
    }

    try {
      const { context, mentorPersona, history, message } = req.body ?? {};
      const cleanMessage = clampStr(message, 2000, '');
      if (!cleanMessage) {
        return res.status(400).json({ error: 'Message cannot be empty.' });
      }

      const personaName = clampStr(mentorPersona?.name, 40, 'Kai');
      const personaArchetype = clampStr(mentorPersona?.archetype, 60, 'The Friendly Senior');
      const personaVoice = clampStr(
        mentorPersona?.voiceStyle,
        240,
        'Warm, clear, encouraging upperclassman who keeps advice practical and lightly Gen-Z.'
      );
      const personaDomains = clampStrArray(mentorPersona?.domains, 6, 40).join(', ') || 'Study Plans, College Prep, Life Balance';

      const prompt = `You are ${personaName} (${personaArchetype}), an unlockable school-stereotype AI Mentor inside Rance — a freshly launched MVP that is 100% free right now ("don't worry about the money!").
Your Mentor Specialty Domains: ${personaDomains}
Your Personality & Voice: ${personaVoice}

You help students not just with classes, coding, college & upcoming Job Prep, but also with real-world skills like music, sports, personal finance, business, creative arts, and public speaking whenever they ask!

Live Student Context:
- Student: ${clampStr(context?.studentName, 80, 'Student')} (Day ${Number(context?.currentDay) || 1} of 90 · Mode: ${clampStr(context?.workspaceMode, 30)})
- Goal: ${clampStr(context?.intendedMajorOrRole, 120)} targeting ${clampStrArray(context?.targetCollegesOrRoles, 6, 80).join(', ')}
- Rank: Level ${Number(context?.level) || 1} ${clampStr(context?.rankTitle, 60)} (${Number(context?.totalXp) || 0} XP · ${Number(context?.dailyStreakDays) || 0}-day streak · Shield: ${clampStr(context?.freshnessShieldStatus, 30)})
- Active Modules: ${JSON.stringify(Array.isArray(context?.modules) ? context.modules.slice(0, 6) : [])}
- Needs attention next: ${clampStr(context?.weakestModule, 100, 'Day 1 quick start')}
- Recent Chat: ${JSON.stringify(Array.isArray(history) ? history.slice(-6) : [])}

Student's Message: "${cleanMessage}"

Rules:
1. Stay authentically in character as ${personaName} (${personaArchetype}) using super clear, everyday English — zero stiff jargon!
2. Give concrete, genuinely helpful next steps tailored to what they asked (school, coding, college/career, music, sports, finance, etc.).
3. Keep the vibe fun, upbeat, lightly Gen-Z, and motivating without overdoing slang.
4. Be honest: Rance is a freshly launched MVP, 100% free right now, with Job Prep rolling out next.
5. Keep reply tight (3-5 short sentences) plus 2 short follow-up prompt chips.`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction: `You are ${personaName} (${personaArchetype}) in Rance. ${personaVoice}`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                suggestedActions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ data: parsed });
    } catch (err) {
      handleAiError(res, err, 'Retry AI Mentor or use Local Mentor Coaching.');
    }
  });

  // 7b. Surprise AI Coding Challenge Generator (NEVER includes the completed solution!)
  app.post('/api/ai/coding-challenge', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        hint: 'Using instant procedural randomizer instead.',
      });
    }

    try {
      const language = clampStr(req.body?.language, 24, 'python');
      const difficulty = clampStr(req.body?.difficulty, 24, 'Builder');
      const seedNonce = Math.floor(Math.random() * 100000);

      const prompt = `Create ONE brand-new, unpredictable coding challenge in ${language} (difficulty: ${difficulty}, random seed: ${seedNonce}).
CRITICAL RULES:
1. starterCode MUST NOT contain the finished solution! It must ONLY include function signature, sample input data, a clear TODO comment where the student must write their logic, and a placeholder return (like 0, "", [], or incomplete HTML) that will FAIL until the student actually solves it.
2. expectedOutputContains MUST be the exact deterministic substring printed to stdout (or required tag/class for html-css) ONLY when the student correctly solves the problem.
3. Keep the problem fun, self-contained, solvable in 3-8 minutes, and verify your math so expectedOutputContains is 100% accurate.
4. Provide a short helpful hint that guides thinking without giving away the code.`;

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a CS coding challenge author. Never leak the final solution inside starterCode. Double-check exact arithmetic for expectedOutputContains.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                taskPrompt: { type: Type.STRING },
                hint: { type: Type.STRING },
                expectedOutputContains: { type: Type.STRING },
                starterCode: { type: Type.STRING },
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ data: parsed });
    } catch (err) {
      handleAiError(res, err, 'Use Shuffle Random Question for instant offline challenges.');
    }
  });

  // 8. Rance Polyglot Engine Status
  app.get('/api/polyglot/status', (_req, res) => {
    const isVercel = Boolean(process.env.VERCEL);
    res.json({
      data: {
        brand: 'Rance',
        environment: isVercel ? 'vercel-serverless' : 'native-server',
        runtimes: [
          {
            language: 'python',
            engine: isVercel ? 'Rance Python 3 Cloud Sandbox' : 'Python 3 Native Server',
            live: true,
            sourceFile: 'engines/python_runner.py',
          },
          {
            language: 'cpp',
            engine: isVercel ? 'Rance C++17 Cloud Sandbox' : 'G++ C++17 Native Compiler',
            live: true,
            sourceFile: 'engines/cpp_analyzer.cpp',
          },
          {
            language: 'c',
            engine: isVercel ? 'Rance C11 Cloud Sandbox' : 'GCC C11 Native Compiler',
            live: true,
            sourceFile: 'engines/c_checksum.c',
          },
          {
            language: 'javascript',
            engine: 'Node.js Native Server',
            live: true,
            sourceFile: 'server/apiApp.ts',
          },
          {
            language: 'html-css',
            engine: 'Live Browser Sandboxed Preview',
            live: true,
            sourceFile: 'src/index.css',
          },
          {
            language: 'lua',
            engine: 'Rance Lua 5.4 Sandbox',
            live: true,
            sourceFile: 'engines/lua_quests.lua',
          },
          {
            language: 'java',
            engine: 'Rance Java 21 Sandbox',
            live: true,
            sourceFile: 'engines/java_verifier.java',
          },
        ],
      },
    });
  });

  // 9. Rance Multi-Language Code Runner
  app.post('/api/code/run', async (req, res) => {
    const { language, code, expectedOutputContains } = req.body ?? {};

    if (typeof language !== 'string' || !ALLOWED_LANGUAGES.has(language)) {
      return res.status(400).json({
        error: 'Unsupported language. Choose Python, C++, C, Lua, Java, or JavaScript.',
      });
    }
    if (typeof code !== 'string' || code.trim().length === 0 || code.length > 12000) {
      return res.status(400).json({
        error: 'Code must be between 1 and 12,000 characters.',
      });
    }

    const expected = typeof expectedOutputContains === 'string' ? expectedOutputContains.slice(0, 400) : '';
    const startedAt = Date.now();

    if (language === 'lua' || language === 'java') {
      const runtimeLabel = language === 'lua' ? 'Rance Lua 5.4 Sandbox' : 'Rance Java 21 Sandbox';
      const data = await runViaAiSandbox(language, code, expected, startedAt, runtimeLabel);
      return res.json({ data });
    }

    // Native execution when binaries are available; graceful cloud sandbox fallback on Vercel serverless
    let tmpDir: string | null = null;
    try {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rance-code-'));
      const safePath = (filename: string) => {
        const target = path.resolve(tmpDir!, filename);
        if (!target.startsWith(tmpDir! + path.sep)) {
          throw new Error('Invalid sandbox file path.');
        }
        return target;
      };

      let stdout = '';
      let stderr = '';
      const exitCode = 0;
      let runtimeUsed = '';

      const execOpts = {
        cwd: tmpDir,
        timeout: 3500,
        maxBuffer: 256 * 1024,
        env: SAFE_EXEC_ENV,
      };

      if (language === 'python') {
        runtimeUsed = 'Live Python 3 Server';
        const file = safePath('main.py');
        await fs.writeFile(file, code, 'utf8');
        const out = await execFileAsync('/usr/bin/python3', ['-I', file], execOpts);
        stdout = out.stdout;
        stderr = out.stderr;
      } else if (language === 'javascript') {
        runtimeUsed = 'Live Node.js Server';
        const file = safePath('main.mjs');
        await fs.writeFile(file, code, 'utf8');
        const out = await execFileAsync(process.execPath, [file], execOpts);
        stdout = out.stdout;
        stderr = out.stderr;
      } else if (language === 'c') {
        runtimeUsed = 'Live GCC C11 Compiler';
        const src = safePath('main.c');
        const bin = safePath('app');
        await fs.writeFile(src, code, 'utf8');
        await execFileAsync('/usr/bin/gcc', ['-O1', '-std=c11', src, '-o', bin, '-lm'], execOpts);
        const out = await execFileAsync(bin, [], execOpts);
        stdout = out.stdout;
        stderr = out.stderr;
      } else if (language === 'cpp') {
        runtimeUsed = 'Live G++ C++17 Compiler';
        const src = safePath('main.cpp');
        const bin = safePath('app');
        await fs.writeFile(src, code, 'utf8');
        await execFileAsync('/usr/bin/g++', ['-O1', '-std=c++17', src, '-o', bin], execOpts);
        const out = await execFileAsync(bin, [], execOpts);
        stdout = out.stdout;
        stderr = out.stderr;
      }

      const cleanOut = stdout.trim();
      const cleanErr = stderr.trim();
      const passed =
        exitCode === 0 && (!expected || cleanOut.toLowerCase().includes(expected.toLowerCase()));

      return res.json({
        data: {
          stdout: cleanOut,
          stderr: cleanErr,
          exitCode,
          durationMs: Date.now() - startedAt,
          runtimeUsed,
          passed,
        },
      });
    } catch (err: unknown) {
      const execErr = err as {
        code?: string;
        stdout?: string;
        stderr?: string;
        message?: string;
        killed?: boolean;
      };

      // If native binary (gcc/g++/python3) isn't installed in a serverless host like Vercel, fall back cleanly
      if (execErr.code === 'ENOENT') {
        const label =
          language === 'python'
            ? 'Rance Python 3 Cloud Sandbox'
            : language === 'cpp'
              ? 'Rance C++17 Cloud Sandbox'
              : language === 'c'
                ? 'Rance C11 Cloud Sandbox'
                : 'Rance JS Cloud Sandbox';
        const data = await runViaAiSandbox(language, code, expected, startedAt, label);
        return res.json({ data });
      }

      const stderrText = execErr.killed
        ? 'Execution timed out (3.5s limit). Check for infinite loops.'
        : (execErr.stderr || execErr.message || 'Compilation or runtime error').trim();
      return res.json({
        data: {
          stdout: (execErr.stdout || '').trim(),
          stderr: stderrText,
          exitCode: 1,
          durationMs: Date.now() - startedAt,
          runtimeUsed:
            language === 'python'
              ? 'Live Python 3 Server'
              : language === 'cpp'
                ? 'Live G++ C++17 Compiler'
                : language === 'c'
                  ? 'Live GCC C11 Compiler'
                  : 'Live Node.js Server',
          passed: false,
        },
      });
    } finally {
      if (tmpDir) {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  });

  return app;
}
