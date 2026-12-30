import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/sessionAuth.ts';
import { getOrCreateUser, getUserById, type DbUser } from '../db/users.ts';

export interface AuthRequest extends Request {
  dbUser?: DbUser;
}

async function resolveBearerUser(token: string): Promise<DbUser | null> {
  // 1. Check backend HMAC-signed session token first
  const session = verifySessionToken(token);
  if (session) {
    return getUserById(session.sub);
  }
  // 2. Fallback to Firebase ID token verification (Google Sign-In)
  const decoded = await adminAuth.verifyIdToken(token);
  return getOrCreateUser(
    decoded.uid,
    decoded.email ?? '',
    decoded.name ?? undefined,
  );
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }

  try {
    const dbUser = await resolveBearerUser(token);
    if (!dbUser) {
      res.status(401).json({ error: 'Invalid or expired authentication session.' });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const dbUser = await resolveBearerUser(token);
        if (dbUser) req.dbUser = dbUser;
      } catch {
        // Proceed unauthenticated for public GET routes
      }
    }
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, () => {
    if (!req.dbUser || req.dbUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges are required for this action.' });
      return;
    }
    next();
  });
};
