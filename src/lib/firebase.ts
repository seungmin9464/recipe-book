import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
};
let app: FirebaseApp | undefined;
export function configured() {
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
}
function getApp(): FirebaseApp {
  if (!configured()) throw new Error("Firebase 웹 앱 설정이 필요합니다. .env.local 또는 GitHub Actions Variables를 확인해주세요.");
  app ??= getApps()[0] ?? initializeApp(config);
  return app;
}
export function auth(): Auth { return getAuth(getApp()); }
export function database(): Firestore { return getFirestore(getApp()); }
export function storage(): FirebaseStorage { return getStorage(getApp()); }
