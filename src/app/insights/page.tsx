'use client';
import { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import Card from '@/components/Card';
import Loading from '@/components/Loading';
import { InsightsData } from '@/types';

export default function Insights() {
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchInsights() {
      try {
        const res = await fetch('/api/insights');
        const data = await res.json();
        setInsights(data);
      } catch (error) {
        console.error('Error fetching insights:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchInsights();
  }, []);

  if (loading) {
    return <Loading message="Analyzing your communication patterns..." />;
  }

  if (!insights) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400">Failed to load insights</p>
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

  // Prepare data for charts
  const fillerData = Object.entries(insights.filler_breakdown).map(([filler, count]) => ({
    name: filler,
    value: count
  }));

  const ratioDistributionData = insights.talk_listen_ratio_stats.distribution;

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  return (
    <div className="space-y-8">
      {/* Header */}
      <h1 className="text-3xl font-bold text-white">Communication Insights</h1>

      {/* Strengths and Areas for Improvement */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top Strengths */}
        <Card title="🚀 Top Strengths">
          <div className="space-y-4">
            {insights.strengths.map((strength, index) => (
              <div key={strength.dimension} className="flex items-center justify-between p-4 rounded-lg bg-green-500/10">
                <div className="flex items-center gap-3">
                  <div className="text-2xl font-bold text-green-400">
                    #{index + 1}
                  </div>
                  <div>
                    <div className="font-semibold text-white">
                      {dimensionNames[strength.dimension]}
                    </div>
                    <div className="text-sm text-gray-400">
                      Your strongest communication skill
                    </div>
                  </div>
                </div>
                <div className="text-xl font-bold text-green-400">
                  {strength.score.toFixed(1)}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Areas for Improvement */}
        <Card title="📈 Focus Areas">
          <div className="space-y-4">
            {insights.improvements.map((improvement, index) => (
              <div key={improvement.dimension} className="flex items-center justify-between p-4 rounded-lg bg-orange-500/10">
                <div className="flex items-center gap-3">
                  <div className="text-2xl font-bold text-orange-400">
                    #{index + 1}
                  </div>
                  <div>
                    <div className="font-semibold text-white">
                      {dimensionNames[improvement.dimension]}
                    </div>
                    <div className="text-sm text-gray-400">
                      Room for improvement
                    </div>
                  </div>
                </div>
                <div className="text-xl font-bold text-orange-400">
                  {improvement.score.toFixed(1)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Filler Words Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card title="Filler Word Breakdown">
          {fillerData.length > 0 ? (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={fillerData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, value, percent }) => `${name}: ${value} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {fillerData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: '#16213e',
                      border: '1px solid #1e2a4a',
                      borderRadius: '8px',
                      color: '#e2e8f0'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400">
              No filler word data available
            </div>
          )}
        </Card>

        {/* Talk-to-Listen Ratio */}
        <Card title="Talk-to-Listen Ratio Distribution">
          <div className="mb-4 text-center">
            <div className="text-2xl font-bold text-primary mb-1">
              {(insights.talk_listen_ratio_stats.average * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-gray-400">Average Talk Ratio</div>
          </div>
          
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ratioDistributionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis 
                  dataKey="range" 
                  stroke="#9CA3AF"
                />
                <YAxis stroke="#9CA3AF" />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: '#16213e',
                    border: '1px solid #1e2a4a',
                    borderRadius: '8px',
                    color: '#e2e8f0'
                  }}
                />
                <Bar dataKey="count" fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Meeting Type Comparison */}
      <Card title="Performance by Meeting Type">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-surface-light">
                <th className="text-left py-3 px-4 text-gray-300">Meeting Type</th>
                {Object.values(dimensionNames).map(name => (
                  <th key={name} className="text-center py-3 px-2 text-gray-300 text-xs">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(insights.meeting_type_comparison).map(([type, scores]) => (
                <tr key={type} className="border-b border-surface-light/50 last:border-b-0">
                  <td className="py-3 px-4 font-medium text-white capitalize">
                    {type}
                  </td>
                  {Object.entries(dimensionNames).map(([key, name]) => {
                    const score = scores[key as keyof typeof scores];
                    return (
                      <td key={key} className="text-center py-3 px-2">
                        <span className={`inline-block px-2 py-1 rounded text-sm font-medium ${
                          score >= 8 ? 'bg-green-500/20 text-green-400' :
                          score >= 6 ? 'bg-yellow-500/20 text-yellow-400' :
                          score >= 4 ? 'bg-orange-500/20 text-orange-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {score.toFixed(1)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* AI Insights Placeholder */}
      <Card title="🤖 AI-Generated Insights (Coming Soon)">
        <div className="text-center py-8 text-gray-400">
          <p className="mb-4">In Phase 2, this section will feature:</p>
          <ul className="text-left max-w-md mx-auto space-y-2">
            <li>• Personalized coaching recommendations</li>
            <li>• Weekly performance summaries</li>
            <li>• Pattern recognition across meetings</li>
            <li>• Suggested practice exercises</li>
          </ul>
        </div>
      </Card>
    </div>
  );
}