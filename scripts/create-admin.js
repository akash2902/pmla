const fs = require('fs');
const path = require('path');
const { initializeApp } = require('firebase/app');
const { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } = require('firebase/auth');
const { getFirestore, doc, setDoc } = require('firebase/firestore');

// Helper to parse env variables from .env.local
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env.local');
  if (!fs.existsSync(envPath)) {
    console.error('.env.local file not found in workspace root. Please create it first.');
    process.exit(1);
  }
  const fileContent = fs.readFileSync(envPath, 'utf8');
  const env = {};
  fileContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const parts = trimmed.split('=');
    const key = parts[0].trim();
    const value = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
    env[key] = value;
  });
  return env;
}

const env = loadEnv();

const firebaseConfig = {
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const email = process.argv[2] || 'admin@jansampark.in';
const password = process.argv[3] || 'AdminJanSampark@123';

async function run() {
  console.log(`Attempting to seed admin account with email: ${email}...`);
  try {
    // 1. Create the user in Firebase Authentication
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const uid = userCredential.user.uid;
    console.log(`User created in Auth with UID: ${uid}`);

    // 2. Set the admin role document in Firestore users collection
    await setDoc(doc(db, 'users', uid), {
      email: email,
      role: 'admin',
      constituency_id: 'GLOBAL', // Admin oversees all constituencies
      created_at: new Date().toISOString(),
      strikes: 0,
      is_banned: false
    });
    console.log(`Firestore document created under users/${uid} with role: admin.`);
    console.log('Seed completed successfully. You can now log into /admin-panel with these credentials.');
    process.exit(0);
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') {
      console.log('Admin account already exists in Auth. Attempting to sign in and update Firestore role document...');
      try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const uid = userCredential.user.uid;
        await setDoc(doc(db, 'users', uid), {
          email: email,
          role: 'admin',
          constituency_id: 'GLOBAL',
          updated_at: new Date().toISOString(),
          is_banned: false
        }, { merge: true });
        console.log(`Firestore role updated for existing user users/${uid}.`);
        process.exit(0);
      } catch (signInError) {
        console.error('Failed to sign in existing admin:', signInError.message);
        process.exit(1);
      }
    } else {
      console.error('Error seeding admin account:', error.message);
      process.exit(1);
    }
  }
}

run();
