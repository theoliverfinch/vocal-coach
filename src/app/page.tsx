'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, LineChart, Line, XAxis, YAxis } from 'recharts';
import Card from '@/components/Card';
import ScoreBar from '@/components/ScoreBar';
import Loading from '@/components/Loading';
import { DashboardStats, MeetingWithScores } from '@/types';

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentMeetings, setRecentMeetings] = useState<MeetingWithScores[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [statsRes, meetingsRes] = await Promise.all([
          fetch('/api/stats'),
          fetch('/api/meetings?limit=10')
        ]);
        
        const statsData = await statsRes.json();
        const meetingsData = await meetingsRes.json();
        
        setStats(statsData);
        setRecentMeetings(meetingsData.meetings);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  if (loading) {
    return <Loading message="Loading dashboard..." />;
  }

  if (!stats) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400">Failed to load dashboard data</p>
      </div>
    );
  }

  // Prepare radar chart data
  const radarData = [
    { dimension: 'Time to Ask', score: stats.dimension_averages.time_to_ask },
    { dimension: 'Monologue Length', score: stats.dimension_averages.monologue_length },
    { dimension: 'Audience Tailoring', score: stats.dimension_averages.audience_tailoring },
    { dimension: 'Closing Specificity', score: stats.dimension_averages.closing_specificity },
    { dimension: 'Small Talk Budget', score: stats.dimension_averages.small_talk_budget },
  ];

  const dimensionNames = {
    time_to_ask: 'Time to Ask',
    monologue_length: 'Monologue Length',
    audience_tailoring: 'Audience Tailoring',
    closing_specificity: 'Closing Specificity',
    small_talk_budget: 'Small Talk Budget'
  };

  return (
    <div className="space-y-8">
      {/* Hero Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <div className="text-center">
            <div className="text-3xl font-bold text-primary mb-2">
              {stats.overall_score}
            </div>
            <div className="text-sm text-gray-400">Overall Score</div>
          </div>
        </Card>
        
        <Card>
          <div className="text-center">
            <div className="text-3xl font-bold text-white mb-2">
              {stats.total_meetings}
            </div>
            <div className="text-sm text-gray-400">Meetings Analyzed</div>
          </div>
        </Card>
        
        <Card>
          <div className="text-center">
            <div className="text-3xl font-bold text-white mb-2">
              {stats.total_hours}h
            </div>
            <div className="text-sm text-gray-400">Total Hours</div>
          </div>
        </Card>
        
        <Card>
          <div className="text-center">
            <div className="text-3xl font-bold text-warning mb-2">
              {stats.current_streak}
            </div>
            <div className="text-sm text-gray-400">Streak (7+ avg)</div>
          </div>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Dimension Radar Chart */}
        <Card title="Current Performance">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#374151" />
                <PolarAngleAxis dataKey="dimension" className="text-sm fill-gray-300" />
                <PolarRadiusAxis 
                  domain={[0, 10]} 
                  tick={false} 
                  axisLine={false} 
                />
                <Radar
                  name="Score"
                  dataKey="score"
                  stroke="#3B82F6"
                  fill="#3B82F6"
                  fillOpacity={0.3}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Dimension Scores */}
        <Card title="Dimension Breakdown">
          <div className="space-y-4">
            {Object.entries(stats.dimension_averages).map(([dimension, score]) => (
              <div key={dimension}>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm font-medium text-gray-300">
                    {dimensionNames[dimension as keyof typeof dimensionNames]}
                  </span>
                  <span className="text-sm text-gray-400">{score}/10</span>
                </div>
                <ScoreBar score={score} showScore={false} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Meetings */}
      <Card title="Recent Meetings">
        <div className="space-y-4">
          {recentMeetings.map((meeting) => (
            <Link key={meeting.id} href={`/meetings/${meeting.id}`}>
              <div className="flex items-center justify-between p-4 rounded-lg bg-surface-light hover:bg-opacity-80 transition-colors cursor-pointer">
                <div className="flex-1">
                  <div className="font-medium text-white mb-1">
                    {meeting.meeting_type.charAt(0).toUpperCase() + meeting.meeting_type.slice(1)} Meeting
                  </div>
                  <div className="text-sm text-gray-400">
                    {new Date(meeting.date).toLocaleDateString()} • {meeting.duration_minutes}m • {meeting.participants}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-primary mb-1">
                    {meeting.overall_score.toFixed(1)}
                  </div>
                  <div className="text-xs text-gray-400">Overall Score</div>
                </div>
              </div>
            </Link>
          ))}
          
          {recentMeetings.length === 0 && (
            <div className="text-center py-8 text-gray-400">
              No meetings analyzed yet. Upload some transcripts to get started!
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}