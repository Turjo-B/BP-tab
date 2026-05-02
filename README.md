# BP Tab — British Parliamentary Tournament Manager

A fully offline, local-first tournament tabulation system for British Parliamentary debate. Runs entirely on your machine — no internet required during tournaments.

## Quick Start

```bash
# Install all dependencies (run once)
npm run install:all

# Start the app (runs both server + client)
npm run dev
```

Open **http://localhost:5173** in your browser.

Server runs on port **3001**, client on port **5173**.

## Features

- **Tournaments** — Create and manage multiple tournaments
- **Teams & Speakers** — Full CRUD, bulk CSV import
- **Adjudicators** — Score management, trainee/independent flags, CSV import
- **Institutions** — Track institutional affiliations
- **Venues** — Room management with priority ordering
- **Draw Generation** — BP power pairing with position balancing and pull-up logic
- **Adjudicator Allocation** — Auto-allocate with conflict detection (hard/soft), drag-and-drop manual override
- **Ballot Entry** — Full BP ballot with team ranks, team points, and individual speaker scores
- **Standings** — Live team and speaker standings with tiebreakers (points → wins → speaks)
- **Breaks** — Standard and AIDA (max 2/institution) break calculation with manual remark editing
- **Elimination Draws** — Seeded BP octo/quarter/semi/final bracket generation
- **Check-ins** — Per-round attendance tracking for teams and adjudicators
- **Feedback** — Adjudicator feedback with scores and comments
- **Public Results** — Clean public-facing page (no sidebar) that auto-refreshes every 30 seconds

## CSV Import Format

**Teams:**
```
team_name, institution_code, speaker1_name, speaker2_name
Alpha A, OXON, Alice Smith, Bob Jones
```

**Adjudicators:**
```
name, institution_code, score
Alice Judge, OXON, 85
```

## BP Points System

| Position | Points |
|----------|--------|
| 1st      | 3      |
| 2nd      | 2      |
| 3rd      | 1      |
| 4th      | 0      |

## Data Storage

All data is stored in `server/data/tab.db` (SQLite). Back this file up to preserve tournament data.
