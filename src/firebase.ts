import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, initializeAuth, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

let app: any = null;
try {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
} catch (e) {
  console.warn("Firebase app initialization failed:", e);
}

let auth: any = null;
if (app) {
  try {
    auth = getAuth(app);
  } catch (e) {
    try {
      auth = initializeAuth(app, { persistence: browserLocalPersistence });
    } catch (e2) {
      console.warn("Firebase auth initialization failed:", e2);
    }
  }
}

let db: any = null;
if (app) {
  try {
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  } catch (e) {
    console.warn("Firebase firestore initialization failed:", e);
  }
}

export { auth, db };
