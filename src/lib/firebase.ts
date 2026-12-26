import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createDb(): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId;
  const transportSettings = {
    experimentalAutoDetectLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 20,
    },
  };
  const canUsePersistentCache =
    typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';

  if (canUsePersistentCache) {
    try {
      return initializeFirestore(
        app,
        {
          ...transportSettings,
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        },
        databaseId
      );
    } catch {
      // Fall back safely when Firestore was already initialized or IndexedDB is unavailable
    }
  }

  try {
    return initializeFirestore(
      app,
      {
        ...transportSettings,
        localCache: memoryLocalCache(),
      },
      databaseId
    );
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = createDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const AUTHORIZED_OWNER_EMAIL = 'rayyan.abdi19@gmail.com';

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
  collection: string | null;
  authInfo: {
    authenticated: boolean;
    emailVerified: boolean;
    isAnonymous: boolean;
  };
}

function redactSensitiveText(input: string): string {
  return input
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\b(?:\+?62|0)\d[\d\s-]{6,16}\b/g, '[redacted-phone]')
    .slice(0, 240);
}

export function isTransientFirestoreError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  let msg = (error instanceof Error ? error.message : String(error)).toLowerCase();

  // Unwrap JSON-formatted errors thrown by handleFirestoreError
  if (msg.startsWith('{') && msg.includes('"error"')) {
    try {
      const parsed = JSON.parse(error instanceof Error ? error.message : String(error)) as {
        error?: unknown;
      };
      if (typeof parsed.error === 'string') {
        msg = parsed.error.toLowerCase();
      }
    } catch {
      // Keep original message text
    }
  }

  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    msg.includes('unavailable') ||
    msg.includes('deadline-exceeded') ||
    msg.includes('the client is offline') ||
    msg.includes('failed to fetch') ||
    msg.includes('network')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const safeCollection = path ? path.split('/')[0] || null : null;
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: redactSensitiveText(rawMessage),
    authInfo: {
      authenticated: Boolean(auth.currentUser),
      emailVerified: Boolean(auth.currentUser?.emailVerified),
      isAnonymous: Boolean(auth.currentUser?.isAnonymous),
    },
    operationType,
    collection: safeCollection,
  };
  if (import.meta.env.DEV) {
    console.error('Firestore Error:', errInfo);
  }
  throw new Error(JSON.stringify(errInfo));
}

export function isQuotaExceededError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.toLowerCase().includes('quota exceeded');
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '').toLowerCase()
        : '';
    if (code === 'permission-denied') {
      // Permission denied on default-deny test doc proves Firestore backend is reachable
      return true;
    }
    if (isTransientFirestoreError(error)) {
      if (import.meta.env.DEV) {
        console.warn('Firestore sedang mencoba menghubungkan ulang...');
      }
      return false;
    }
    return true;
  }
}
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan login admin terlebih dahulu.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
