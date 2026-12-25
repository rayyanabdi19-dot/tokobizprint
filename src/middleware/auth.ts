import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';

export const AUTHORIZED_OWNER_EMAIL = 'rayyan.abdi19@gmail.com';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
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
  if (!token) {
    res.status(401).json({ error: 'Akses ditolak: token login kosong.' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error instanceof Error ? error.name : 'unknown');
    res.status(401).json({ error: 'Akses ditolak: sesi login tidak valid.' });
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
