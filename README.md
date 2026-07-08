# 🗳️ Jan Sampark — Citizen-to-MLA Grievance Platform

> A real-time civic issue reporting platform connecting citizens directly to their MLA (Member of the Legislative Assembly). Citizens report problems, Yuva Neta moderators coordinate, and the MLA acts — all in one place.

Built for **Respective Constituency, based on your area** · Powered by AI · Built on Firebase

---

## 👥 Who Uses This & How

### 🏘️ Citizens (General Public)
- **Sign In:** Click the bottom-right tab → Sign In → Email/Password tab → Register or Login
- Report civic issues (road, water, electricity, drainage, garbage, safety) via **text, voice, or photo**
- Upvote existing issues to signal priority
- View issues on an **interactive map** with category hotspots
- Discuss issues in a community thread
- Browse resolved issues in the **Solved Archive**

### 🌟 Yuva Neta (Community Moderator)
- Promoted by Admin from the Admin panel
- **Sign In:** Same as Citizens (Email/Password)
- Appears with a special **profile badge** in the nav bar
- Can upload a profile photo (shown in discussions)
- Acts as a ground-level community representative and moderator

### 🏛️ MLA (Legislator)
- **Sign In:** Login page → Legislator tab → Phone OTP (use `+919999999999`, OTP `123456` for demo)
- Views a **priority dashboard** — issues ranked by citizen upvotes
- Sees **AI sentiment analysis** of community discussions
- Can officially **sign off** and close resolved issues
- Reviews constituency-wide stats and resolution rates

### 🔑 Admin
- **Sign In:** Run `node scripts/create-admin.js` once to seed the account, then sign in via Email/Password
- Promotes citizens to **Yuva Neta** role
- Manages the **moderation queue** — status transitions (Under Review → In Progress → Solved)
- Monitors **live active sessions** by role (Citizens, Yuva Neta, MLA)
- Views **Ward Density Grid** of issue hotspots across the constituency
- Can flush test data and manage user bans

---

## ⚡ What Makes This Different (USP)

- 🤖 **AI does real work** — Gemini classifies complaints, validates photos, transcribes Hindi/English voice, and moderates comments automatically
- 🗺️ **Live issue map** — every complaint is pinned and clustered on Google Maps in real-time
- 🎤 **Voice in Hindi/English** — citizens can speak their complaint, AI transcribes and translates it
- 🔐 **Multi-role system** — Citizens, Yuva Neta, MLA, and Admin each have dedicated experiences
- 📊 **Priority intelligence** — MLA sees issues ranked by citizen demand, not filing order
- 🛡️ **AI moderation** — spam, abuse, and irrelevant content is filtered before it reaches the feed

---

## 🚀 Future Plans

- 📱 **WhatsApp / SMS intake** — let citizens report issues without needing to open the app
- 🗂️ **Census & public data overlay** — enrich hotspot maps with ward-level demographic data (NFHS, data.gov.in)
- 📶 **Offline / PWA support** — report issues even with low connectivity
- 🌐 **Multi-constituency rollout** — expand beyond Palam to all 70 Delhi constituencies
- 🤝 **Reputation system** — Yuva Neta with high rep can close/verify resolved issues
- 📣 **MLA broadcast** — official status update messages pushed to citizens on their reported issues

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 14, Tailwind CSS, Framer Motion |
| **AI / ML** | Gemini 2.5 Flash (text classify, image validate, voice transcribe, comment moderate) |
| **Maps** | Google Maps JavaScript API |
| **Auth** | Firebase Authentication (Email/Password + Phone OTP) |
| **Database** | Firebase Firestore (real-time) |
| **Backend APIs** | Next.js API Routes (serverless) |
| **Presence** | Firestore real-time session heartbeat |
| **Deployment** | Vercel + Firebase Hosting ready |

---

## 💻 Run Locally

**1. Clone & install**
```bash
git clone https://github.com/your-username/jan-sampark.git
cd jan-sampark
npm install
```

**2. Set up environment variables**

Create a `.env.local` file in the root with:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_domain
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_bucket
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_maps_key
GEMINI_API_KEY=your_gemini_key
GOOGLE_CLOUD_API_KEY=your_cloud_key
```

**3. Seed the admin account** *(run once)*
```bash
node scripts/create-admin.js your@email.com yourpassword
```

**4. Deploy Firestore rules**
```bash
firebase deploy --only firestore:rules
```

**5. Start the dev server**
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — the app is live! 🎉
