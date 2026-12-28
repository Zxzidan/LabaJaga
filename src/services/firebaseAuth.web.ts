import type { FirebaseApp } from 'firebase/app';
import { type Auth, getAuth } from 'firebase/auth';

export function initFirebaseAuth(app: FirebaseApp): Auth {
  return getAuth(app);
}
