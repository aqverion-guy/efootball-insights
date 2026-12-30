import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  enableStandaloneFallback,
  handleStandaloneRequest,
  isStandaloneMode,
  setStandaloneSession,
} from './localLeagueStore.ts';
import type { AuthProfile } from '../types/league.ts';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

// Custom session bearer token held strictly in memory (never in localStorage)
let sessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export async function logOut(): Promise<void> {
  sessionToken = null;
  setStandaloneSession(null);
  if (!isStandaloneMode()) {
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase signOut error when signed in via email/password only
    }
  }
}

export async function registerWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<AuthProfile> {
  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName, email, password }),
  };
  const res = isStandaloneMode()
    ? await handleStandaloneRequest('/api/auth/register', init)
    : await fetch('/api/auth/register', init);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to create account.');
  }
  if (data.token) {
    setSessionToken(String(data.token));
  }
  return data.user as AuthProfile;
}

export async function loginWithEmail(email: string, password: string): Promise<AuthProfile> {
  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  };
  const res = isStandaloneMode()
    ? await handleStandaloneRequest('/api/auth/login', init)
    : await fetch('/api/auth/login', init);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Invalid email or password.');
  }
  if (data.token) {
    setSessionToken(String(data.token));
  }
  return data.user as AuthProfile;
}

function isStaticApi404(res: Response): boolean {
  if (res.status !== 404) return false;
  const ct = res.headers.get('content-type') ?? '';
  return !ct.includes('application/json');
}

export async function publicFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (isStandaloneMode()) {
    return handleStandaloneRequest(input, init);
  }
  const res = await fetch(input, init);
  if (isStaticApi404(res)) {
    enableStandaloneFallback();
    return handleStandaloneRequest(input, init);
  }
  return res;
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (isStandaloneMode()) {
    return handleStandaloneRequest(input, init);
  }
  const headers = new Headers(init.headers);
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  } else {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Please sign in to perform this action.');
    }
    const token = await user.getIdToken();
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(input, { ...init, headers });
  if (isStaticApi404(res)) {
    enableStandaloneFallback();
    return handleStandaloneRequest(input, init);
  }
  return res;
}

export async function optionalAuthFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (isStandaloneMode()) {
    return handleStandaloneRequest(input, init);
  }
  const headers = new Headers(init.headers);
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  } else {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (user) {
      try {
        const token = await user.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
      } catch {
        // ignore token refresh failure for public reads
      }
    }
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(input, { ...init, headers });
  if (isStaticApi404(res)) {
    enableStandaloneFallback();
    return handleStandaloneRequest(input, init);
  }
  return res;
}
