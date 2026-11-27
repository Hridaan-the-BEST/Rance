import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppState, LedgerArtifact } from '../types';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGooglePrivate(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutPrivate(): Promise<void> {
  await signOut(auth);
}

export interface CloudCodeRunInput {
  challengeId: string;
  language: 'python' | 'cpp' | 'c' | 'lua' | 'java' | 'javascript' | 'html-css';
  title: string;
  passed: boolean;
  durationMs: number;
  runtimeUsed: string;
  xpAwarded: number;
}

export interface CloudUserWorkspaceSnapshot {
  displayName: string;
  workspaceMode: 'student-real' | 'demo-sandbox';
  track: 'admissions' | 'curriculum' | 'both' | 'career';
  intendedMajorOrRole: string;
  examOrProgramFocus: string;
  currentDay: number;
  totalDays: number;
  weeklyStudyHours: number;
  baselineMockScore: number;
  currentCompositeScore: number;
  learningStyle: string;
  personalityProfile: string;
  targetCollegesOrRoles: string[];
  hasCompletedLaunchpad: boolean;
  artifacts: LedgerArtifact[];
  codeRunsCount: number;
}

function clampString(val: string | null | undefined, max: number, fallback: string): string {
  const clean = (val ?? '').trim();
  if (!clean) return fallback.slice(0, max);
  return clean.slice(0, max);
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || `item_${Date.now()}`;
}

export async function syncUserProfileToCloud(user: User, state: AppState): Promise<void> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  const profileFields = {
    displayName: clampString(state.profile.studentName || user.displayName, 80, 'Rance Student'),
    email: clampString(user.email, 160, 'student@rance.app'),
    workspaceMode: state.workspaceMode,
    track: state.profile.track,
    intendedMajorOrRole: clampString(state.profile.intendedMajorOrRole, 120, 'Computer Science & AI'),
    examOrProgramFocus: clampString(state.profile.examOrProgramFocus, 160, '90-Day Mastery Plan'),
    currentDay: Math.max(1, Math.min(365, Math.round(state.profile.currentDay))),
    totalDays: Math.max(1, Math.min(365, Math.round(state.profile.totalDays))),
    weeklyStudyHours: Math.max(1, Math.min(80, Number(state.profile.weeklyStudyHours) || 10)),
    baselineMockScore: Math.max(0, Math.min(100, Math.round(state.profile.baselineMockScore))),
    currentCompositeScore: Math.max(0, Math.min(100, Math.round(state.profile.currentCompositeScore))),
    learningStyle: clampString(state.profile.learningStyle, 120, 'Active Practice'),
    personalityProfile: clampString(state.profile.personalityProfile, 120, 'Builder'),
    targetCollegesOrRoles: (state.profile.targetCollegesOrRoles || []).slice(0, 10).map((s) => s.slice(0, 80)),
    hasCompletedLaunchpad: Boolean(state.hasCompletedLaunchpad),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        ...profileFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, profileFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveArtifactToCloud(user: User, artifact: LedgerArtifact): Promise<void> {
  const safeId = sanitizeDocId(artifact.id);
  const path = `users/${user.uid}/artifacts/${safeId}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'artifacts', safeId), {
      ownerId: user.uid,
      artifactId: safeId,
      title: clampString(artifact.title, 160, 'Verified Practice'),
      subjectModule: clampString(artifact.subjectModule, 120, 'Core Study'),
      artifactType: artifact.artifactType,
      loggedDay: Math.max(1, Math.min(365, Math.round(artifact.loggedDay))),
      scorePct: Math.max(0, Math.min(100, Math.round(artifact.scorePct))),
      durationMinutes: Math.max(1, Math.min(360, Math.round(artifact.durationMinutes))),
      halfLifeDays: Math.max(1, Math.min(90, Math.round(artifact.halfLifeDays))),
      verifiedTokens: (artifact.verifiedTokens || []).slice(0, 12).map((t) => String(t).slice(0, 32)),
      summary: clampString(artifact.summary, 1000, 'Completed verified Rance activity.'),
      difficultyTier: artifact.difficultyTier,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCodeRunToCloud(user: User, run: CloudCodeRunInput): Promise<void> {
  const runId = sanitizeDocId(`run_${run.language}_${Date.now()}`);
  const path = `users/${user.uid}/codeRuns/${runId}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'codeRuns', runId), {
      ownerId: user.uid,
      challengeId: clampString(run.challengeId, 64, 'custom'),
      language: run.language,
      title: clampString(run.title, 140, 'Coding Lab Run'),
      passed: Boolean(run.passed),
      durationMs: Math.max(0, Math.min(30000, Math.round(run.durationMs))),
      runtimeUsed: clampString(run.runtimeUsed, 80, 'Rance Runtime'),
      xpAwarded: Math.max(0, Math.min(500, Math.round(run.xpAwarded))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadUserCloudData(user: User): Promise<CloudUserWorkspaceSnapshot | null> {
  const userPath = `users/${user.uid}`;
  try {
    const profileSnap = await getDoc(doc(db, 'users', user.uid));
    if (!profileSnap.exists()) {
      return null;
    }
    const p = profileSnap.data();

    const artifactsQ = query(
      collection(db, 'users', user.uid, 'artifacts'),
      where('ownerId', '==', user.uid)
    );
    const artifactsSnap = await getDocs(artifactsQ);
    const artifacts: LedgerArtifact[] = artifactsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.artifactId || d.id),
        title: String(data.title || 'Saved Proof'),
        subjectModule: String(data.subjectModule || 'Core Study'),
        artifactType: data.artifactType,
        loggedDay: Number(data.loggedDay || 1),
        createdAtLabel: `Day ${Number(data.loggedDay || 1)} · Cloud Saved`,
        scorePct: Number(data.scorePct || 80),
        durationMinutes: Number(data.durationMinutes || 15),
        halfLifeDays: Number(data.halfLifeDays || 18),
        verifiedTokens: Array.isArray(data.verifiedTokens) ? data.verifiedTokens.map(String) : [],
        summary: String(data.summary || ''),
        difficultyTier: data.difficultyTier || 'Standard',
        misconceptionsResolved: [],
      };
    });

    const runsQ = query(
      collection(db, 'users', user.uid, 'codeRuns'),
      where('ownerId', '==', user.uid)
    );
    const runsSnap = await getDocs(runsQ);

    return {
      displayName: String(p.displayName || user.displayName || 'Rance Student'),
      workspaceMode: p.workspaceMode === 'demo-sandbox' ? 'demo-sandbox' : 'student-real',
      track: p.track || 'admissions',
      intendedMajorOrRole: String(p.intendedMajorOrRole || 'Computer Science & AI'),
      examOrProgramFocus: String(p.examOrProgramFocus || '90-Day Mastery Plan'),
      currentDay: Number(p.currentDay || 1),
      totalDays: Number(p.totalDays || 90),
      weeklyStudyHours: Number(p.weeklyStudyHours || 12),
      baselineMockScore: Number(p.baselineMockScore || 70),
      currentCompositeScore: Number(p.currentCompositeScore || 70),
      learningStyle: String(p.learningStyle || 'Active Practice'),
      personalityProfile: String(p.personalityProfile || 'Builder'),
      targetCollegesOrRoles: Array.isArray(p.targetCollegesOrRoles)
        ? p.targetCollegesOrRoles.map(String)
        : [],
      hasCompletedLaunchpad: Boolean(p.hasCompletedLaunchpad),
      artifacts,
      codeRunsCount: runsSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}
