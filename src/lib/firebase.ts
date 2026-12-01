import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
const config = {
 apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
 authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
 projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
 appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
let app: FirebaseApp | undefined;
export function getFirebaseApp(): FirebaseApp {
 if (!app) {
   if (!config.apiKey || !config.appId || !config.projectId) throw new Error("Firebase 환경 변수를 설정해주세요.");
   app = getApps()[0] ?? initializeApp(config);
 }
 return app;
}
export function getFirebaseAuth(): Auth { return getAuth(getFirebaseApp()); }
export function getFirebaseDb(): Firestore { return getFirestore(getFirebaseApp()); }
