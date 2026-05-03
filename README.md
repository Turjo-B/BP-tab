# BP Tab — British Parliamentary Tournament Manager

A fully offline and Railway-deployable tournament tabulation system for British Parliamentary debate.

## Quick Start (Local)

```bash
npm run install:all   # first time only
npm run dev           # server :3001 + client :5173
```

Open **http://localhost:5173** — first visit shows the admin registration page.

## Railway Deployment

1. Push to GitHub
2. Create a new Railway project → "Deploy from GitHub repo"
3. Set environment variables in Railway dashboard:
   - `NODE_ENV=production`
   - `JWT_SECRET=<long random string>`
   - `DATABASE_PATH=/data/tab.db`  *(optional — defaults to `./db/tab.db`)*
4. Railway auto-runs `npm install && npm run build && npm start`

## Auth System

- **First visit** → `/register` — creates the admin account (one-time only)
- **Admin** can invite staff via dashboard → generates a 48-hour invite link
- **Staff** accept invite → create account → access tournament
- **Public** `/public/:tid` is always viewable without login

## CSV Import Format

**Teams:** `team_name, institution_code, speaker1_name, speaker2_name`
**Adjudicators:** `name, institution_code, score`

## BP Points: 1st=3pts · 2nd=2pts · 3rd=1pt · 4th=0pts

## Data Storage

SQLite file at `DATABASE_PATH` (default `./db/tab.db`). Back this up to preserve data.
