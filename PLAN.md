# Vocal Coach — Personal Communication Trainer

## Vision
A personal communication coach built on Rusty's actual meeting transcripts. Not generic advice — pattern analysis from real conversations with trend tracking and targeted practice.

## Architecture

### Data Pipeline
- **Source:** Krisp meeting transcripts (`~/Dropbox/Oliver Vault/03-WORK/meetings/`)
- **Processing:** Parse transcripts → extract Rusty's speaking segments → score on 5 dimensions
- **Storage:** SQLite database for scores, trends, and meeting metadata

### 5 Coaching Dimensions (established Feb 6, 2026)
1. **Time-to-Ask** — How quickly does Rusty get to the point/request?
2. **Monologue Length** — Average uninterrupted speaking duration (target: <60s chunks)
3. **Audience Tailoring** — Does the message match what matters to the listener?
4. **Closing Specificity** — Are next steps concrete with owners and dates?
5. **Small Talk Budget** — Appropriate warmup without overrun (~90s max)

### Additional Metrics
- Filler word frequency (um, uh, like, you know, right, basically)
- Talk-to-listen ratio per meeting
- Vocabulary diversity / jargon density
- Energy/enthusiasm indicators
- Repetition patterns (saying the same point multiple ways)

## Tech Stack
- **Framework:** Next.js (consistent with other Reef projects)
- **Database:** SQLite via better-sqlite3
- **AI:** Claude API for transcript analysis and roleplay
- **Charts:** Recharts for trend visualization
- **Deployment:** Local first, Vercel later

## Multi-Agent Build Plan

### Agent 1: Transcript Analyzer Engine (`analyzer`)
Build the core engine that:
- Reads Krisp transcript files (find the format first)
- Identifies speaker segments (isolate Rusty's speech)
- Scores each meeting on all 5 dimensions + additional metrics
- Outputs structured JSON per meeting
- Stores results in SQLite

### Agent 2: Dashboard UI (`dashboard`)
Build the Next.js app with:
- **Overview page:** Current scores across all 5 dimensions, trend sparklines
- **Meeting detail page:** Per-meeting breakdown with highlighted moments
- **Trends page:** Line charts showing improvement over time per dimension
- **Insights page:** AI-generated weekly coaching summary
- Responsive, clean design — dark mode

### Agent 3: Practice Mode (`practice`)
Build the interactive coaching features:
- **Replay scenarios:** Take a real meeting context, let Rusty re-do his part
- **AI roleplay:** Claude plays the other meeting participants
- **Live feedback:** Real-time scoring as Rusty practices (via browser mic + Whisper)
- **Drill mode:** Focused exercises on weakest dimension (e.g., "deliver this update in under 60 seconds")

## Phasing
- **Phase 1 (NOW):** Agent 1 + Agent 2 — analyze transcripts, build dashboard
- **Phase 2:** Agent 3 — practice mode with AI roleplay
- **Phase 3:** Pre-meeting prep ("You're about to meet Keith — here's your coaching card")
- **Phase 4:** Real-time meeting overlay (stretch goal)

## File Structure
```
vocal-coach/
├── package.json
├── next.config.js
├── src/
│   ├── app/              # Next.js app router
│   │   ├── page.tsx      # Dashboard overview
│   │   ├── meetings/     # Meeting detail views
│   │   ├── trends/       # Trend charts
│   │   ├── practice/     # Practice mode
│   │   └── api/          # API routes
│   ├── lib/
│   │   ├── analyzer.ts   # Transcript analysis engine
│   │   ├── scorer.ts     # 5-dimension scoring logic
│   │   ├── db.ts         # SQLite operations
│   │   ├── metrics.ts    # Additional metrics calculation
│   │   └── ai.ts         # Claude API integration
│   ├── components/       # React components
│   └── types/            # TypeScript types
├── scripts/
│   ├── ingest.ts         # Batch transcript ingestion
│   └── analyze.ts        # Run analysis on new transcripts
├── data/
│   └── vocal-coach.db    # SQLite database
└── PLAN.md
```
