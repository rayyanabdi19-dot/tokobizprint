import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';

export const AUTHORIZED_OWNER_EMAIL = 'rayyan.abdi19@gmail.com';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

const JWT_SHAPE_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const EXPECTED_AUTH_ERROR_CODES = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
  'auth/user-disabled',
  'auth/user-not-found',
]);

function getFirebaseErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Akses ditolak: token login tidak ditemukan.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || !JWT_SHAPE_RE.test(token)) {
    res.status(401).json({ error: 'Akses ditolak: format token login tidak valid.' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    const code = getFirebaseErrorCode(error);
    if (code === 'auth/id-token-expired') {
      res.status(401).json({ error: 'Sesi login telah berakhir. Silakan login ulang.' });
      return;
    }
    if (EXPECTED_AUTH_ERROR_CODES.has(code)) {
      res.status(401).json({ error: 'Akses ditolak: sesi login tidak valid.' });
      return;
    }
    console.error('Unexpected Firebase ID token verification failure:', code || (error instanceof Error ? error.name : 'unknown'));
    res.status(401).json({ error: 'Akses ditolak: gagal memverifikasi sesi login.' });
  }
};

export const requireOwner = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  const email = req.user?.email?.toLowerCase();
  const verified = req.user?.email_verified === true;
  if (!verified || email !== AUTHORIZED_OWNER_EMAIL.toLowerCase()) {
    res.status(403).json({ error: 'Akses khusus pemilik toko.' });
    return;
  }
  next();
};
