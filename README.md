# 🗳️ Jan Sampark — Citizen-to-MLA Grievance Platform

> A real-time civic issue reporting platform connecting citizens directly to their MLA (Member of the Legislative Assembly). Citizens report problems, Yuva Neta moderators coordinate, and the MLA acts — all in one place.

Built for **Respective Constituency, based on your area** · Powered by AI · Built on Firebase

### 🔑 Logging credentials
* **Citizen login:** You can register and would be signed in if want a sample:- email-  rama@gmail.com password- rama123 .
* **For MLA login:** Select the constituecny and click on verify and proceed if chosing dwarka constituency then enter the pin 123456 and else 112233

---

## 👥 Who Uses This & How

### 👥 Guests (Unsigned-in Visitors)
If you browse the site without signing in, you can still view what's happening in your area:
* **What you can do:**
  * Search and select any constituency across India.
  * View the interactive issue map and active hotspots.
  * Browse the list of reported complaints and solved cases.
  * Read ongoing community chats and discussions.
* **What you cannot do:**
  * Report or submit a new issue.
  * Upvote complaints to highlight their priority.
  * Post comments, replies, or upload progress/proof photos in chats.

### 🏘️ Citizens (General Public)
* **Sign In:** Click the profile icon in the bottom navbar and sign up/log in using your email and password.
* **Action Center:**
  * Report local civic issues (roads, water, electricity, sanitation, safety) via **text description, voice recordings, or photos**.
  * Upvote existing issues to show solidarity and signal high priority.
  * Participate in community discussion threads to add context.
  * Check the **Solved Archive** to review completed works.

### 🌟 Yuva Neta (Community Moderator)
* Promoted by the Admin directly from the admin dashboard.
* **Sign In:** Sign in with your registered citizen email and password. You will automatically receive a distinct **Yuva-Neta** badge.
* **Action Center:**
  * Coordinate between local citizens and the MLA representation.
  * View your mapped constituency directly in your profile sidebar.
  * Review and verify completed works requested by the MLA.
  * Step down or resign from your moderation duties directly from your profile settings.

### 🏛️ MLA (Legislator)
* **Sign In:** Select the *Legislator* tab on the login screen and verify using your registered constituency PIN.
* **Action Center:**
  * **Dynamic Sorting Feed:** Sort active issues by **Priority** (combination of votes and activity), **Latest** reported, **Most Votes**, or **Most Discussion**.
  * **Interactive Stat Filters:** Click on **Active Backlog**, **Solved Total**, or **Awaiting Verification** headers to filter your feed instantly.
  * **Live Case Chat:** Communicate directly with citizens on specific complaints.
  * **AI Analysis:** Read AI-summarized citizens' sentiment and suggested action steps for each case.
  * **Initiate Work:** Mark cases as "In Progress" or request verification upon work completion. Once solved, modifying actions are locked with a certified solved badge.

### 🔑 Admin (Operations Console)
* **Sign In:** Admin credentials login page.
* **Action Center:**
  * **Moderator Management:** Promote citizens to Yuva-Neta moderators or demote them.
  * **ECI Mapping:** Set credentials, phone numbers, and upload official profile pictures for MLA representatives of each constituency.
  * **Active Session Details:** Monitor in real-time who is currently logged into the app (Guests, Citizens, Yuva-Netas, and MLAs), which constituencies they belong to, and their active session timers.
  * **Community Moderation:** Review hotspots across the state, resolve user bans, and clear mock files.

---

## ⚡ What Makes This Different (USP)

* 🤖 **AI-Driven Assistance:** Gemini classifies complaints into categories, validates uploaded photos, transcribes voice inputs, and moderates offensive comments automatically.
* 👥 **Consensus-Based Closure:** Completed issues are only officially resolved and moved to the *Solved Archive* when at least **3 Yuva-Neta moderators** review the work and cast verification votes.
* 🗺️ **Visual Live Hotspots:** Every complaint is pinned on a central Google Map with glowing color circles indicating density.
* 🗣️ **Multilingual Voice Intake:** Citizens can speak their complaints in Hindi or English, and the platform transcribes and processes it instantly.
* 📊 **Smart Priority Feed:** The MLA sees issues sorted by citizen demand and discussion activity rather than simple chronological list order.
* 🛡️ **Presence Heartbeat:** Real-time online indicators let administrators know which moderators are currently online to coordinate work.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 14, Tailwind CSS, Framer Motion |
| **AI / ML** | Gemini 2.5 Flash (Classifying, validating, transcribing, moderating) |
| **Maps** | Google Maps JavaScript API |
| **Auth** | Firebase Authentication (Email/Password + Manual PIN) |
| **Database** | Firebase Firestore (real-time collections) |
| **Backend APIs** | Next.js API Routes |
| **Presence** | Firestore heartbeat collections |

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
FIREBASE_CLIENT_EMAIL=your_firebase_service_account_email
FIREBASE_PRIVATE_KEY="your_firebase_private_key"
```

**3. Start the dev server**
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — the app is live! 🎉
