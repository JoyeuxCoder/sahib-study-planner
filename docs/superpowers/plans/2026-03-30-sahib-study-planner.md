# Sahib's Study Planner — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a mobile-first PWA for GCSE revision planning with subject management, daily block scheduling, progress tracking, and a soft pink & white theme.

**Architecture:** Next.js 14 App Router with Turso SQLite for persistence, bcrypt password hashing with JWT sessions. Four-tab mobile layout (Today, Progress, Subjects, Settings). API routes handle all data operations; React client components render the UI.

**Tech Stack:** Next.js 14, Tailwind CSS, Turso (libSQL), bcrypt, jose (JWT), next-pwa

**Spec:** `docs/superpowers/specs/2026-03-30-sahib-study-planner-design.md`

---

## File Structure

```
sahib-study-planner/
├── package.json
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
├── .env.local                        # TURSO_URL, TURSO_AUTH_TOKEN, JWT_SECRET
├── public/
│   ├── manifest.json                 # PWA manifest
│   └── icon-192.png / icon-512.png   # App icons
├── src/
│   ├── middleware.ts                  # Next.js middleware — redirect unauthenticated to /login
│   ├── app/
│   │   ├── layout.tsx                # Root layout — pink gradient bg, system font
│   │   ├── page.tsx                  # Entry — redirects to /today or /login
│   │   ├── globals.css               # Tailwind imports + custom theme vars
│   │   ├── (authenticated)/
│   │   │   ├── layout.tsx            # Layout with BottomNav (wraps today/progress/subjects/settings)
│   │   │   ├── today/
│   │   │   │   └── page.tsx
│   │   │   ├── progress/
│   │   │   │   └── page.tsx
│   │   │   ├── subjects/
│   │   │   │   └── page.tsx
│   │   │   └── settings/
│   │   │       └── page.tsx
│   │   ├── login/
│   │   │   └── page.tsx              # Password gate + first-time setup
│   │   ├── setup/
│   │   │   └── page.tsx              # First-time setup wizard (subjects, settings)
│   │   └── api/
│   │       ├── auth/
│   │       │   ├── setup/route.ts    # POST — set initial password
│   │       │   ├── login/route.ts    # POST — verify password
│   │       │   └── password/route.ts # PUT — change password
│   │       ├── subjects/
│   │       │   ├── route.ts          # GET list, POST create
│   │       │   └── [id]/route.ts     # PUT update, DELETE remove
│   │       ├── blocks/
│   │       │   ├── route.ts          # GET by date/range
│   │       │   ├── generate/route.ts # POST — generate schedule
│   │       │   └── [id]/route.ts     # PUT complete/notes, DELETE
│   │       ├── stats/route.ts        # GET streak + completion stats
│   │       ├── settings/route.ts     # GET + PUT settings
│   │       └── reset/route.ts        # POST — reset all data
│   ├── lib/
│   │   ├── db.ts                     # Turso client + schema init
│   │   ├── auth.ts                   # Password hashing + JWT helpers
│   │   ├── middleware.ts             # Auth check for API routes
│   │   ├── recommendations.ts        # Block allocation algorithm
│   │   ├── schedule.ts               # Block generation logic (time slots)
│   │   └── quotes.ts                 # Hardcoded motivational quotes array
│   └── components/
│       ├── BottomNav.tsx             # 4-tab navigation bar
│       ├── StatsRow.tsx              # 3 stat cards (done today, weekly, on track)
│       ├── BlockCard.tsx             # Single block with tick/untick
│       ├── SubjectCard.tsx           # Subject with stars + block adjustment
│       ├── ProgressBar.tsx           # Per-subject progress bar
│       ├── StarRating.tsx            # 1-5 star selector
│       └── ConfirmDialog.tsx         # Reusable confirmation modal
├── __tests__/
│   ├── lib/
│   │   ├── auth.test.ts              # Auth helper tests
│   │   ├── recommendations.test.ts   # Algorithm tests
│   │   └── schedule.test.ts          # Schedule generation tests
│   └── api/
│       ├── auth.test.ts              # Auth endpoint tests
│       ├── subjects.test.ts          # Subject CRUD tests
│       └── blocks.test.ts            # Block CRUD + generation tests
```

---

## Task 1: Project Scaffolding & Database

**Files:**
- Create: `package.json`, `next.config.js`, `tailwind.config.js`, `tsconfig.json`, `.env.local`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/lib/db.ts`

- [ ] **Step 1: Initialise Next.js project**

```bash
cd "C:/Users/dalvi/Desktop/Sahib Study Planner"
npx create-next-app@14 . --typescript --tailwind --eslint --app --src-dir --no-import-alias
```

- [ ] **Step 2: Install dependencies**

```bash
npm install @libsql/client bcryptjs jose uuid
npm install -D @types/bcryptjs @types/uuid vitest
```

- [ ] **Step 3: Create `.env.local`**

```env
TURSO_DATABASE_URL=file:local.db
TURSO_AUTH_TOKEN=
JWT_SECRET=sahib-study-planner-secret-change-me
```

This uses a local SQLite file for development. Turso cloud URL for production.

- [ ] **Step 4: Create database client and schema — `src/lib/db.ts`**

```typescript
import { createClient } from "@libsql/client";

const db = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:local.db",
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});

export async function initDb() {
  await db.batch([
    `CREATE TABLE IF NOT EXISTS user (
      id INTEGER PRIMARY KEY DEFAULT 1,
      password_hash TEXT NOT NULL,
      block_duration_minutes INTEGER DEFAULT 150,
      daily_block_count INTEGER DEFAULT 4,
      study_start_time TEXT DEFAULT '09:00',
      break_duration_minutes INTEGER DEFAULT 30,
      exam_start_date TEXT,
      setup_complete INTEGER DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS subject (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      confidence INTEGER NOT NULL DEFAULT 3,
      manual_block_adjustment INTEGER DEFAULT 0,
      colour TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS block (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subject(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      completed_at TEXT,
      notes TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS streak (
      id INTEGER PRIMARY KEY DEFAULT 1,
      current INTEGER DEFAULT 0,
      longest INTEGER DEFAULT 0,
      last_completed_date TEXT
    )`,
    `INSERT OR IGNORE INTO streak (id, current, longest) VALUES (1, 0, 0)`,
  ]);
}

export default db;

// Call initDb() eagerly on module load
initDb().catch(console.error);
```

- [ ] **Step 5: Configure Tailwind theme — `tailwind.config.ts`**

Extend the default config with custom pink theme colours:

```typescript
// Add to theme.extend.colors:
colors: {
  pink: {
    bg: '#fff0f5',
    'bg-dark': '#fce4ec',
    accent: '#d4548a',
    secondary: '#f4a0c0',
    border: '#f5d5e0',
  },
  plum: {
    DEFAULT: '#4a3040',
    muted: '#b8899a',
  },
  success: '#a8d8b9',
}
```

- [ ] **Step 6: Set up root layout with pink theme — `src/app/layout.tsx`**

Root layout with blush gradient background, system font stack, viewport meta for mobile. Import globals.css with Tailwind.

- [ ] **Step 7: Set up `globals.css`**

Tailwind directives plus:
```css
body {
  background: linear-gradient(135deg, #fff0f5, #fce4ec);
  min-height: 100vh;
}
```

- [ ] **Step 8: Create placeholder `src/app/page.tsx`**

Simple redirect logic: check if setup complete → redirect to `/today` or `/login`.

- [ ] **Step 9: Verify dev server starts**

```bash
npm run dev
```

Expected: App runs at localhost:3000 with pink gradient background.

- [ ] **Step 10: Commit**

```bash
git init
echo "node_modules\n.next\n.env.local\nlocal.db" > .gitignore
git add -A
git commit -m "feat: project scaffolding with Next.js, Tailwind, Turso DB schema"
```

---

## Task 2: Auth System (Password Gate + JWT Sessions)

**Files:**
- Create: `src/lib/auth.ts`, `src/lib/middleware.ts`, `src/app/api/auth/setup/route.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/password/route.ts`, `src/app/login/page.tsx`
- Test: `__tests__/api/auth.test.ts`

- [ ] **Step 1: Write auth helper tests — `__tests__/lib/auth.test.ts`**

Test `hashPassword`, `verifyPassword`, `createToken`, `verifyToken`.

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run __tests__/lib/auth.test.ts
```

- [ ] **Step 3: Implement auth helpers — `src/lib/auth.ts`**

```typescript
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.JWT_SECRET || "dev-secret");

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createToken(): Promise<string> {
  return new SignJWT({ authenticated: true })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(secret);
}

export async function verifyToken(token: string): Promise<boolean> {
  try {
    await jwtVerify(token, secret);
    return true;
  } catch {
    return false;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

- [ ] **Step 5: Implement auth middleware — `src/lib/middleware.ts`**

Reads `session` cookie, verifies JWT. Returns 401 if invalid. Export `withAuth` wrapper for API routes.

- [ ] **Step 6: Implement API routes**

- `POST /api/auth/setup` — accepts `{ password }`, hashes it, inserts into user table. Returns 200 + sets session cookie. Fails if user already exists.
- `POST /api/auth/login` — accepts `{ password }`, verifies against hash. Returns 200 + sets session cookie on success, 401 on failure.
- `PUT /api/auth/password` — accepts `{ currentPassword, newPassword }`, verifies current, updates hash.

- [ ] **Step 7: Build login page — `src/app/login/page.tsx`**

Client component with:
- Full-screen centred card on pink gradient
- "Sahib's Study Planner" title in rose pink
- Password input field
- Submit button
- If no user exists yet, show "Create Password" mode
- On success, redirect to `/setup` (if first time) or `/today`

- [ ] **Step 8: Create Next.js route middleware — `src/middleware.ts`**

Protects page routes. Checks for `session` cookie with valid JWT. If invalid/missing, redirects to `/login`. Excludes `/login`, `/api/*`, and static files from protection.

```typescript
import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.JWT_SECRET || "dev-secret");
const PUBLIC_PATHS = ["/login", "/api"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p)) || pathname === "/") {
    return NextResponse.next();
  }
  const token = req.cookies.get("session")?.value;
  if (!token) return NextResponse.redirect(new URL("/login", req.url));
  try {
    await jwtVerify(token, secret);
    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon-.*).*)"] };
```

- [ ] **Step 9: Test login flow manually**

```bash
npm run dev
```

Visit localhost:3000 → should see password gate. Set password → should redirect.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: auth system — password gate, JWT sessions, route middleware, login page"
```

---

## Task 3: Core Library — Recommendations & Schedule Generation

**Files:**
- Create: `src/lib/recommendations.ts`, `src/lib/schedule.ts`, `src/lib/quotes.ts`
- Test: `__tests__/lib/recommendations.test.ts`, `__tests__/lib/schedule.test.ts`

- [ ] **Step 1: Write recommendation algorithm tests**

```typescript
// __tests__/lib/recommendations.test.ts
import { calculateRecommendedBlocks } from "@/lib/recommendations";

test("weaker subjects get more blocks", () => {
  const subjects = [
    { id: "1", confidence: 1 }, // weight 5
    { id: "2", confidence: 3 }, // weight 3
    { id: "3", confidence: 5 }, // weight 1
  ];
  const result = calculateRecommendedBlocks(subjects, 30);
  // 5/9*30=17, 3/9*30=10, 1/9*30=3
  expect(result["1"]).toBe(17);
  expect(result["2"]).toBe(10);
  expect(result["3"]).toBe(3);
});

test("single subject gets all blocks", () => {
  const subjects = [{ id: "1", confidence: 3 }];
  const result = calculateRecommendedBlocks(subjects, 20);
  expect(result["1"]).toBe(20);
});

test("empty subjects returns empty", () => {
  const result = calculateRecommendedBlocks([], 20);
  expect(result).toEqual({});
});
```

- [ ] **Step 2: Run tests to verify they fail**

- [ ] **Step 3: Implement recommendation algorithm — `src/lib/recommendations.ts`**

```typescript
const CONFIDENCE_WEIGHTS: Record<number, number> = {
  1: 5, 2: 4, 3: 3, 4: 2, 5: 1,
};

export function calculateRecommendedBlocks(
  subjects: { id: string; confidence: number }[],
  totalWeeklyBlocks: number
): Record<string, number> {
  if (subjects.length === 0) return {};

  const totalWeight = subjects.reduce(
    (sum, s) => sum + (CONFIDENCE_WEIGHTS[s.confidence] || 3), 0
  );

  const result: Record<string, number> = {};
  subjects.forEach((s) => {
    const weight = CONFIDENCE_WEIGHTS[s.confidence] || 3;
    result[s.id] = Math.round((weight / totalWeight) * totalWeeklyBlocks);
  });

  return result;
}
```

- [ ] **Step 4: Run tests to verify they pass**

- [ ] **Step 5: Write schedule generation tests — `__tests__/lib/schedule.test.ts`**

Test that `generateDayBlocks` creates correct number of blocks with correct times based on start time, block duration, and break duration.

- [ ] **Step 6: Implement schedule generation — `src/lib/schedule.ts`**

```typescript
import { v4 as uuid } from "uuid";

interface ScheduleConfig {
  studyStartTime: string; // "09:00"
  blockDurationMinutes: number; // 150
  breakDurationMinutes: number; // 30
}

interface SubjectAllocation {
  subjectId: string;
  blocksPerDay: number; // pre-computed from weekly / 7
}

export function generateDayBlocks(
  date: string,
  allocations: SubjectAllocation[],
  config: ScheduleConfig
): { id: string; subject_id: string; date: string; start_time: string; end_time: string }[] {
  const blocks: any[] = [];
  let currentMinutes = timeToMinutes(config.studyStartTime);

  // Interleave subjects for variety (round-robin across subjects)
  const remaining = allocations.map((a) => ({ ...a }));
  const subjectQueue: string[] = [];
  while (remaining.some((r) => r.blocksPerDay > 0)) {
    for (const r of remaining) {
      if (r.blocksPerDay > 0) {
        subjectQueue.push(r.subjectId);
        r.blocksPerDay--;
      }
    }
  }

  for (const subjectId of subjectQueue) {
    const startTime = minutesToTime(currentMinutes);
    const endTime = minutesToTime(currentMinutes + config.blockDurationMinutes);
    blocks.push({
      id: uuid(),
      subject_id: subjectId,
      date,
      start_time: startTime,
      end_time: endTime,
    });
    currentMinutes += config.blockDurationMinutes + config.breakDurationMinutes;
  }

  return blocks;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}
```

- [ ] **Step 7: Run tests to verify they pass**

- [ ] **Step 8: Create quotes array — `src/lib/quotes.ts`**

Hardcoded array of ~30 motivational study quotes. Export `getQuoteOfTheDay()` that picks one based on the date.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: recommendation algorithm, schedule generation, motivational quotes"
```

---

## Task 4: API Routes — Subjects, Blocks, Stats, Settings

**Files:**
- Create: `src/app/api/subjects/route.ts`, `src/app/api/subjects/[id]/route.ts`, `src/app/api/blocks/route.ts`, `src/app/api/blocks/generate/route.ts`, `src/app/api/blocks/[id]/route.ts`, `src/app/api/stats/route.ts`, `src/app/api/settings/route.ts`, `src/app/api/reset/route.ts`

- [ ] **Step 1: Implement subjects API — `src/app/api/subjects/route.ts`**

- `GET` — returns all subjects ordered by confidence ASC (weakest first)
- `POST` — accepts `{ name, confidence }`, auto-assigns colour from palette round-robin, creates subject

- [ ] **Step 2: Implement subject CRUD — `src/app/api/subjects/[id]/route.ts`**

- `PUT` — updates name, confidence, manual_block_adjustment
- `DELETE` — deletes subject and cascading blocks

- [ ] **Step 3: Implement blocks API — `src/app/api/blocks/route.ts`**

- `GET ?date=YYYY-MM-DD` — returns blocks for that day, joined with subject name/colour
- `GET ?from=YYYY-MM-DD&to=YYYY-MM-DD` — returns blocks in range for progress view

- [ ] **Step 4: Implement block generation — `src/app/api/blocks/generate/route.ts`**

- `POST { startDate, endDate }` — uses recommendations + schedule lib to generate blocks for date range
- Deletes future incomplete blocks before regenerating
- Preserves completed blocks

- [ ] **Step 5: Implement block update/delete — `src/app/api/blocks/[id]/route.ts`**

- `PUT` — toggle completed, update notes, set completed_at timestamp. **Streak logic:** after toggling completion, check if all blocks for that date are now complete. If yes, update streak table: if `last_completed_date` is yesterday, increment `current`; if it's today already, no change; otherwise reset `current` to 1. Update `longest` if `current` exceeds it. Set `last_completed_date` to today. If un-completing a block, recalculate: if the day is no longer fully complete and it was `last_completed_date`, decrement `current`.
- `DELETE` — remove a block

- [ ] **Step 6: Implement stats API — `src/app/api/stats/route.ts`**

- `GET` — returns: blocks completed today, blocks planned today, weekly total completed, weekly total planned, streak (current + longest), exam countdown days

- [ ] **Step 7: Implement settings API — `src/app/api/settings/route.ts`**

- `GET` — returns user settings
- `PUT` — updates settings fields

- [ ] **Step 8: Implement reset API — `src/app/api/reset/route.ts`**

- `POST { password }` — verifies password, then drops all subjects, blocks, streak. Keeps user row.

- [ ] **Step 9: Test all endpoints manually with curl or browser dev tools**

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: all API routes — subjects, blocks, stats, settings, reset"
```

---

## Task 5: Shared UI Components

**Files:**
- Create: `src/components/BottomNav.tsx`, `src/components/StatsRow.tsx`, `src/components/BlockCard.tsx`, `src/components/SubjectCard.tsx`, `src/components/ProgressBar.tsx`, `src/components/StarRating.tsx`, `src/components/ConfirmDialog.tsx`

- [ ] **Step 1: Build BottomNav — `src/components/BottomNav.tsx`**

Client component. Fixed bottom bar with 4 icons + labels: Today (🏠), Progress (📊), Subjects (📚), Settings (⚙️). Active tab highlighted in rose pink (#d4548a). White background, top border in pink-border. Uses `usePathname()` for active state.

- [ ] **Step 2: Build StatsRow — `src/components/StatsRow.tsx`**

3 white cards in a flex row. Each shows a number + label. Props: `{ doneToday, totalToday, weeklyTotal, percentOnTrack }`. White cards with pink shadow, rounded 12px.

- [ ] **Step 3: Build BlockCard — `src/components/BlockCard.tsx`**

White rounded card. Shows subject name, time range, subject colour dot. Left border: green if completed, pink if pending. Tap toggles completion with a subtle checkmark animation (CSS transition). Props: `{ block, onToggle, onNotesUpdate }`.

- [ ] **Step 4: Build StarRating — `src/components/StarRating.tsx`**

5 tappable stars. Filled stars in gold/pink, empty in grey. Props: `{ value, onChange }`.

- [ ] **Step 5: Build SubjectCard — `src/components/SubjectCard.tsx`**

White card showing subject name, colour dot, StarRating, recommended blocks, +/- buttons for manual adjustment. Props: `{ subject, onUpdate, onDelete }`.

- [ ] **Step 6: Build ProgressBar — `src/components/ProgressBar.tsx`**

Horizontal bar showing completed/total. Subject colour for fill. Label with subject name + stars + "X/Y blocks". Props: `{ subject, completed, total }`.

- [ ] **Step 7: Build ConfirmDialog — `src/components/ConfirmDialog.tsx`**

Modal overlay with message, confirm + cancel buttons. Pink accent on confirm. Props: `{ open, message, onConfirm, onCancel }`.

- [ ] **Step 8: Verify components render in isolation**

Temporarily render each component on a test page to verify styling.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: shared UI components — nav, stats, cards, stars, progress bars"
```

---

## Task 6: Setup Wizard

**Files:**
- Create: `src/app/setup/page.tsx`

- [ ] **Step 1: Build multi-step setup wizard — `src/app/setup/page.tsx`**

Client component with steps:

**Step 1 — Add Subjects:** Form to add subjects one by one. Each with name input + StarRating for confidence. Shows added subjects as cards below. "Add another" button. "Next" when at least 1 subject added.

**Step 2 — Configure Schedule:** Number input for daily block count (default 4). Time picker for study start time (default 09:00). Number input for break duration (default 30 min). Date picker for exam start date.

**Step 3 — Review Recommendations:** Shows each subject with recommended blocks/week (from algorithm). +/- buttons to manually adjust. Shows total blocks per week. "Start Planning" button.

On complete:
- POST each subject to `/api/subjects`
- PUT settings to `/api/settings`
- POST to `/api/blocks/generate` for next 2 weeks
- Mark setup_complete = 1
- Redirect to `/today`

- [ ] **Step 2: Style with pink theme**

Blush gradient bg, white card steps, rose pink buttons and headings, progress dots at top showing which step.

- [ ] **Step 3: Test the full setup flow**

```bash
npm run dev
```

Create password → add 3 subjects → configure schedule → review recommendations → start.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: setup wizard — subjects, schedule config, recommendations review"
```

---

## Task 7: Today Tab

**Files:**
- Create: `src/app/(authenticated)/today/page.tsx`, `src/app/(authenticated)/layout.tsx`

- [ ] **Step 1: Build Today page — `src/app/today/page.tsx`**

Client component that:
- Fetches `/api/blocks?date=today` and `/api/stats`
- Shows header: "Sahib's Study Planner" + formatted date + "X blocks today"
- Shows motivational quote from `getQuoteOfTheDay()`
- StatsRow with done today / weekly total / % on track
- Streak counter: "🔥 X days in a row!"
- Exam countdown: "📅 X days until exams"
- List of BlockCards for today, ordered by start_time
- Tapping a block calls `PUT /api/blocks/[id]` to toggle completion
- Tapping a completed block shows a text input for notes

- [ ] **Step 2: Add empty state**

When no blocks for today, show friendly message: "No blocks scheduled for today! Head to Subjects to set up your revision plan."

- [ ] **Step 3: Create authenticated layout — `src/app/(authenticated)/layout.tsx`**

Create a route group layout that wraps Today, Progress, Subjects, and Settings pages with the BottomNav component. Add `pb-20` padding to content so it doesn't overlap the fixed nav. Login and Setup pages are outside this group and do NOT get the BottomNav. Move tab page files into `src/app/(authenticated)/` directory.

- [ ] **Step 4: Test the full Today flow**

Complete setup → verify Today shows scheduled blocks → tap to complete → verify stats update.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: Today tab — daily blocks, stats, streak, exam countdown"
```

---

## Task 8: Progress Tab

**Files:**
- Create: `src/app/(authenticated)/progress/page.tsx`

- [ ] **Step 1: Build Progress page — `src/app/progress/page.tsx`**

Client component that:
- Has a toggle bar: Week | 2 Weeks | Month (default Week)
- Fetches `/api/blocks?from=X&to=Y` based on selected period
- Groups blocks by subject
- For each subject, renders a ProgressBar showing completed/total
- Shows confidence stars next to subject name
- Colour-coded by subject colour
- Overall completion percentage at the bottom as a large number
- Motivational message: "You're doing great!" if >= 70%, "Keep going!" otherwise

- [ ] **Step 2: Test with sample data**

Complete some blocks in Today tab, then switch to Progress. Verify bars reflect actual data across the selected period.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: Progress tab — per-subject bars, time period toggle"
```

---

## Task 9: Subjects Tab

**Files:**
- Create: `src/app/(authenticated)/subjects/page.tsx`

- [ ] **Step 1: Build Subjects page — `src/app/subjects/page.tsx`**

Client component that:
- Fetches `/api/subjects`
- Renders a SubjectCard for each subject
- Each card shows: colour dot, name, StarRating (editable), recommended blocks/week, manual adjustment +/- buttons
- Changing confidence or adjustment calls `PUT /api/subjects/[id]`
- Shows ConfirmDialog when changing settings: "This will regenerate your schedule from tomorrow. Today's blocks won't change."
- On confirm, calls `POST /api/blocks/generate` to regenerate future blocks
- "Add Subject" floating button at bottom
- Add subject form: name input + StarRating, appears as a modal/card
- Swipe-to-delete on subject cards (or delete icon button for simplicity)

- [ ] **Step 2: Test subject management**

Add a subject, change confidence, verify block count changes. Delete a subject, verify it's removed.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: Subjects tab — CRUD, confidence rating, block adjustments"
```

---

## Task 10: Settings Tab

**Files:**
- Create: `src/app/(authenticated)/settings/page.tsx`

- [ ] **Step 1: Build Settings page — `src/app/settings/page.tsx`**

Client component with form fields:
- **Change Password** section: current password + new password fields, submit button. Calls `PUT /api/auth/password`.
- **Schedule Settings:** block duration (number input, minutes), daily block count, study start time (time input), break duration
- **Exam Date:** date picker for exam_start_date
- **Save Settings** button: calls `PUT /api/settings`, shows ConfirmDialog about regeneration if schedule-affecting settings changed
- **Reset All Data** button: red/danger styled, shows ConfirmDialog, requires password entry. Calls `POST /api/reset`.

- [ ] **Step 2: Test settings changes**

Change block duration → verify future blocks regenerated with new times. Change password → log out → log in with new password.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: Settings tab — password, schedule config, reset"
```

---

## Task 11: PWA Setup & Final Polish

**Files:**
- Create: `public/manifest.json`, `public/icon-192.png`, `public/icon-512.png`
- Modify: `next.config.js`

- [ ] **Step 1: Install next-pwa**

```bash
npm install next-pwa
```

- [ ] **Step 2: Configure next.config.js for PWA**

```javascript
const withPWA = require("next-pwa")({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
});

module.exports = withPWA({
  // existing config
});
```

- [ ] **Step 3: Create PWA manifest — `public/manifest.json`**

```json
{
  "name": "Sahib's Study Planner",
  "short_name": "Study Planner",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#fff0f5",
  "theme_color": "#d4548a",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

- [ ] **Step 4: Generate simple app icons**

Create simple pink circle icons with "S" letter for 192x192 and 512x512.

- [ ] **Step 5: Add meta tags to layout.tsx**

Add PWA meta tags: `<link rel="manifest">`, theme-color, apple-touch-icon, viewport.

- [ ] **Step 6: Final UI polish pass**

- Verify all pages have consistent pink theme
- Check mobile responsiveness (max-width container, proper padding)
- Verify BottomNav works on all tab pages
- Add loading states for API calls
- Add error handling for failed requests

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: PWA setup, app icons, final polish"
```

---

## Task 12: End-to-End Verification

- [ ] **Step 1: Full setup flow test**

Fresh state → set password → add 3+ subjects with varying confidence → configure schedule → verify recommendations → start planning.

- [ ] **Step 2: Daily use test**

Today tab → blocks appear in time order → tap to complete → stats update → add notes to completed block.

- [ ] **Step 3: Progress test**

Switch to Progress tab → toggle week/2-week/month → verify bars reflect completion data.

- [ ] **Step 4: Subject management test**

Add a new subject → change confidence on existing → verify regeneration prompt → confirm → verify future blocks updated.

- [ ] **Step 5: Settings test**

Change password → log out → log in with new password. Change block duration → verify regeneration.

- [ ] **Step 6: Persistence test**

Clear browser cache → reopen app → verify password required → verify data intact after login.

- [ ] **Step 7: Mobile test**

Open on phone browser → verify responsive layout → install as PWA → verify standalone mode.

- [ ] **Step 8: Wrong password test**

Enter incorrect password → verify clear error message.

- [ ] **Step 9: Empty state test**

Reset all data → verify helpful empty state on Today tab.

- [ ] **Step 10: Final commit**

```bash
git add -A
git commit -m "chore: end-to-end verification complete"
```
