# Sahib's Study Planner — Design Spec

## Context

Sahib is in her 2-week GCSE holiday break before exams. She needs a tool to plan and track her revision, prioritising weaker subjects. The app should be mobile-first, accessible from any device via a URL, and feel personal and motivating with a soft pink & white aesthetic.

## Overview

A **Next.js PWA** deployed on **Vercel** with a server-side database (Vercel KV or Turso SQLite). Simple password protection. Soft pink & white theme. Four-tab mobile layout.

## App Structure

### Bottom Navigation — 4 Tabs

| Tab | Purpose |
|-----|---------|
| **Today** | Daily schedule — blocks with times, tick to complete, stats at top |
| **Progress** | Dashboard — per-subject progress bars, toggle week/2-week/month view |
| **Subjects** | Add/edit/remove subjects, confidence rating (1-5 stars), block targets |
| **Settings** | Password management, block duration (default 2.5hrs), daily block count |

## Screens

### 1. Password Gate
- Full-screen password input on first visit
- Password set during first-time setup, stored as a hash server-side
- Session persisted via cookie/token so she doesn't re-enter every time

### 2. First-Time Setup Flow
1. Set password
2. Add subjects with confidence rating (1-5 stars)
3. Set daily block count (e.g. 4 blocks per day)
4. Set exam start date (for countdown feature)
5. App recommends block allocation per subject based on confidence
6. User can manually adjust block counts per subject beyond recommendations
7. Set preferred study times (start time, breaks between blocks)

### 3. Today Tab (Home)
- **Header:** "Sahib's Study Planner" + date + "X blocks today"
- **Stats row:** 3 cards — Blocks done today, Weekly total, % On Track
- **Block list:** Ordered by scheduled time, each showing:
  - Subject name
  - Time range (e.g. "9:00 – 11:30")
  - Tap to mark complete (checkmark animation)
  - Completed blocks show green left border + tick
  - Pending blocks show pink left border + empty circle
- **Streak counter:** "X days in a row!" below stats
- **Exam countdown:** "X days until exams" subtle badge

### 4. Progress Tab
- **Time period toggle:** Week | 2 Weeks | Month
- **Per-subject progress bars:**
  - Subject name + confidence stars
  - Bar showing completed/planned blocks
  - Colour-coded by subject
- **Overall completion percentage** at the bottom
- **Motivational messaging** when on track or ahead

### 5. Subjects Tab
- List of subjects, each showing:
  - Subject name
  - Confidence rating (1-5 stars, tappable to change)
  - Recommended blocks per week
  - Manual override: +/- buttons to adjust beyond recommendation
- **Add Subject** button at bottom
- **Swipe to delete** a subject

### 6. Settings Tab
- Change password
- Block duration (default 2.5 hours, adjustable)
- Daily block count
- Study start time
- Break duration between blocks
- Exam start date
- Reset all data (with confirmation)

## Smart Recommendation Algorithm

Distributes weekly blocks across subjects inversely proportional to confidence:

| Confidence | Weight (unitless) | Relative priority |
|------------|-------------------|-------------------|
| 1 star | 5 | Most blocks |
| 2 stars | 4 | |
| 3 stars | 3 | |
| 4 stars | 2 | |
| 5 stars | 1 | Fewest blocks |

Formula: `subject_blocks = round((subject_weight / sum_of_all_subject_weights) * total_weekly_blocks)`

Example: 3 subjects (Maths=1star, English=3stars, History=5stars), 30 blocks/week → weights 5+3+1=9 → Maths gets round(5/9 * 30) = 17, English gets 10, History gets 3.

User can then manually add or remove blocks per subject beyond this recommendation.

### Block Regeneration Behaviour

When settings change mid-week (new subject added, confidence changed, daily block count updated):
- **Past blocks** (today and earlier) are never modified — completed data is preserved
- **Future blocks** (tomorrow onwards) are regenerated based on new settings
- A confirmation prompt warns: "This will regenerate your schedule from tomorrow. Today's blocks won't change."

## Additional Features

- **Streak counter** — consecutive days with all blocks completed
- **Exam countdown** — configurable exam start date, shown on Today tab
- **Notes per block** — tap a completed block to add notes on what was covered
- **Daily motivational quote** — small rotating quote on Today screen, sourced from a hardcoded array of ~30 study/motivation quotes

## Visual Design

- **Theme:** Soft pink & white (blush gradient background #fff0f5 → #fce4ec)
- **Cards:** White with subtle pink shadow, rounded corners (12px)
- **Accent colour:** Rose pink (#d4548a) for headings and active states
- **Secondary:** Soft pink (#f4a0c0) for secondary elements
- **Success:** Gentle green (#a8d8b9) for completed items
- **Text:** Dark plum (#4a3040) for primary, muted rose (#b8899a) for secondary
- **Typography:** System font stack, clean and readable
- **Border radius:** Generous (10-20px) for a soft, friendly feel
- **Animations:** Subtle — checkmark on completion, smooth tab transitions

## Tech Stack

| Component | Choice | Reason |
|-----------|--------|--------|
| Framework | Next.js 14 (App Router) | React-based, API routes built in, Vercel deploy |
| Styling | Tailwind CSS | Rapid styling, easy theme customisation |
| Database | Vercel KV or Turso SQLite | Free tier, lightweight, server-side persistence |
| Auth | Simple password hash (bcrypt) | Single user, no need for full auth system |
| Session | HTTP-only cookie with JWT | Secure, persistent login |
| PWA | next-pwa | Installable on phone, view cached data offline |
| Deploy | Vercel | Free, automatic from git push |

## Data Model

```
User {
  password_hash: string
  settings: {
    block_duration_minutes: number (default 150)
    daily_block_count: number
    study_start_time: string (e.g. "09:00")
    break_duration_minutes: number (default 30)
    exam_start_date: string (ISO date)
  }
}

Subject {
  id: string (uuid)
  name: string
  confidence: number (1-5)
  recommended_blocks_per_week: number (computed)
  manual_block_adjustment: number (default 0, can be +/-)
  colour: string (auto-assigned round-robin from palette: #e8729a, #7c83ff, #a8d8b9, #f4a0c0, #ffb74d, #80cbc4, #ce93d8, #90a4ae)
  created_at: timestamp
}

Block {
  id: string (uuid)
  subject_id: string (FK)
  date: string (ISO date)
  start_time: string (e.g. "09:00")
  end_time: string (e.g. "11:30")
  completed: boolean
  completed_at: timestamp | null
  notes: string | null
}

Streak {
  current: number
  longest: number
  last_completed_date: string (ISO date)
}
```

## API Routes

| Method | Route | Purpose |
|--------|-------|---------|
| POST | /api/auth/setup | Set initial password |
| POST | /api/auth/login | Verify password, return session |
| PUT | /api/auth/password | Change password (requires current password) |
| GET | /api/subjects | List all subjects |
| POST | /api/subjects | Add a subject |
| PUT | /api/subjects/[id] | Update subject (confidence, blocks) |
| DELETE | /api/subjects/[id] | Remove a subject |
| GET | /api/blocks?date=X | Get blocks for a date |
| GET | /api/blocks?from=X&to=Y | Get blocks for a date range (progress view) |
| POST | /api/blocks/generate | Generate blocks for a week based on subject config |
| PUT | /api/blocks/[id] | Update block (complete, add notes) |
| DELETE | /api/blocks/[id] | Delete a block |
| POST | /api/reset | Reset all data (requires password confirmation) |
| GET | /api/stats | Get streak, completion stats |
| GET | /api/settings | Get user settings |
| PUT | /api/settings | Update settings |

## Verification Plan

1. **Setup flow:** Open app → set password → add 3+ subjects with varying confidence → verify block recommendations make sense
2. **Daily use:** View Today tab → verify blocks appear in time order → tap to complete → verify stats update
3. **Progress:** Switch to Progress tab → toggle week/2-week/month → verify bars reflect actual completion
4. **Cross-device:** Open on phone browser and laptop → verify same data appears
5. **PWA:** Install on phone → verify it opens as standalone app
6. **Password:** Close and reopen → verify password is required → verify correct password grants access
7. **Persistence:** Complete some blocks → clear browser cache → reopen → verify data is still there (server-side)
8. **Wrong password:** Enter incorrect password → verify rejection with clear error message
9. **Empty state:** Open app with no subjects → verify helpful empty state prompting setup
10. **Regeneration:** Change a subject's confidence mid-week → verify future blocks update, past blocks preserved
