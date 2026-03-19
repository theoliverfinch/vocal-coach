export interface Meeting {
  id: number;
  filename: string;
  date: string;
  duration_minutes: number;
  participants: string;
  participant_count: number;
  meeting_type: string;
}

export interface Score {
  id: number;
  meeting_id: number;
  dimension: Dimension;
  score: number; // 1-10
  evidence: string;
}

export interface Metric {
  id: number;
  meeting_id: number;
  metric_name: MetricName;
  metric_value: number;
  detail_json: string;
}

export interface SpeakerSegment {
  id: number;
  meeting_id: number;
  speaker: string;
  text: string;
  word_count: number;
  position_in_meeting: number;
}

export interface PracticeSession {
  id: number;
  mode: 'replay' | 'scenario' | 'drill';
  meeting_id?: number;
  scenario_type?: string;
  dimension_focus?: string;
  user_response: string;
  ai_score: number;
  ai_feedback: string;
  created_at: string;
}

export type Dimension = 
  | 'time_to_ask' 
  | 'monologue_length' 
  | 'audience_tailoring' 
  | 'closing_specificity' 
  | 'small_talk_budget';

export type MetricName = 
  | 'filler_words' 
  | 'talk_listen_ratio' 
  | 'vocab_diversity' 
  | 'repetition_score';

export interface MeetingWithScores extends Meeting {
  scores: Score[];
  metrics: Metric[];
  overall_score: number;
}

export interface DashboardStats {
  overall_score: number;
  total_meetings: number;
  total_hours: number;
  current_streak: number;
  dimension_averages: Record<Dimension, number>;
}

export interface TrendData {
  date: string;
  [key: string]: number | string; // For dynamic dimension scores
}

export interface InsightsData {
  strengths: Array<{ dimension: Dimension; score: number }>;
  improvements: Array<{ dimension: Dimension; score: number }>;
  filler_breakdown: Record<string, number>;
  talk_listen_ratio_stats: {
    average: number;
    distribution: Array<{ range: string; count: number }>;
  };
  meeting_type_comparison: Record<string, Record<Dimension, number>>;
}