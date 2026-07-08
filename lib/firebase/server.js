import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK for server-side operations (Next.js API routes)
const adminApp = admin.apps;
if (!adminApp || !adminApp.length) {
  try {
    const privateKey = process.env.FIREBASE_PRIVATE_KEY 
      ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') 
      : undefined;

    if (privateKey && process.env.FIREBASE_CLIENT_EMAIL) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: privateKey,
        }),
        databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL
      });
    } else {
      // Fallback for local development or when environment default credentials are set
      admin.initializeApp({
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "mock-project",
        databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || "https://mock-project-default-rtdb.firebaseio.com"
      });
    }
  } catch (error) {
    console.error('Firebase Admin initialization error:', error);
  }
}

export const adminDb = admin.apps && admin.apps.length > 0 ? admin.firestore() : null;
export const adminAuth = admin.apps && admin.apps.length > 0 ? admin.auth() : null;
export const adminStorage = admin.apps && admin.apps.length > 0 ? admin.storage() : null;
export const adminRtdb = admin.apps && admin.apps.length > 0 ? admin.database() : null;

export default admin;
