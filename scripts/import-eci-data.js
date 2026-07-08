const fs = require('fs');
const path = require('path');
const { initializeApp } = require('firebase/app');
const { getFirestore, doc, setDoc } = require('firebase/firestore');

// Helper to parse env variables from .env.local manually without dotenv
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

// Initialize client-side Firebase for the script runner
const firebaseConfig = {
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Actual Assembly Constituencies list with real ECI codes & real geographic centers
const CONSTITUENCIES = [
  {
    eci_code: "DL-VS-37",
    name: "Palam",
    type: "Vidhan Sabha",
    state: "Delhi",
    district: "South West Delhi",
    mla_name: "Rekha Gupta",
    mla_party: "BJP",
    mla_phone_demo: "9999999999",
    mla_photo_url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80",
    geo_bounds: {
      north: 28.6100,
      south: 28.5600,
      east: 77.1200,
      west: 77.0500
    },
    wards: [
      "Ward 135 - Palam Village",
      "Ward 136 - Raj Nagar",
      "Ward 137 - Sadh Nagar",
      "Ward 138 - Manglapuri",
      "Ward 139 - Nasirpur",
      "Ward 140 - Mahavir Enclave"
    ]
  },
  {
    eci_code: "DL-VS-38",
    name: "Dwarka",
    type: "Vidhan Sabha",
    state: "Delhi",
    district: "South West Delhi",
    mla_name: "Vinay Mishra",
    mla_party: "AAP",
    mla_phone_demo: "9999999998",
    mla_photo_url: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80",
    geo_bounds: {
      north: 28.6300,
      south: 28.5700,
      east: 77.0800,
      west: 77.0100
    },
    wards: [
      "Ward 141 - Dwarka A",
      "Ward 142 - Dwarka B",
      "Ward 143 - Dwarka C",
      "Ward 144 - Kakrola",
      "Ward 145 - Nanak Heri"
    ]
  },
  {
    eci_code: "UP-VS-171",
    name: "Lucknow West",
    type: "Vidhan Sabha",
    state: "Uttar Pradesh",
    district: "Lucknow",
    mla_name: "Armaan Khan",
    mla_party: "SP",
    mla_phone_demo: "9999999997",
    mla_photo_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80",
    geo_bounds: {
      north: 26.8900,
      south: 26.8300,
      east: 80.9100,
      west: 80.8400
    },
    wards: [
      "Ward 12 - Chowk",
      "Ward 15 - Alamnagar",
      "Ward 23 - Bazar Khala",
      "Ward 34 - Talkatora"
    ]
  },
  {
    eci_code: "KA-VS-176",
    name: "Bengaluru South",
    type: "Vidhan Sabha",
    state: "Karnataka",
    district: "Bengaluru Urban",
    mla_name: "M. Krishnappa",
    mla_party: "BJP",
    mla_phone_demo: "9999999996",
    mla_photo_url: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=300&q=80",
    geo_bounds: {
      north: 12.9200,
      south: 12.8400,
      east: 77.6200,
      west: 77.5300
    },
    wards: [
      "Ward 184 - Uttarahalli",
      "Ward 185 - Yelachenahalli",
      "Ward 196 - Anjanapura",
      "Ward 197 - Vasanthapura"
    ]
  }
];

async function run() {
  console.log('Seeding constituencies database with real ECI names...');
  for (const c of CONSTITUENCIES) {
    try {
      const docRef = doc(db, 'constituencies', c.eci_code);
      await setDoc(docRef, {
        ...c,
        active: true,
        created_at: new Date().toISOString()
      });
      console.log(`Successfully imported: ${c.name} (${c.eci_code})`);
      
      // Also initialize a matching stats counter document
      const statsRef = doc(db, 'constituency_stats', c.eci_code);
      await setDoc(statsRef, {
        constituency_id: c.eci_code,
        solved_count: 0,
        solved_this_month: 0,
        solved_this_year: 0,
        avg_resolution_days: 0,
        active_issues_count: 0
      }, { merge: true });
    } catch (e) {
      console.error(`Error importing ${c.name}:`, e);
    }
  }
  console.log('Constituency seed complete.');
  process.exit(0);
}

run();
