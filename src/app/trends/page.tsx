'use client';
import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import Card from '@/components/Card';
import Loading from '@/components/Loading';
import { TrendData, Dimension } from '@/types';

export default function Trends() {
  const [trendData, setTrendData] = useState<TrendData[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('all');

  const dimensions: Dimension[] = ['time_to_ask', 'monologue_length', 'audience_tailoring', 'closing_specificity', 'small_talk_budget'];
  
  const dimensionConfig = {
    time_to_ask: { name: 'Time to Ask', color: '#3B82F6' },
    monologue_length: { name: 'Monologue Length', color: '#10B981' },
    audience_tailoring: { name: 'Audience Tailoring', color: '#F59E0B' },
    closing_specificity: { name: 'Closing Specificity', color: '#EF4444' },
    small_talk_budget: { name: 'Small Talk Budget', color: '#8B5CF6' }
  };

  useEffect(() => {
    async function fetchTrends() {
      try {
        let url = '/api/trends';
        if (dateRange !== 'all') {
          const endDate = new Date().toISOString().split('T')[0];
          const startDate = new Date();
          if (dateRange === '30d') {
            startDate.setDate(startDate.getDate() - 30);
          } else if (dateRange === '90d') {
            startDate.setDate(startDate.getDate() - 90);
          }
          url += `?start=${startDate.toISOString().split('T')[0]}&end=${endDate}`;
        }
        
        const res = await fetch(url);
        const data = await res.json();
        setTrendData(data.trends || []);
      } catch (error) {
        console.error('Error fetching trends:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchTrends();
  }, [dateRange]);

  if (loading) {
    return <Loading message="Loading trends..." />;
  }

  // Find best and worst meetings for each dimension
  const getBestWorstMeetings = (dimension: Dimension) => {
    const withScores = trendData.filter(d => d[dimension] !== undefined);
    if (withScores.length === 0) return null;

    const best = withScores.reduce((prev, curr) => 
      (curr[dimension] as number) > (prev[dimension] as number) ? curr : prev
    );
    const worst = withScores.reduce((prev, curr) => 
      (curr[dimension] as number) < (prev[dimension] as number) ? curr : prev
    );

    return { best, worst };
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric' 
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-white">Performance Trends</h1>
        
        <select 
          value={dateRange} 
          onChange={(e) => setDateRange(e.target.value)}
          className="bg-surface border border-surface-light rounded-lg px-4 py-2 text-white"
        >
          <option value="all">All Time</option>
          <option value="90d">Last 90 Days</option>
          <option value="30d">Last 30 Days</option>
        </select>
      </div>

      {trendData.length === 0 && (
        <Card>
          <div className="text-center py-8 text-gray-400">
            No trend data available. Upload some meeting transcripts to see your progress over time!
          </div>
        </Card>
      )}

      {/* Overall Trend */}
      {trendData.length > 0 && (
        <Card title="Overall Score Over Time">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={formatDate}
                  stroke="#9CA3AF"
                />
                <YAxis 
                  domain={[0, 10]}
                  stroke="#9CA3AF"
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: '#16213e',
                    border: '1px solid #1e2a4a',
                    borderRadius: '8px',
                    color: '#e2e8f0'
                  }}
                  labelFormatter={(date) => new Date(date).toLocaleDateString()}
                />
                <Line 
                  type="monotone" 
                  dataKey="overall_score" 
                  stroke="#3B82F6"
                  strokeWidth={3}
                  dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                  name="Overall Score"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Individual Dimension Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {dimensions.map((dimension) => {
          const config = dimensionConfig[dimension];
          const stats = getBestWorstMeetings(dimension);
          
          return (
            <Card key={dimension} title={config.name}>
              <div className="h-64 mb-6">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={formatDate}
                      stroke="#9CA3AF"
                    />
                    <YAxis 
                      domain={[0, 10]}
                      stroke="#9CA3AF"
                    />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: '#16213e',
                        border: '1px solid #1e2a4a',
                        borderRadius: '8px',
                        color: '#e2e8f0'
                      }}
                      labelFormatter={(date) => new Date(date).toLocaleDateString()}
                    />
                    <Line 
                      type="monotone" 
                      dataKey={dimension} 
                      stroke={config.color}
                      strokeWidth={2}
                      dot={{ fill: config.color, strokeWidth: 2, r: 3 }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              
              {stats && (
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="text-center p-3 rounded-lg bg-green-500/10">
                    <div className="text-green-400 font-semibold mb-1">
                      Best: {(stats.best[dimension] as number).toFixed(1)}
                    </div>
                    <div className="text-gray-400">
                      {formatDate(stats.best.date)}
                    </div>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-red-500/10">
                    <div className="text-red-400 font-semibold mb-1">
                      Worst: {(stats.worst[dimension] as number).toFixed(1)}
                    </div>
                    <div className="text-gray-400">
                      {formatDate(stats.worst.date)}
                    </div>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}