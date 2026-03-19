# Vocal Coach Transcript Analyzer Engine

A complete transcript analysis system for personal vocal coaching insights.

## ✅ Status: COMPLETE & WORKING

Successfully analyzed **173 meetings** from Rusty's Krisp transcript collection.

## 🎯 Vocal Coaching Dimensions (1-10 scale)

### Current Average Scores:
1. **Time-to-Ask (efficiency)**: 7.8/10 - Gets to point quickly ✅
2. **Monologue Length (conciseness)**: 6.0/10 - Reasonable turn lengths
3. **Audience Tailoring (relevance)**: 3.2/10 - Needs more "you" language 📈
4. **Closing Specificity (actionability)**: 3.8/10 - Could be more specific 📈
5. **Small Talk Budget (warmth efficiency)**: 3.4/10 - Balance needs work 📈

## 📊 Sample Analysis

**Example Meeting:** `2026-02-23-1533-03-33-pm-microsoft-teams-meeting`
- **Duration:** 16 minutes, solo meeting
- **Filler Words:** 98 total (um, uh, like, you know, etc.)
- **Talk Ratio:** 41% speaking time
- **Vocabulary Diversity:** 0.28
- **Average Turn Length:** 47 words

**Coaching Evidence:**
- Time-to-Ask: First question at position 5/27 (15% through meeting) = 8/10
- Audience Tailoring: Only 35 "you" references in 1,275 words (2.75%) = 4/10
- Small Talk: No warmth detected in opening = 3/10

## 🚀 Usage

### Initial Ingestion
```bash
npm install
npx tsx scripts/ingest.ts
```
- Processes all transcripts in `~/Dropbox/Oliver Vault/03-WORK/meetings/processed/`
- Stores results in SQLite database at `data/vocal-coach.db`
- Idempotent: skips already-processed files

### Query Results
```bash
npx tsx scripts/query-results.ts
```

## 🏗️ Architecture

### Core Components
- **Parser** (`src/lib/parser.ts`): Extracts metadata and speaker segments from markdown transcripts
- **Scorer** (`src/lib/scorer.ts`): Heuristic scoring engine for 5 vocal coaching dimensions
- **Metrics** (`src/lib/metrics.ts`): Calculates filler words, talk ratios, vocabulary diversity
- **Database** (`src/lib/db.ts`): SQLite storage with TypeScript interfaces

### Database Schema
- `meetings`: Basic meeting metadata and participant info
- `scores`: Dimension scores (1-10) with evidence snippets
- `metrics`: Quantitative measurements (filler count, ratios, etc.)
- `speaker_segments`: Full transcript with word counts and positions

## 🎯 Key Features

### Rusty Identification
Smart speaker detection looks for:
- "Russell Walters", "Russell", "Rusty", "Russ", "Walters" in speaker labels
- Infers unnamed speakers in 2-person meetings

### Deterministic Scoring (No AI APIs)
- Fast processing across 200+ transcripts
- Explainable evidence for each score
- Rule-based heuristics for consistent results

### Evidence-Based Coaching
Every score includes specific evidence:
- "First question at position 5/27 (15%): 'Yeah, I mean, I think it's...'"
- "Average: 47 words/turn, Longest: 209 words"
- "35/1275 words (2.75%) used 'you' language"

## 📈 Development Insights

### What Works Well
- **Time-to-Ask**: Rusty consistently gets to business quickly (7.8/10)
- **Parser Accuracy**: Successfully identified Rusty in 173/207 files

### Growth Opportunities  
- **Audience Tailoring**: Only 3.2/10 - more listener-focused language needed
- **Closing Specificity**: 3.8/10 - next steps could be clearer
- **Small Talk Balance**: 3.4/10 - either too much or too little warmth

## 🔧 Technical Notes

- **No Next.js**: Pure analysis engine (UI handled separately)
- **SQLite**: Simple, portable database
- **TypeScript**: Full type safety
- **Heuristic Scoring**: No external AI APIs required
- **Evidence Tracking**: Every score backed by specific examples

Built with ❤️ for vocal coaching excellence!