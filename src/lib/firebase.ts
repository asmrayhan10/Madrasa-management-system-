import { getApp, getApps, initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

/* Explicit firestoreDatabaseId is mandatory for Enterprise Firestore.
 * Auto-detect long polling prevents WebChannel [code=unavailable] errors inside
 * sandboxed preview iframes, strict proxies, and unstable mobile networks. */
function initDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: memoryLocalCache(),
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = initDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const SUPER_ADMIN_EMAIL = 'asmrayhan10@gmail.com';

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
let lastConnectionResult = false;
let pendingConnectionPromise: Promise<boolean> | null = null;

function isTransientOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  return (
    code === 'unavailable' ||
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore') ||
    msg.includes('unavailable')
  );
}

export async function testConnection(): Promise<boolean> {
  if (connectionTested) return lastConnectionResult;
  if (pendingConnectionPromise) return pendingConnectionPromise;

  pendingConnectionPromise = (async () => {
    const ref = doc(db, 'test', 'connection');
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await getDocFromServer(ref);
        connectionTested = true;
        lastConnectionResult = true;
        return true;
      } catch (error) {
        if (isTransientOfflineError(error)) {
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 900));
            continue;
          }
          // Network or sandbox cannot reach Firestore; fall back gracefully to local preview data.
          console.warn(
            'Firestore backend unreachable right now; operating with offline sample data.',
          );
          connectionTested = true;
          lastConnectionResult = false;
          return false;
        }
        // Missing document or permission response on empty DB means backend connectivity succeeded.
        connectionTested = true;
        lastConnectionResult = true;
        return true;
      }
    }
    connectionTested = true;
    lastConnectionResult = false;
    return false;
  })().finally(() => {
    pendingConnectionPromise = null;
  });

  return pendingConnectionPromise;
}
