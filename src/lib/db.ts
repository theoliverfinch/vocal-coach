import Database from 'better-sqlite3';
import path from 'path';
import { Meeting, Score, Metric, SpeakerSegment, MeetingWithScores, Dimension, MetricName, DashboardStats, InsightsData, PracticeSession } from '@/types';

const DB_PATH = path.join(process.cwd(), 'data', 'vocal-coach.db');

function getDb() {
  return new Database(DB_PATH, { readonly: true });
}

function getWriteDb() {
  return new Database(DB_PATH, { readonly: false });
}

export async function getMeetings(): Promise<Meeting[]> {
  const db = getDb();
  try {
    return db.prepare('SELECT * FROM meetings ORDER BY date DESC').all() as Meeting[];
  } finally {
    db.close();
  }
}

export async function getMeetingWithScores(id: number): Promise<MeetingWithScores | null> {
  const db = getDb();
  try {
    const meeting = db.prepare('SELECT * FROM meetings WHERE id = ?').get(id) as Meeting | undefined;
    if (!meeting) return null;

    const scores = db.prepare('SELECT * FROM scores WHERE meeting_id = ?').all(id) as Score[];
    const metrics = db.prepare('SELECT * FROM metrics WHERE meeting_id = ?').all(id) as Metric[];
    const overall_score = scores.length > 0
      ? Math.round((scores.reduce((sum, s) => sum + s.score, 0) / scores.length) * 10) / 10
      : 0;

    return { ...meeting, scores, metrics, overall_score };
  } finally {
    db.close();
  }
}

export async function getMeetingsWithScores(): Promise<MeetingWithScores[]> {
  const db = getDb();
  try {
    const meetings = db.prepare('SELECT * FROM meetings ORDER BY date DESC').all() as Meeting[];
    const allScores = db.prepare('SELECT * FROM scores').all() as Score[];
    const allMetrics = db.prepare('SELECT * FROM metrics').all() as Metric[];

    return meetings.map(meeting => {
      const scores = allScores.filter(s => s.meeting_id === meeting.id);
      const metrics = allMetrics.filter(m => m.meeting_id === meeting.id);
      const overall_score = scores.length > 0
        ? Math.round((scores.reduce((sum, s) => sum + s.score, 0) / scores.length) * 10) / 10
        : 0;
      return { ...meeting, scores, metrics, overall_score };
    });
  } finally {
    db.close();
  }
}

export async function getDimensionAverages(): Promise<Record<Dimension, number>> {
  const db = getDb();
  try {
    const rows = db.prepare(
      'SELECT dimension, AVG(score) as avg_score FROM scores GROUP BY dimension'
    ).all() as Array<{ dimension: Dimension; avg_score: number }>;

    const defaults: Record<Dimension, number> = {
      time_to_ask: 0,
      monologue_length: 0,
      audience_tailoring: 0,
      closing_specificity: 0,
      small_talk_budget: 0,
    };

    for (const row of rows) {
      defaults[row.dimension] = Math.round(row.avg_score * 10) / 10;
    }
    return defaults;
  } finally {
    db.close();
  }
}

export async function getTrends(dateFrom?: string, dateTo?: string): Promise<Array<{ date: string; meeting_id: number; [key: string]: number | string }>> {
  const db = getDb();
  try {
    let query = `
      SELECT m.id as meeting_id, m.date, m.filename, s.dimension, s.score
      FROM meetings m
      JOIN scores s ON s.meeting_id = m.id
    `;
    const params: string[] = [];
    const conditions: string[] = [];

    if (dateFrom) {
      conditions.push('m.date >= ?');
      params.push(dateFrom);
    }
    if (dateTo) {
      conditions.push('m.date <= ?');
      params.push(dateTo);
    }
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY m.date ASC, m.id ASC';

    const rows = db.prepare(query).all(...params) as Array<{
      meeting_id: number;
      date: string;
      filename: string;
      dimension: string;
      score: number;
    }>;

    // Group by meeting
    const meetingMap = new Map<number, { date: string; meeting_id: number; [key: string]: number | string }>();
    for (const row of rows) {
      if (!meetingMap.has(row.meeting_id)) {
        meetingMap.set(row.meeting_id, { date: row.date, meeting_id: row.meeting_id });
      }
      meetingMap.get(row.meeting_id)![row.dimension] = row.score;
    }

    return Array.from(meetingMap.values());
  } finally {
    db.close();
  }
}

export async function getInsights(): Promise<InsightsData> {
  const db = getDb();
  try {
    // Dimension averages for strengths/improvements
    const dimAvgs = db.prepare(
      'SELECT dimension, AVG(score) as avg_score FROM scores GROUP BY dimension ORDER BY avg_score DESC'
    ).all() as Array<{ dimension: Dimension; avg_score: number }>;

    const strengths = dimAvgs.slice(0, 3).map(d => ({
      dimension: d.dimension,
      score: Math.round(d.avg_score * 10) / 10,
    }));
    const improvements = dimAvgs.slice(-2).map(d => ({
      dimension: d.dimension,
      score: Math.round(d.avg_score * 10) / 10,
    }));

    // Filler word breakdown
    const fillerRows = db.prepare(
      "SELECT detail_json FROM metrics WHERE metric_name = 'filler_words' AND detail_json IS NOT NULL"
    ).all() as Array<{ detail_json: string }>;

    const filler_breakdown: Record<string, number> = {};
    for (const row of fillerRows) {
      try {
        const detail = JSON.parse(row.detail_json);
        for (const [word, count] of Object.entries(detail)) {
          filler_breakdown[word] = (filler_breakdown[word] || 0) + (count as number);
        }
      } catch {}
    }

    // Talk-listen ratio stats
    const ratioRows = db.prepare(
      "SELECT metric_value FROM metrics WHERE metric_name = 'talk_listen_ratio'"
    ).all() as Array<{ metric_value: number }>;

    const avgRatio = ratioRows.length > 0
      ? ratioRows.reduce((s, r) => s + r.metric_value, 0) / ratioRows.length
      : 0;

    const distribution = [
      { range: '0-20%', count: ratioRows.filter(r => r.metric_value < 0.2).length },
      { range: '20-40%', count: ratioRows.filter(r => r.metric_value >= 0.2 && r.metric_value < 0.4).length },
      { range: '40-60%', count: ratioRows.filter(r => r.metric_value >= 0.4 && r.metric_value < 0.6).length },
      { range: '60-80%', count: ratioRows.filter(r => r.metric_value >= 0.6 && r.metric_value < 0.8).length },
      { range: '80-100%', count: ratioRows.filter(r => r.metric_value >= 0.8).length },
    ];

    // Meeting type comparison
    const typeRows = db.prepare(`
      SELECT m.meeting_type, s.dimension, AVG(s.score) as avg_score
      FROM meetings m
      JOIN scores s ON s.meeting_id = m.id
      WHERE m.meeting_type IS NOT NULL
      GROUP BY m.meeting_type, s.dimension
    `).all() as Array<{ meeting_type: string; dimension: Dimension; avg_score: number }>;

    const meeting_type_comparison: Record<string, Record<Dimension, number>> = {};
    for (const row of typeRows) {
      if (!meeting_type_comparison[row.meeting_type]) {
        meeting_type_comparison[row.meeting_type] = {
          time_to_ask: 0,
          monologue_length: 0,
          audience_tailoring: 0,
          closing_specificity: 0,
          small_talk_budget: 0,
        };
      }
      meeting_type_comparison[row.meeting_type][row.dimension] = Math.round(row.avg_score * 10) / 10;
    }

    return {
      strengths,
      improvements,
      filler_breakdown,
      talk_listen_ratio_stats: {
        average: Math.round(avgRatio * 100) / 100,
        distribution,
      },
      meeting_type_comparison,
    };
  } finally {
    db.close();
  }
}

export async function getSpeakerSegments(meetingId: number): Promise<SpeakerSegment[]> {
  const db = getDb();
  try {
    return db.prepare(
      'SELECT * FROM speaker_segments WHERE meeting_id = ? ORDER BY position_in_meeting ASC'
    ).all(meetingId) as SpeakerSegment[];
  } finally {
    db.close();
  }
}

// Practice-related functions
export async function getMeetingsForReplay(): Promise<Meeting[]> {
  const db = getDb();
  try {
    // Get meetings that have at least 2 speakers in their segments
    const query = `
      SELECT DISTINCT m.* FROM meetings m
      JOIN speaker_segments s ON s.meeting_id = m.id
      WHERE m.id IN (
        SELECT meeting_id FROM speaker_segments 
        GROUP BY meeting_id 
        HAVING COUNT(DISTINCT speaker) >= 2
      )
      ORDER BY m.date DESC
    `;
    return db.prepare(query).all() as Meeting[];
  } finally {
    db.close();
  }
}

export async function savePracticeSession(session: Omit<PracticeSession, 'id' | 'created_at'>): Promise<number> {
  const db = getWriteDb();
  try {
    const stmt = db.prepare(`
      INSERT INTO practice_sessions (mode, meeting_id, scenario_type, dimension_focus, user_response, ai_score, ai_feedback)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      session.mode,
      session.meeting_id || null,
      session.scenario_type || null,
      session.dimension_focus || null,
      session.user_response,
      session.ai_score,
      session.ai_feedback
    );
    return result.lastInsertRowid as number;
  } finally {
    db.close();
  }
}

export async function getPracticeHistory(limit: number = 50): Promise<PracticeSession[]> {
  const db = getDb();
  try {
    return db.prepare(
      'SELECT * FROM practice_sessions ORDER BY created_at DESC LIMIT ?'
    ).all(limit) as PracticeSession[];
  } finally {
    db.close();
  }
}
