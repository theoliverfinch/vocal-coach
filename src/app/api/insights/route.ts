import { NextResponse } from 'next/server';
import { getMeetingsWithScores } from '@/lib/db';
import { InsightsData, Dimension } from '@/types';

export async function GET() {
  try {
    const meetings = await getMeetingsWithScores();
    
    // Calculate dimension averages
    const dimensions: Dimension[] = ['time_to_ask', 'monologue_length', 'audience_tailoring', 'closing_specificity', 'small_talk_budget'];
    const dimensionAverages = dimensions.map(dimension => {
      const scores = meetings.flatMap(m => m.scores.filter(s => s.dimension === dimension));
      const average = scores.reduce((sum, s) => sum + s.score, 0) / scores.length;
      return { dimension, score: Math.round(average * 10) / 10 };
    });
    
    // Sort to get strengths (top 3) and improvements (bottom 2)
    const sorted = [...dimensionAverages].sort((a, b) => b.score - a.score);
    const strengths = sorted.slice(0, 3);
    const improvements = sorted.slice(-2);
    
    // Aggregate filler words from all meetings
    const fillerBreakdown: Record<string, number> = {};
    meetings.forEach(meeting => {
      const fillerMetric = meeting.metrics.find(m => m.metric_name === 'filler_words');
      if (fillerMetric && fillerMetric.detail_json) {
        try {
          const details = JSON.parse(fillerMetric.detail_json);
          Object.entries(details).forEach(([filler, count]) => {
            fillerBreakdown[filler] = (fillerBreakdown[filler] || 0) + (count as number);
          });
        } catch (e) {
          console.warn('Failed to parse filler words JSON:', e);
        }
      }
    });
    
    // Talk-to-listen ratio stats
    const ratios = meetings.map(meeting => {
      const ratioMetric = meeting.metrics.find(m => m.metric_name === 'talk_listen_ratio');
      return ratioMetric?.metric_value || 0;
    }).filter(ratio => ratio > 0);
    
    const averageRatio = ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length;
    
    // Create distribution buckets
    const distribution = [
      { range: '0-25%', count: ratios.filter(r => r >= 0 && r < 0.25).length },
      { range: '25-35%', count: ratios.filter(r => r >= 0.25 && r < 0.35).length },
      { range: '35-50%', count: ratios.filter(r => r >= 0.35 && r < 0.50).length },
      { range: '50%+', count: ratios.filter(r => r >= 0.50).length },
    ];
    
    // Meeting type comparison
    const meetingTypes = [...new Set(meetings.map(m => m.meeting_type))];
    const meetingTypeComparison: Record<string, Record<Dimension, number>> = {};
    
    meetingTypes.forEach(type => {
      const typeMeetings = meetings.filter(m => m.meeting_type === type);
      meetingTypeComparison[type] = {} as Record<Dimension, number>;
      
      dimensions.forEach(dimension => {
        const scores = typeMeetings.flatMap(m => m.scores.filter(s => s.dimension === dimension));
        const average = scores.reduce((sum, s) => sum + s.score, 0) / scores.length;
        meetingTypeComparison[type][dimension] = Math.round(average * 10) / 10;
      });
    });
    
    const insights: InsightsData = {
      strengths,
      improvements,
      filler_breakdown: fillerBreakdown,
      talk_listen_ratio_stats: {
        average: Math.round(averageRatio * 100) / 100,
        distribution
      },
      meeting_type_comparison: meetingTypeComparison
    };
    
    return NextResponse.json(insights);
  } catch (error) {
    console.error('Error fetching insights:', error);
    return NextResponse.json(
      { error: 'Failed to fetch insights' },
      { status: 500 }
    );
  }
}