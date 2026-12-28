import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';

type RnAuthModule = typeof FirebaseAuth & {
  getReactNativePersistence?: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
};

export function initFirebaseAuth(app: FirebaseApp): FirebaseAuth.Auth {
  const rnAuth = FirebaseAuth as RnAuthModule;
  if (typeof rnAuth.getReactNativePersistence === 'function') {
    try {
      return FirebaseAuth.initializeAuth(app, {
        persistence: rnAuth.getReactNativePersistence(AsyncStorage),
      });
    } catch {
      // Auth may already be initialized during Fast Refresh
      return FirebaseAuth.getAuth(app);
    }
  }
  return FirebaseAuth.getAuth(app);
}
