# PipelineParty — Step-by-Step Implementation Guide

**Working folder:** `C:\PipelineParty`  
**Last updated:** 2026-12-14  
**Inspiration:** DeckPool (Next.js + Firebase + Vercel patterns) and MaaTRx (ops discipline). This is a **new product**, not a fork.

This guide is written so you can execute the whole build with **minimal back-and-forth**. It covers third-party setup (GitHub, Firebase, Vercel), the code the agent must write, the course-question pipeline, who clicks what, and how to verify each phase.

> **Status:** Plan / playbook. Code does not exist yet. When implementation starts, keep a living `PIPELINEPARTY_CODEBASE.md` in sync (same discipline as DeckPool’s snapshot).

---

## How to read this guide

| Label | Meaning |
|---|---|
| **Owner** | **YOU** = human in browser/terminal. **AGENT** = Cursor agent writes code/config. **BOTH** = you click or run a command; agent prepares files. |
| **Purpose** | What this step achieves. |
| **What to do** | Exact clicks, commands, files. |
| **Why** | Product or engineering reason. |
| **Why this way** | Why this approach vs alternatives. |
| **Done when** | Do not advance until these pass. |

**Recommended execution pattern**

1. **YOU** complete Phases **0–2** in one sitting (Node/Git, GitHub repo, Firebase project).
2. Tell the agent: *“Implement PipelineParty Phases 3–10 per `PIPELINEPARTY_IMPLEMENTATION_GUIDE.md`.”* Prefer phase-by-phase or small groups.
3. **YOU** paste course content when ready (Phase 11); agent turns it into question packs.
4. **YOU** run Phases **12–14** (Vercel deploy, Firebase authorized domain, live two-browser test).

---

## Locked product decisions (do not re-litigate mid-build)

| Topic | V1 decision |
|---|---|
| Genre | Private multiplayer study party game (Puffer Party / Krillion–inspired, course-fueled) |
| Accounts | **No email/password accounts.** Firebase **Anonymous Auth** + display name only |
| Matchmaking | **Private rooms only** (create → code, or join by code). No public lobby, no rated/quick play |
| Hosting stack | **GitHub** (source) + **Vercel Hobby** (website) + **Firebase Spark** (Auth + Firestore) |
| Realtime | Firestore room documents + `onSnapshot` listeners (no PartyKit / no custom socket server in V1) |
| Server layer | **None** in V1: no Express, no Cloud Functions, no `/api` game routes. Client writes + security rules. Accept honor-system among classmates for timers |
| Niche / rarity scoring | **Scrapped** for V1 |
| Extra life (“health bar”) | **Streak bar:** N correct answers in a row fills a bar; full bar grants **+1 life** (cap at starting lives + 1, default cap **4**) |
| Starting lives | **3** |
| Min players to start | **2** |
| Max players per room | **8** |
| Turn order | Random first player, then **clockwise** (stable seat order from join order) |
| Timer | **15 seconds** per turn (host cannot change in V1; constant in code) |
| Answers | Free text, **normalized** match against alias list; **no reuse** of the same normalized answer on the current question |
| Content | Static JSON question packs in `data/` (committed). Runtime does **not** call an LLM |
| Theme | Bright study-party look (not Krillion dark). Exact visual design later; structure first |
| Free tier | Stay on **Firebase Spark** (no billing card) and **Vercel Hobby**. No paid APIs |
| Domain | Free `*.vercel.app` subdomain is enough |

### What we are explicitly *not* building in V1

- Streaks across days, cosmetics, avatars unlocks  
- Rated matchmaking, public room browser, ads  
- Email signup, passwords, OAuth  
- Niche rarity scoring against a global answer graph  
- Cloud Functions / Blaze billing  
- Custom domain, Postgres, Redis, Socket.io VPS  

---

## Architecture (what each third party does)

```text
┌──────────────────┐         push main          ┌─────────────────┐
│  GitHub repo     │ ─────────────────────────► │  Vercel Hobby   │
│  source + JSON   │                            │  Next.js site   │
└──────────────────┘                            │  *.vercel.app   │
                                                └────────┬────────┘
                                                         │ browser loads UI
                                                         │ + static question JSON
                                                         ▼
                                                ┌─────────────────┐
                                                │ Player browsers │
                                                └────────┬────────┘
                                                         │ Firebase JS SDK
                                                         ▼
                                                ┌─────────────────┐
                                                │ Firebase Spark  │
                                                │ • Anonymous Auth│
                                                │ • Cloud Firestore│
                                                │   rooms/{code}  │
                                                └─────────────────┘
```

| Service | Who creates it | Cost | Job |
|---|---|---|---|
| **GitHub** | YOU | Free | Store code; Vercel deploys from it |
| **Vercel** | YOU | Hobby free | Host the Next.js website globally |
| **Firebase** | YOU | Spark free | Anonymous player ids + live room documents |
| **LLM (optional, offline)** | AGENT/YOU | Prefer free local or one-shot paste | Help *author* questions from course notes — **never** called during a live game |

**Why this is the “fast” stack:** DeckPool already proved Next + Firebase client SDK + Vercel. PipelineParty adds rooms on Firestore instead of personal binder data. No second server to deploy.

**Honest Spark limits (enough for a class):**

| Resource | Spark approx. free quota | Implication |
|---|---|---|
| Firestore writes | ~20K / day | One room updating every ~1s would burn quota — **batch** state into few writes (answer submit, timeout, start game) |
| Firestore reads | ~50K / day | Listeners are fine for a handful of rooms; don’t poll |
| Auth DAU (anon) | Thousands/day on Spark instrumentless tiers | Class use is fine |
| Vercel Hobby | 100 deploys/day, personal GitHub repos | Import from a **personal** GitHub account (not an org) on Hobby |

---

## Phase overview — who does what

| Phase | Name | Primary owner | Approx. effort | Blocks |
|---|---|---|---|---|
| **0** | Machine prerequisites | **YOU** | 30–60 min once | Everything |
| **1** | GitHub repository | **YOU** | 15 min | Vercel |
| **2** | Firebase project (console) | **YOU** | 20–30 min | Auth, rooms |
| **3** | Next.js scaffold + Firebase wiring | **AGENT** | 1 session | All UI |
| **4** | Local env + Firestore rules deploy | **BOTH** | 30 min | Any room write |
| **5** | Types, pure game engine, tests | **AGENT** | 1–2 sessions | Fair play logic |
| **6** | Room create / join / lobby | **AGENT** | 1–2 sessions | Multiplayer |
| **7** | Live game UI + turns + timer | **AGENT** | 2 sessions | Playable loop |
| **8** | Life bar (streak → extra heart) | **AGENT** | ½ session | Puffer-like regain |
| **9** | End screen + rematch | **AGENT** | ½ session | Session complete |
| **10** | Sample question pack (seed) | **AGENT** | ½ session | Dev without course dump |
| **11** | Course content → full packs | **YOU** provide / **AGENT** generates | 1–several sessions | Real study value |
| **12** | GitHub push + Vercel deploy | **YOU** (+ AGENT fixes build) | 30–45 min | Public URL |
| **13** | Production Firebase domains | **YOU** | 5 min | Auth on live URL |
| **14** | Two-browser end-to-end test | **YOU** | 1 hr | Ship |

---

## Phase 0 — Machine prerequisites

### Step 0.1 — Install Node.js (LTS)

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Run Next.js and npm locally. |
| **What to do** | 1. Open https://nodejs.org/ 2. Download **LTS** (20.x or 22.x). 3. Run installer; keep **Add to PATH** checked. 4. Open **PowerShell**. 5. Run `node -v` and `npm -v`. |
| **Why** | PipelineParty uses npm + Next.js (same as DeckPool). |
| **Done when** | `node -v` is v20+ or v22+; `npm -v` is 10+. |

---

### Step 0.2 — Install Git

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Version control and Vercel Git integration. |
| **What to do** | 1. https://git-scm.com/download/win → install. 2. PowerShell: `git --version`. |
| **Done when** | `git --version` succeeds. |

---

### Step 0.3 — Install Firebase CLI

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Deploy `firestore.rules` to your project. |
| **What to do** | ```powershell npm install -g firebase-tools firebase --version ``` |
| **Why** | Production-mode Firestore denies writes until rules are deployed. |
| **Done when** | `firebase --version` prints 13.x / 14.x / newer. |

---

### Step 0.4 — Firebase CLI login

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | CLI can deploy rules to *your* Firebase project. |
| **What to do** | 1. `firebase login` 2. Browser → pick the Google account you will use for PipelineParty. 3. **Allow**. 4. Confirm: `firebase login:list`. |
| **Done when** | Login list shows your Google account. |

---

### Step 0.5 — Confirm working folder

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | All work lands in one place. |
| **What to do** | Confirm `C:\PipelineParty` exists (Cursor workspace). Keep this guide at `C:\PipelineParty\PIPELINEPARTY_IMPLEMENTATION_GUIDE.md`. |
| **Done when** | Folder exists; this markdown file is present. |

---

## Phase 1 — GitHub repository

### Step 1.1 — Initialize local git

| | |
|---|---|
| **Owner** | **YOU** (or AGENT if you ask) |
| **Purpose** | Local history before remote. |
| **What to do** | ```powershell cd C:\PipelineParty git init git branch -M main ``` |
| **Done when** | `git status` works inside `C:\PipelineParty`. |

---

### Step 1.2 — Create GitHub repo (UI)

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Remote for Vercel. |
| **What to do** | 1. Open https://github.com/new 2. **Owner:** your **personal** account (Vercel Hobby cannot import org repos). 3. **Repository name:** `pipelineparty` (or `PipelineParty`). 4. **Visibility:** **Private** recommended. 5. **Do not** check “Add a README / .gitignore / license” if the folder already has files — empty remote is fine. 6. Click **Create repository**. 7. Copy the HTTPS URL (`https://github.com/YOUR_USER/pipelineparty.git`). |
| **Why this way** | Empty remote avoids merge conflicts with an auto README. |
| **Done when** | Empty repo page shows “push an existing repository” instructions. |

---

### Step 1.3 — Connect remote (after first commit exists)

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Link local folder to GitHub. |
| **What to do** | After Phase 3 produces a first commit (or you commit this guide alone): ```powershell cd C:\PipelineParty git remote add origin https://github.com/YOUR_USER/pipelineparty.git git push -u origin main ``` If remote already exists: `git remote -v` to verify. |
| **Done when** | `git remote -v` shows `origin`; GitHub shows files. |

**Note:** You can push this guide alone first so the repo is not empty, then keep pushing as the agent builds.

---

## Phase 2 — Firebase project (console clicks)

Use a **new** Firebase project. Do **not** reuse DeckPool (`deckpool-64459`) or MaaTRx projects.

### Step 2.1 — Create Firebase project

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Isolated Auth + Firestore on **Spark** (no billing). |
| **What to do** | 1. https://console.firebase.google.com/ 2. Sign in with Google. 3. **Create a project** / **Add project**. 4. **Project name:** `pipelineparty` (ID may become `pipelineparty-xxxxx` — **write the Project ID down**). 5. **Continue**. 6. **Google Analytics:** toggle **off** (keeps setup minimal). 7. **Create project** → wait → **Continue**. |
| **Why this way** | Spark needs no payment info. Separates quota/rules from DeckPool. |
| **Done when** | Project overview loads. Gear → **Project settings** → **General** → copy **Project ID**. |

**Stay on Spark:** Project settings → **Usage and billing** should show **Spark**. Do **not** upgrade to Blaze unless you later choose Cloud Functions (out of V1 scope).

---

### Step 2.2 — Register a Web app

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Get the six `NEXT_PUBLIC_FIREBASE_*` config values. |
| **What to do** | 1. Project **Overview** → click the **Web** icon `</>`. 2. **App nickname:** `pipelineparty-web`. 3. **Also set up Firebase Hosting:** leave **unchecked** (Vercel hosts the site). 4. **Register app**. 5. Copy from the `firebaseConfig` object: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`. 6. Paste into a **local Notepad** file (not into git). 7. **Continue to console**. |
| **Why** | Client SDK init needs these. They are *public* by design; security is rules, not hiding the key. |
| **Done when** | All six values saved locally. |

---

### Step 2.3 — Enable Anonymous Authentication

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Every player gets a stable `uid` without email/password. |
| **What to do** | 1. Left sidebar: **Build** → **Authentication** (UI may also show under **Security**). 2. Click **Get started** if prompted. 3. Tab **Sign-in method**. 4. Click **Anonymous**. 5. Toggle **Enable** ON. 6. **Save**. 7. Leave Email/Password **disabled** for V1. |
| **Why** | Firestore rules can require `request.auth != null`. Players still only type a display name in the UI. |
| **Why this way** | Faster than full accounts; enough for private class rooms. |
| **Done when** | Sign-in providers list shows **Anonymous** Enabled. |

---

### Step 2.4 — Create Cloud Firestore database

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Store `rooms/{roomCode}` live state. |
| **What to do** | 1. Left sidebar: **Build** → **Firestore Database**. 2. **Create database**. 3. **Edition:** Standard (default) → **Next**. 4. **Database ID:** `(default)` → **Next**. 5. **Location:** pick one close to players (e.g. `nam5` / `us-east1`). **Cannot change later.** → **Next**. 6. **Secure rules:** choose **Start in production mode** (deny all until we deploy rules) → **Create**. |
| **Why this way** | Production mode prevents an open database while coding. |
| **Done when** | Firestore **Data** tab is empty; **Rules** tab shows deny-all defaults. |

---

### Step 2.5 — Note authorized domains (finish after Vercel)

| | |
|---|---|
| **Owner** | **YOU** (read now; finish in Phase 13) |
| **Purpose** | Auth only works on listed domains. |
| **What to do** | Authentication → **Settings** → **Authorized domains**. Confirm **`localhost`** is present. Do **not** add bare `vercel.app`. After first deploy, add the **exact** host like `pipelineparty.vercel.app`. |
| **Done when** | You know where this list lives. |

---

## Phase 3 — App scaffold (agent)

### Step 3.1 — Create Next.js app in `C:\PipelineParty`

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Runnable Next + Tailwind + TypeScript project. |
| **What to do (agent)** | From `C:\PipelineParty` (folder already has this guide — that is fine): ```powershell npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --turbopack false ``` If CLI warns folder not empty, proceed / preserve markdown files. Then: ```powershell npm install firebase lucide-react react-hot-toast zod npm install -D tsx ``` Add script: `"test": "tsx --test \"lib/**/*.test.ts\""`. Create folders: `components/`, `components/ui/`, `contexts/`, `hooks/`, `lib/`, `types/`, `data/`, `app/room/[code]/`. Write `.gitignore` entries for `.env.local`, `.vercel`, `node_modules`, `.next`. Write `.env.local.example`, `firebase.json`, `.firebaserc` placeholder, stub `firestore.rules`. |
| **Why this way** | Same baseline as DeckPool: App Router, no `src/`, `@/*` → root, npm lockfile. |
| **Done when (YOU verify)** | `npm run dev` → http://localhost:3000 loads without crash. |

---

### Step 3.2 — Firebase client module + anonymous session

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | App can auth and talk to Firestore. |
| **What to do (agent)** | Write `lib/firebase.ts`: `initializeApp` from `NEXT_PUBLIC_FIREBASE_*`; export `auth`, `db`; auth persistence fallbacks (IndexedDB → localStorage → memory) like DeckPool. Write `contexts/AuthProvider.tsx`: on mount `signInAnonymously` if no user; expose `{ user, uid, ready, error }`. Write `components/AuthBoot.tsx` or gate: show a short “Connecting…” until `ready`; **no login pages**. Public routes: `/`, `/room/[code]`. |
| **Done when** | With `.env.local` filled (Phase 4), browser console shows a Firebase uid; Authentication → Users in console shows an anonymous user after visit. |

---

### Step 3.3 — Link Firebase project id in repo

| | |
|---|---|
| **Owner** | **BOTH** |
| **Purpose** | `firebase deploy` hits the right project. |
| **What to do** | Agent writes `.firebaserc`: `{ "projects": { "default": "YOUR_PROJECT_ID" } }`. **YOU** paste the real Project ID from Step 2.1. **YOU** run: `firebase use YOUR_PROJECT_ID`. |
| **Done when** | `firebase use` shows PipelineParty project active. |

---

## Phase 4 — Environment + security rules

### Step 4.1 — Create `.env.local`

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Local site talks to your Firebase project. |
| **What to do** | Copy `.env.local.example` → `.env.local` and fill: ```env NEXT_PUBLIC_FIREBASE_API_KEY=... NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=... NEXT_PUBLIC_FIREBASE_PROJECT_ID=... NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=... NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=... NEXT_PUBLIC_FIREBASE_APP_ID=... NEXT_PUBLIC_APP_URL=http://localhost:3000 ``` Restart `npm run dev`. **Never commit `.env.local`.** |
| **Done when** | No “apiKey undefined” in console; anonymous sign-in works. |

---

### Step 4.2 — Firestore data model (agent designs; documented here)

**Collection:** `rooms/{roomCode}`

`roomCode` = 4–6 uppercase letters/digits (e.g. `K7QM`).

Suggested document shape:

```ts
type RoomDoc = {
  code: string;
  hostUid: string;
  status: "lobby" | "playing" | "ended";
  createdAt: number;          // Date.now()
  updatedAt: number;
  packId: string;             // e.g. "course-v1"
  settings: {
    startingLives: 3;
    turnSeconds: 15;
    streakForLife: 3;         // correct in a row to gain +1 life
    maxLives: 4;
    minPlayers: 2;
    maxPlayers: 8;
  };
  // Seat order = clockwise order
  players: Array<{
    uid: string;
    name: string;
    seat: number;             // 0..n-1 join order
    lives: number;
    streak: number;           // current correct streak
    connected: boolean;
    eliminated: boolean;
  }>;
  // Only meaningful when status === "playing" | "ended"
  game: null | {
    questionId: string;
    questionText: string;     // denormalized for UI (answers NOT stored here)
    usedAnswers: string[];    // normalized strings already accepted
    activeSeat: number;
    turnStartedAt: number;    // server/client timestamp when turn began
    turnDeadlineAt: number;   // turnStartedAt + turnSeconds*1000
    roundIndex: number;
    winnerUid: string | null;
  };
};
```

**Critical content rule:** The **answer alias lists stay in static JSON** shipped with the app. The room document stores only `questionId` + `usedAnswers`. That reduces Firestore size and avoids broadcasting the full answer key in the room snapshot (players can still open DevTools and read the JSON pack — acceptable for a class study game on Spark without Functions).

**Room code index:** Document id **is** the code. Optional helper collection `roomCodes/{code}` is unnecessary if id = code.

**TTL / cleanup (V1 simple):** On load, if `updatedAt` older than 24h, clients may delete or ignore. Host leaving while alone deletes the room. Perfect GC is not required for V1.

---

### Step 4.3 — Write and deploy `firestore.rules`

| | |
|---|---|
| **Owner** | **AGENT** writes / **YOU** deploy |
| **Purpose** | Authenticated players can participate; strangers cannot wipe arbitrary rooms casually. |
| **What to do** | Agent writes rules approximately: authenticated create of `rooms/{code}` if `hostUid == auth.uid` and code format valid; read if authenticated; update if `auth.uid` is host **or** is already in `players` **or** is joining lobby under capacity; forbid rewriting `settings` except host in lobby; forbid writing answer keys into the doc. **YOU** run: ```powershell cd C:\PipelineParty firebase deploy --only firestore:rules ``` |
| **Why** | Without rules, production mode blocks everything; with open test rules, anyone with the API key can trash data. |
| **Done when** | Console → Firestore → **Rules** shows deployed rules with fresh timestamp; create-room from the app succeeds. |

**Rules realism note:** Fully preventing cheating (fake correct answers, pausing timers) is **impossible** without a trusted server. V1 rules aim to stop random griefing and preserve structure. Classmates are the trust boundary.

---

## Phase 5 — Pure game engine (no UI yet)

### Step 5.1 — Types + normalize + validate

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Deterministic answer checking and turn logic unit-tested offline. |
| **What to do (agent)** | Create: `types/game.ts`, `types/content.ts`, `lib/normalizeAnswer.ts`, `lib/validateAnswer.ts`, `lib/gameEngine.ts`, colocated `*.test.ts`. |

**`normalizeAnswer(input: string): string`**

- trim  
- lowercase  
- collapse internal whitespace  
- strip most punctuation  
- optional: map common synonyms later via aliases only (aliases already list variants)

**`validateAnswer({ input, acceptedAliases, usedNormalized }): { ok, normalized, reason }`**

- normalize input  
- reject empty  
- reject if already in `usedNormalized`  
- accept if normalized equals any normalized alias  

**`gameEngine` pure functions** (input state → next state):

| Function | Behavior |
|---|---|
| `createLobby(...)` | Initial room state |
| `addPlayer` / `removePlayer` | Lobby only; seat renumber or keep holes — **prefer stable seats, skip eliminated** |
| `startGame` | Requires ≥ min players; pick random `activeSeat`; deal first question; set deadlines |
| `submitAnswer` | If active player + valid → bump streak; if streak hits threshold → +1 life (cap); clear streak break rules; advance clockwise to next non-eliminated; optionally keep same question |
| `timeoutTurn` | Active player loses 1 life; streak → 0; if lives 0 → eliminated; if one left → ended; else advance turn; maybe new question if needed |
| `nextQuestion` | Pick unused question from pack; reset `usedAnswers` |
| `advanceClockwise` | `(activeSeat + 1) % n` skipping eliminated |

**Question rotation policy (locked):** Stay on the **same question** until either (a) **K** successful answers this question (default **K = number of living players**) or (b) host/auto advances after a full circle with no valid answers. Simplest V1: **new question every successful answer** *or* after timeout chain — pick one and test. **Locked default for V1:** keep the same question across the table until **3 accepted answers** or **all living players have had one turn on it**, then draw a new question. Document the choice in code comments and `PIPELINEPARTY_CODEBASE.md`.

| | |
|---|---|
| **Done when** | `npm test` passes for normalize, validate, start, submit, timeout, eliminate, win. |

---

### Step 5.2 — Question pack loader

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Load committed JSON in the browser. |
| **What to do** | `data/packs/sample.json` + `lib/loadPack.ts` that imports/fetches pack by id. Schema: |

```json
{
  "id": "sample-v1",
  "title": "Sample Pack",
  "questions": [
    {
      "id": "q001",
      "prompt": "Name a phase of mitosis.",
      "answers": ["prophase", "metaphase", "anaphase", "telophase"],
      "module": "intro"
    }
  ]
}
```

Aliases are just extra strings in `answers` (e.g. `"krebs cycle"`, `"citric acid cycle"`, `"tca cycle"`).

| **Done when** | Sample pack loads; engine can deal `q001`. |

---

## Phase 6 — Room create / join / lobby (UI + Firestore)

### Step 6.1 — Home page UX

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Entry: name + create or join. |
| **What to do** | `app/page.tsx` with: |
| | 1. Text input **Display name** (2–16 chars, trimmed). Persist to `localStorage`. |
| | 2. Button **Create room** → generates code, writes Firestore room, sets player as host seat 0, navigates to `/room/[code]`. |
| | 3. Input **Room code** + button **Join** → reads room, appends player if lobby + under max + name unique-enough, navigates. |
| | 4. Show errors: room not found, game already started, room full, name taken. |

**Code generation:** Agent implements `lib/roomCode.ts` — random from alphabet without ambiguous chars (`0/O`, `1/I`), 4 chars, retry on collision.

**Firestore writes:** `lib/rooms.ts` with `createRoom`, `joinRoom`, `leaveRoom`, `subscribeRoom(code, cb)` using `onSnapshot`.

| **Done when** | Two browsers (or normal + incognito): create in A, join in B, both see both names in lobby. |

---

### Step 6.2 — Lobby UI

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Host starts; everyone sees roster. |
| **What to do** | `app/room/[code]/page.tsx` (or client child): show code prominently + **Copy link** (`${APP_URL}/room/CODE` — join still needs name on home, or lobby asks name if missing). List players with Host badge. **Start game** button visible only to `hostUid`, enabled when `players.length >= minPlayers`. Leave button. |

**Deep link behavior (locked):** Visiting `/room/CODE` without a name prompts for name then joins (if lobby).

| **Done when** | Host Start disabled at 1 player, enabled at 2+; non-host cannot start (rules + UI). |

---

## Phase 7 — Live game loop

### Step 7.1 — Start game transaction

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Atomic lobby → playing transition. |
| **What to do** | Host click runs a Firestore `runTransaction`: re-read room; verify host + lobby + enough players; run `startGame` pure function; write `status`, `game`, player lives/streaks. Broadcast via existing snapshot. |

---

### Step 7.2 — Play view

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Everyone sees shared state; active player can answer. |
| **What to do** | UI shows: prompt text; whose turn (highlight seat); countdown from `turnDeadlineAt - now`; lives as hearts; streak bar; list of used answers this question; text input + Submit for **active** player only; others see “Waiting for {name}…”. |

**Timer implementation (Spark-friendly):**

- Each client renders countdown from `turnDeadlineAt` (no 1Hz Firestore writes).  
- When deadline passes, **any** connected client may attempt `timeoutTurn` in a transaction guarded by `turnDeadlineAt` + `activeSeat` matching expected values (idempotent). First writer wins; others no-op.  
- Prefer the active client to fire timeout, with others as backup after +1s grace.

| **Done when** | Active player can submit; wrong/dupe shows error; correct advances turn; timeout reduces life. |

---

### Step 7.3 — Elimination and win

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Last floating player wins. |
| **What to do** | When lives hit 0, mark eliminated, skip in clockwise. When ≤1 non-eliminated remains, `status = "ended"`, set `winnerUid`. |

| **Done when** | Deliberate timeouts can eliminate down to one winner. |

---

## Phase 8 — Streak life bar

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Replace niche rarity with simple regain. |
| **What to do** | On correct answer: `streak += 1`. If `streak >= streakForLife` (3): `lives = min(lives+1, maxLives)`; `streak = 0`. On timeout/wrong: `streak = 0`. UI: segmented bar under hearts. |

| **Done when** | Three correct in a row grants a heart when below cap; bar resets. |

---

## Phase 9 — End screen + rematch

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Satisfying close; easy replay. |
| **What to do** | Ended view: winner name, everyone else’s lives. Host button **Back to lobby** (reset `status` to lobby, clear `game`, reset lives/streaks, keep players). Secondary **Leave**. |

| **Done when** | Rematch returns to lobby without new room code. |

---

## Phase 10 — Sample pack + empty-state polish

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Playtest before course dump exists. |
| **What to do** | 15–30 generic study questions in `data/packs/sample-v1.json`. Home shows pack name (fixed to sample until course pack ships). Wire `packId` on room create. |

| **Done when** | Full game completable on sample content alone. |

---

## Phase 11 — Course content → question packs

This is the **largest content job**. Code is ready; the pack makes it valuable.

### Step 11.1 — YOU provide source material

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Fuel for questions. |
| **What to do** | Paste or drop into the repo (e.g. `content/raw/`) any of: lecture outlines, slide text, study guides, learning objectives, past quiz topics, vocabulary lists. Prefer plain text or markdown. Flag must-cover modules/weeks. Note any **forbidden** spoilers if the game is used *before* an exam (usually you *want* exam-relevant facts). |
| **Done when** | Agent has enough raw text to draft ≥ 50–100 prompts. |

---

### Step 11.2 — AGENT drafts questions

| | |
|---|---|
| **Owner** | **AGENT** |
| **Purpose** | Convert notes → `{ prompt, answers[] }`. |
| **What to do** | For each topic, write category-style prompts that admit **many** short answers, e.g. “Name an intermediate of glycolysis,” not “What is 2+2?” For each prompt, list **8–30** answer aliases where possible (abbreviations, alternate names, common misspellings you want to accept). Split into modules: `data/packs/course-v1.json` or multiple pack files. Validate JSON; run a script that fails if any question has `< 3` answers. |
| **Why category style** | Matches Puffer Party’s “name an X” loop and multi-player reuse rules. |

**Prompt patterns that work well**

- Name a … (term, enzyme, drug class, landmark, formula name)  
- Give an example of …  
- Name a side effect / symptom / step / bone / cranial nerve …  

**Prompt patterns to avoid**

- Long essay answers  
- Single correct numeric calculation with no aliases  
- True/false  

| **Done when** | Pack committed; sample game using `course-v1` feels dense. |

---

### Step 11.3 — YOU spot-check

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Academic accuracy. |
| **What to do** | Skim 20 random questions. Fix wrong aliases. Add missing must-have answers. Reject ambiguous prompts. |
| **Done when** | You trust the pack enough to play with classmates. |

---

## Phase 12 — Deploy to Vercel

### Step 12.1 — Push to GitHub

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Vercel needs GitHub source. |
| **What to do** | Ensure `.env.local` is **not** tracked (`git status`). Commit app code. `git push origin main`. |
| **Done when** | GitHub shows latest commit. |

---

### Step 12.2 — Import project on Vercel (UI)

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Public HTTPS URL on Hobby. |
| **What to do** | 1. https://vercel.com/signup — sign up with **GitHub** (easiest). 2. Choose **Hobby** plan. 3. https://vercel.com/new 4. **Import** the `pipelineparty` repository (authorize GitHub access if asked). 5. Framework preset should detect **Next.js**. Root directory `.` 6. **Environment Variables** — add each (Production + Preview): `NEXT_PUBLIC_FIREBASE_API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`, and `NEXT_PUBLIC_APP_URL` (set after first deploy or update on second deploy). 7. **Deploy**. 8. Copy the production URL (e.g. `https://pipelineparty.vercel.app`). 9. Update `NEXT_PUBLIC_APP_URL` to that URL (no trailing slash) → **Redeploy**. |
| **Why redeploy** | `NEXT_PUBLIC_*` values are inlined at **build** time. |
| **Done when** | Deployment status Ready; opening the URL shows the home page. |

**Hobby reminder:** Use a repo under your **personal** GitHub user. Org repos may require Pro.

---

### Step 12.3 — AGENT fixes build failures

| | |
|---|---|
| **Owner** | **AGENT** (if build fails) |
| **Purpose** | Green production build. |
| **What to do** | Read Vercel build logs; fix TypeScript/ESLint; push. |
| **Done when** | Latest production deploy is Ready. |

---

## Phase 13 — Firebase authorized domain for production

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Anonymous Auth works on the Vercel host. |
| **What to do** | 1. Firebase console → **Authentication** → **Settings** → **Authorized domains**. 2. **Add domain**. 3. Enter **exact** hostname only, e.g. `pipelineparty.vercel.app` (no `https://`). 4. Do **not** add `vercel.app`. 5. Save. 6. Hard-refresh the live site; confirm you get a uid (Application → IndexedDB / console log). |
| **Done when** | Create room works on production, not only localhost. |

---

## Phase 14 — End-to-end verification checklist

| | |
|---|---|
| **Owner** | **YOU** |
| **Purpose** | Prove the product before inviting classmates. |

**Local (optional)** already passed in earlier phases.

**Production two-device test**

1. Browser A (Chrome): open production URL → name `Host` → Create room → copy code.  
2. Browser B (Edge/incognito or phone): open URL → name `Guest` → Join code.  
3. Both see 2 players in lobby.  
4. Guest cannot Start; Host can.  
5. Start → both see same question.  
6. Active player answers a valid alias → turn advances; used answer listed.  
7. Duplicate answer rejected.  
8. Let timer expire → life drops.  
9. Repeat until streak grants extra life (if below cap).  
10. Eliminate down to winner → end screen.  
11. Host rematch → lobby with same code.  
12. Refresh mid-lobby: still in room (anon auth persistence).  
13. Invalid code shows clear error.  

| **Done when** | All rows pass on production. |

---

## Code inventory — what the agent must write

Use this as a checklist during implementation.

### Config / repo

- [ ] `package.json` / lockfile / Next + Tailwind + TS  
- [ ] `.gitignore`, `.env.local.example`  
- [ ] `firebase.json`, `.firebaserc`, `firestore.rules`  
- [ ] `AGENTS.md` pointing at codebase snapshot  
- [ ] `PIPELINEPARTY_CODEBASE.md` (create once Phase 3+ exists; update every meaningful change)  
- [ ] `README.md` (how to run locally + link this guide)

### `lib/`

- [ ] `firebase.ts` — app, auth, db  
- [ ] `roomCode.ts` — generate / validate  
- [ ] `rooms.ts` — CRUD + subscribe + transactions  
- [ ] `normalizeAnswer.ts`  
- [ ] `validateAnswer.ts`  
- [ ] `gameEngine.ts` — pure state transitions  
- [ ] `loadPack.ts`  
- [ ] `time.ts` — deadline helpers  
- [ ] colocated unit tests

### `types/`

- [ ] `game.ts`, `content.ts`, `room.ts`

### `data/`

- [ ] `packs/sample-v1.json`  
- [ ] `packs/course-v1.json` (after Phase 11)

### `contexts/` / `hooks/`

- [ ] `AuthProvider`  
- [ ] `useRoom(code)` snapshot hook  
- [ ] `useDisplayName()` localStorage  

### `components/`

- [ ] Home: name form, create, join  
- [ ] Lobby: roster, start, copy code  
- [ ] Play: prompt, timer, input, hearts, streak bar, used answers  
- [ ] End: winner, rematch  
- [ ] `ui/*` minimal Button, TextInput, Modal if needed  

### `app/`

- [ ] `layout.tsx` — providers, fonts, toaster  
- [ ] `page.tsx` — home  
- [ ] `room/[code]/page.tsx` — lobby/play/end switch on `status`  
- [ ] `globals.css` — tokens  

### Not in V1

- [ ] `middleware.ts` auth  
- [ ] Firebase Admin / Cloud Functions  
- [ ] Email/password pages  
- [ ] Public room list  
- [ ] LLM runtime calls  

---

## What YOU vs AGENT own (summary)

| YOU | AGENT |
|---|---|
| Install Node, Git, Firebase CLI; `firebase login` | Scaffold Next app; all application code |
| Create GitHub repo; push | Firestore schema helpers; rules file content |
| Create Firebase project; Web app; anon auth; Firestore DB | Game engine + tests |
| Fill `.env.local` and Vercel env vars | Room/lobby/play/end UI |
| `firebase deploy --only firestore:rules` | Sample question pack |
| Vercel import + Hobby deploy | Generate course packs from your raw content |
| Add authorized production domain | Fix CI/build failures |
| Provide course materials; spot-check questions | Keep `PIPELINEPARTY_CODEBASE.md` updated |
| Two-browser acceptance test | |

---

## Free-tier guardrails (do not break these)

1. **No Blaze required** — do not add Cloud Functions “just because.”  
2. **No per-tick Firestore writes** for the timer — use deadlines.  
3. **Question answers live in static JSON**, not giant room docs.  
4. **Private rooms only** — no public listing queries that scan all rooms.  
5. **Delete or ignore stale rooms** so storage stays tiny.  
6. **Personal GitHub + Vercel Hobby** — avoid org-repo surprises.  
7. **Never commit** `.env.local` or service account JSON (V1 has no service account).  

---

## Risk register (known V1 tradeoffs)

| Risk | Mitigation |
|---|---|
| Client can lie about “correct” if they hack the write | Class trust; optional later: Cloud Function grader on Blaze |
| Answer pack visible in JS bundle | Accept for study game; obscurity ≠ security |
| Host disconnect mid-game | Allow any player to trigger timeout; optional host migration later |
| Anonymous uid resets if storage cleared | Player rejoins as new user; keep lobby join open until start |
| Spark quota exhaustion | Few rooms; transactional writes only on events |
| Ambiguous course questions | Spot-check phase; prefer many aliases |

---

## Immediate next actions (when you say go)

1. **YOU:** Phase 0–2 (tooling + GitHub + Firebase console).  
2. Tell agent: *“Implement Phase 3–4 of `PIPELINEPARTY_IMPLEMENTATION_GUIDE.md`.”*  
3. Continue phases in order through a sample-pack playable game.  
4. **YOU:** paste course content for Phase 11.  
5. **YOU:** Phase 12–14 deploy and verify.

---

## Appendix A — Env var cheat sheet

| Name | Where from | Local | Vercel |
|---|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase Web config | `.env.local` | Project → Settings → Environment Variables |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | same | same | same |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | same | same | same |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | same | same | same |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | same | same | same |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | same | same | same |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` locally; production URL on Vercel | same | same (redeploy after change) |

---

## Appendix B — Useful console URLs

| Thing | URL |
|---|---|
| Firebase console | https://console.firebase.google.com/ |
| Create GitHub repo | https://github.com/new |
| Vercel new project | https://vercel.com/new |
| Node LTS | https://nodejs.org/ |
| Firebase pricing (Spark vs Blaze) | https://firebase.google.com/pricing |
| Anonymous Auth docs | https://firebase.google.com/docs/auth/web/anonymous-auth |
| Firestore quickstart | https://firebase.google.com/docs/firestore/quickstart |

---

## Appendix C — Puffer Party feature map (ours vs theirs)

| Puffer Party | PipelineParty V1 |
|---|---|
| Display name | Yes |
| Avatar / streak unlocks | No |
| Rated / Quick play | No |
| Public rooms browser | No |
| Host room + join by code | Yes |
| Lives / pop on timeout | Yes |
| Rarer answers → extra heart | **No** — streak bar instead |
| No reuse on same question | Yes |
| Course-specific content | Yes (our differentiator) |
| Accounts / profiles | Anonymous only |

---

*End of guide. Update **Last updated** when phases or locked decisions change.*
