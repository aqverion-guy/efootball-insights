import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  enableStandaloneFallback,
  handleStandaloneRequest,
  isStandaloneMode,
} from './localLeagueStore.ts';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOut = () => signOut(auth);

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
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to perform this action.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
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
  await auth.authStateReady();
  const user = auth.currentUser;
  const headers = new Headers(init.headers);
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
    } catch {
      // ignore token refresh failure for public reads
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
