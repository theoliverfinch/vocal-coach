'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Card from '@/components/Card';
import ScoreBar from '@/components/ScoreBar';
import Loading from '@/components/Loading';
import { MeetingWithScores } from '@/types';

export default function MeetingDetail() {
  const params = useParams();
  const [meeting, setMeeting] = useState<MeetingWithScores | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchMeeting() {
      try {
        const res = await fetch(`/api/meetings/${params.id}`);
        if (res.ok) {
          const data = await res.json();
          setMeeting(data);
        } else {
          console.error('Failed to fetch meeting:', res.statusText);
        }
      } catch (error) {
        console.error('Error fetching meeting:', error);
      } finally {
        setLoading(false);
      }
    }

    if (params.id) {
      fetchMeeting();
    }
  }, [params.id]);

  if (loading) {
    return <Loading message="Loading meeting details..." />;
  }

  if (!meeting) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400 mb-4">Meeting not found</p>
        <Link 
          href="/" 
          className="text-primary hover:text-blue-400 underline"
        >
          ← Back to Dashboard
        </Link>
      </div>
    );
  }

  const dimensionNames = {
    time_to_ask: 'Time to Ask',
    monologue_length: 'Monologue Length',
    audience_tailoring: 'Audience Tailoring',
    closing_specificity: 'Closing Specificity',
    small_talk_budget: 'Small Talk Budget'
  };

  const metricNames = {
    filler_words: 'Filler Words',
    talk_listen_ratio: 'Talk/Listen Ratio',
    vocab_diversity: 'Vocabulary Diversity',
    repetition_score: 'Repetition Score'
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">
            {meeting.meeting_type.charAt(0).toUpperCase() + meeting.meeting_type.slice(1)} Meeting
          </h1>
          <p className="text-gray-400">
            {new Date(meeting.date).toLocaleDateString()} • {meeting.duration_minutes} minutes • {meeting.participants}
          </p>
        </div>
        <Link 
          href="/" 
          className="text-primary hover:text-blue-400 underline"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {/* Overall Score */}
      <Card>
        <div className="text-center">
          <div className="text-6xl font-bold text-primary mb-4">
            {meeting.overall_score.toFixed(1)}
          </div>
          <div className="text-lg text-gray-300">Overall Score</div>
        </div>
      </Card>

      {/* Dimension Scores */}
      <Card title="Dimension Scorecard">
        <div className="space-y-6">
          {meeting.scores.map((score) => (
            <div key={score.id} className="border-b border-surface-light last:border-b-0 pb-6 last:pb-0">
              <div className="flex items-start justify-between mb-3">
                <h3 className="text-lg font-semibold text-white">
                  {dimensionNames[score.dimension]}
                </h3>
                <div className="text-right">
                  <div className="text-2xl font-bold text-primary mb-1">
                    {score.score.toFixed(1)}
                  </div>
                  <div className="text-xs text-gray-400">/ 10</div>
                </div>
              </div>
              <ScoreBar score={score.score} showScore={false} className="mb-3" />
              <p className="text-sm text-gray-300 italic">
                "{score.evidence}"
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Metrics Panel */}
      <Card title="Additional Metrics">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {meeting.metrics.map((metric) => {
            let displayValue = metric.metric_value.toString();
            let unit = '';
            
            // Format different metric types
            if (metric.metric_name === 'talk_listen_ratio') {
              displayValue = (metric.metric_value * 100).toFixed(1);
              unit = '%';
            } else if (metric.metric_name === 'vocab_diversity') {
              displayValue = (metric.metric_value * 100).toFixed(1);
              unit = '%';
            } else if (metric.metric_name === 'filler_words') {
              unit = ' words';
            } else if (metric.metric_name === 'repetition_score') {
              displayValue = metric.metric_value.toFixed(1);
              unit = '/10';
            }

            let details = null;
            try {
              if (metric.detail_json) {
                const parsed = JSON.parse(metric.detail_json);
                if (metric.metric_name === 'filler_words') {
                  details = Object.entries(parsed).map(([filler, count]) => 
                    `${filler}: ${count}`
                  ).join(', ');
                } else if (metric.metric_name === 'talk_listen_ratio') {
                  const talkMinutes = Math.round(parsed.talk_time / 60);
                  const totalMinutes = Math.round(parsed.total_time / 60);
                  details = `${talkMinutes}m talk / ${totalMinutes}m total`;
                }
              }
            } catch (e) {
              // Ignore JSON parse errors
            }

            return (
              <div key={metric.id} className="text-center p-4 rounded-lg bg-surface-light">
                <div className="text-2xl font-bold text-white mb-1">
                  {displayValue}{unit}
                </div>
                <div className="text-sm text-gray-300 mb-2">
                  {metricNames[metric.metric_name]}
                </div>
                {details && (
                  <div className="text-xs text-gray-400">
                    {details}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}